import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';

const manifest = JSON.parse(await readFile(new URL('../manifest.json', import.meta.url), 'utf8'));
const pages = manifest.sections.flatMap(s => s.items);

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
});
test.afterEach(() => expect(errors).toEqual([]));

test('every page in the manifest renders, with its title', async ({ page }) => {
  for (const item of [manifest.home, ...pages]) {
    await page.goto('/' + (item.slug === 'index' ? '' : item.slug));
    await expect(page.locator('.prose h1')).toBeVisible();
    await expect(page.locator('.prose')).not.toContainText('<!doctype');
    if (item.slug !== 'index') await expect(page).toHaveTitle(`${item.title} · MaxiEditor Docs`);
  }
});

test('links between guides become site routes and navigate in place', async ({ page }) => {
  await page.goto('/getting-started');
  const forms = page.locator('.prose a[href="/forms#accepting-html-on-the-server"]');
  await expect(forms.first()).toBeAttached();
  // No .md links to other guides are left
  const left = await page.locator('.prose a').evaluateAll(as => as.map(a => a.getAttribute('href')).filter(h => /^[\w.-]+\.md/.test(h)));
  expect(left).toEqual([]);

  await page.evaluate(() => { window.__sameDocument = true; });
  await page.locator('.prose a[href="/frameworks"]').first().click();
  await expect(page).toHaveURL(/\/frameworks$/);
  await expect(page.locator('.prose h1')).toHaveText(/React, Vue and Svelte/);
  expect(await page.evaluate(() => window.__sameDocument)).toBe(true);
});

test('links to files outside docs/ go to GitHub', async ({ page }) => {
  await page.goto('/forms');
  await expect(page.locator('.prose a[href="https://github.com/Williamug/maxi-editor/blob/main/SECURITY.md"]').first()).toBeAttached();
});

test('deep links scroll to their section', async ({ page }) => {
  await page.goto('/laravel#troubleshooting');
  await expect(page.locator('#troubleshooting')).toBeInViewport();
});

test('search finds sections and opens them', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.prose h1')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+k');
  await page.locator('#searchInput').fill('wire:model');
  await expect(page.locator('.search-result').first()).toContainText('Laravel');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/laravel$/);
});

test('edit links point at the guide in the main repository', async ({ page }) => {
  await page.goto('/api');
  await expect(page.locator('.edit-link a')).toHaveAttribute('href', 'https://github.com/Williamug/maxi-editor/edit/develop/docs/API.md');
});

test('unknown pages show the not-found state', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.locator('.error-state h1')).toHaveText('404');
});

test('tooling files are not published', async ({ request }) => {
  for (const path of ['/package.json', '/wrangler.jsonc', '/scripts/sync.mjs', '/content/.source', '/tests/docs.spec.js']) {
    const text = await (await request.get(path)).text();
    expect(text.startsWith('<!doctype html>'), path).toBe(true);
  }
  expect(await (await request.get('/content/README.md')).text()).toMatch(/^# MaxiEditor documentation/);
});

for (const theme of ['light', 'dark']) {
  test(`passes axe in the ${theme} theme`, async ({ page }) => {
    await page.goto('/');
    await page.evaluate(t => localStorage.setItem('maxi-editor-docs-theme', t), theme);
    await page.goto('/frameworks');
    await expect(page.locator('.prose h1')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
}

test('the Website link goes to the website, worked out from this address', async ({ page }) => {
  await page.goto('/');
  // Locally (npm run dev on 127.0.0.1:8150), the website's own dev server
  await expect(page.locator('#siteLink')).toHaveAttribute('href', 'http://127.0.0.1:8151/');

  const cases = {
    'maxi-editor-docs.acme.workers.dev': 'https://maxi-editor.acme.workers.dev',
    'a1b2c3d4-maxi-editor-docs.acme.workers.dev': 'https://maxi-editor.acme.workers.dev', // preview URL
    'docs.maxieditor.dev': 'https://maxieditor.dev',
    'localhost': 'http://127.0.0.1:8151'
  };
  for (const [hostname, site] of Object.entries(cases)) {
    expect(await page.evaluate(h => window.maxiDocs.siteUrlFor({ hostname: h }), hostname), hostname).toBe(site);
  }
});

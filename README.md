# MaxiEditor documentation site

The documentation for [MaxiEditor](https://github.com/Williamug/maxi-editor), served by [Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/) on the free plan. It has no build step: `assets/docs.js` renders the Markdown guides in the browser, with search (`⌘K` or `/`), a table of contents, light and dark themes, and previous/next links.

The website is a separate site: [maxi-editor-site](https://github.com/Williamug/maxi-editor-site).

## Where the content comes from

The guides are written in the main repository's [`docs/`](https://github.com/Williamug/maxi-editor/tree/main/docs) folder, next to the code they describe. That is the source of truth, and each page's "Edit this page" link goes there.

`content/` holds unchanged copies, made by the sync script:

```bash
npm run sync              # from main (the latest release)
npm run sync -- v3.2.0    # from a tag or branch
npm run sync -- ../maxi-editor   # from a local checkout
```

The guides link to each other by file name, as on GitHub (`FORMS.md#uploading-images`). The renderer turns those into site routes (`/forms#uploading-images`), and links to other files in the repository (`../SECURITY.md`) into GitHub links.

To add a guide, add it to `manifest.json` (title, slug, file and description), then sync. The sync script warns about guides in `docs/` that aren't in the manifest when you sync from a local checkout.

## Develop

```bash
npm install
npm run dev      # http://127.0.0.1:8150, with Cloudflare's routing
npm test         # Playwright and axe tests against wrangler dev
```

Run `npx playwright install chromium` once before the first test run. Opening `index.html` as a file doesn't work, because browsers don't let a local page read other local files.

## Deploy

Either connect the repository in the Cloudflare dashboard (**Workers & Pages → Create → Import a repository**, deploy command `npx wrangler deploy`, no build command), so every push to `main` deploys; or deploy from your machine:

```bash
npx wrangler login
npm run deploy
```

The docs are then at `https://maxi-editor-docs.<your-subdomain>.workers.dev`. Paths that aren't files (`/forms`, `/api`) are served `index.html` (`not_found_handling: "single-page-application"`), and the renderer shows the page.

### Link to the website

The "Website" link works out the website's address from the docs site's own, so nothing needs editing after a deploy: `maxi-editor-docs.<account>.workers.dev` links to `maxi-editor.<account>.workers.dev`, `docs.example.com` to `example.com`, and `127.0.0.1` (`npm run dev`) to `http://127.0.0.1:8151`. This relies on the Workers being named `maxi-editor-docs` and `maxi-editor` in the same Cloudflare account; otherwise set `SITE_URL` at the top of `assets/docs.js`.

### After the first deploy

In `index.html`, make `og:image` absolute: social networks don't accept relative image URLs.

## Credits

The design and renderer are adapted from the Knoten documentation site.

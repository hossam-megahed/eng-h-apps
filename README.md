# Stein Apps

The official static site for Eng. Hossam Megahed's apps, served by GitHub Pages at
https://hossam-megahed.github.io/eng-h-apps/

Arabic-first, bilingual (AR/EN), dark and light mode, installable PWA. No build step is needed to
publish an app or a new version: the page reads `apps.json`.

## Publish a new version of an existing app

1. Put the APK in `releases/` (for example `releases/H-Stein-2.3.apk`).
2. Edit that app's entry in `apps.json`:
   - `version` (for example `"2.3"`), `versionCode` (`23`)
   - `size` (exact bytes: `stat -c%s file.apk`), `released` / `updated` (`YYYY-MM-DD`)
   - `file` (`releases/H-Stein-2.3.apk`) and `fileName` (`H-Stein-2.3.apk`)
   - `sha256` (`sha256sum file.apk`)
   - `whatsNew` (both languages) and a new item at the top of `history`
3. Commit to `main`. GitHub Pages rebuilds in about a minute.

Old APKs can stay in `releases/` so old links keep working.

## Add a new app

Add one object to the `apps` array in `apps.json` (copy the Stein Viewer entry and change the values),
put its APK in `releases/`, and its logo in `assets/`. Set `"featured": true` on the one app you want
in the home hero. Categories already exist in the `categories` array; an app lists the ids it belongs
to, and a category only shows up on the site once an app uses it.

## Files

- `index.html`, `apps.html`, `app.html`, `story.html`, `founder.html`, `developer.html`,
  `developer-en.html`, `ai.html`, `support.html`, `contact.html`, `privacy.html`, `terms.html`,
  `404.html` - the pages
- `apps.json` - site settings, categories, news and every app
- `assets/` - styles, script, logos, icons, social preview image
- `releases/` - APK files
- `manifest.webmanifest`, `sw.js` - PWA install and offline shell
- `sitemap.xml`, `robots.txt` - SEO

The HTML pages are generated from a small template so the header, footer and copy stay consistent.
If the layout itself has to change, regenerate them with the generator instead of editing 11 files by hand.

## Changing the PWA cache

When you change `assets/site.css` or `assets/site.js`, bump `CACHE` in `sw.js`
(`eng-h-apps-v2` -> `eng-h-apps-v3`) so returning visitors get the new files.

## The developer page (SEO)

`developer.html` (Arabic) and `developer-en.html` (English) are the pages Google should rank for
"Eng. Hossam Megahed" and "Stein Viewer". They carry `Person`, `Organization`, `WebSite`, `ItemList`,
`BreadcrumbList` and `FAQPage` JSON-LD, `hreflang` alternates, OpenGraph and Twitter cards, and real
text (not an image).

When the site changes, keep these in step:

- New app or renamed app: add it to the static `<ul class="dev-app-links">` fallback in **both**
  developer pages and to `itemListElement` in their JSON-LD (the cards themselves come from
  `apps.json` at runtime). Add its `app.html?id=...` URL to `sitemap.xml`.
- New photo: replace `assets/developer.jpg` (the original frame, uncropped). The page image,
  `og:image`, `twitter:image` and `Person.image` in the JSON-LD all point at that one file; the page
  shows it in a rounded portrait frame (`.dev-band img.dev-photo`) with `object-fit: cover`.
- The FAQ text is written twice in each page: in the visible `<details>` blocks and in the
  `FAQPage` JSON-LD. Change both together; Google ignores FAQ markup that is not on the page.
- `robots.txt` blocks `/p/` (the panel) and points at `sitemap.xml`.

Search Console: verify the property once with the HTML file method (upload
`google<hash>.html` to the repo root) or the meta tag method (add the
`<meta name="google-site-verification" ...>` line to the head of every page), then submit
`sitemap.xml`.

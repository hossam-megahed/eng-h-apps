# Eng.H Apps

The official static site for Eng. Hossam Megahed's apps, served by GitHub Pages at
https://hossam-megahed.github.io/eng-h-apps/

Arabic-first, bilingual (AR/EN), dark and light mode, installable PWA. No build step is needed to
publish an app or a new version: the page reads `apps.json`.

## Publish a new version of an existing app

1. Put the APK in `releases/` (for example `releases/HosViewer-2.3.apk`).
2. Edit that app's entry in `apps.json`:
   - `version` (for example `"2.3"`), `versionCode` (`23`)
   - `size` (exact bytes: `stat -c%s file.apk`), `released` / `updated` (`YYYY-MM-DD`)
   - `file` (`releases/HosViewer-2.3.apk`) and `fileName` (`HosViewer-2.3.apk`)
   - `sha256` (`sha256sum file.apk`)
   - `whatsNew` (both languages) and a new item at the top of `history`
3. Commit to `main`. GitHub Pages rebuilds in about a minute.

Old APKs can stay in `releases/` so old links keep working.

## Add a new app

Add one object to the `apps` array in `apps.json` (copy the Hos Viewer entry and change the values),
put its APK in `releases/`, and its logo in `assets/`. Set `"featured": true` on the one app you want
in the home hero. Categories already exist in the `categories` array; an app lists the ids it belongs
to, and a category only shows up on the site once an app uses it.

## Files

- `index.html`, `apps.html`, `app.html`, `story.html`, `founder.html`, `ai.html`, `support.html`,
  `contact.html`, `privacy.html`, `terms.html`, `404.html` - the pages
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

# Eng.H Apps

Static download site for Hossam's Android apps, served by GitHub Pages.

## Publish a new version

1. Put the APK in `releases/` (for example `releases/HosViewer-2.3.apk`).
2. Update that app's entry in `apps.json`: `version`, `versionCode`, `size` (bytes), `updated` (YYYY-MM-DD), `file`, `fileName`, `sha256`, and `changelog`.
3. Commit to `main`. Pages rebuilds on its own in about a minute.

## Add a new app

Add one entry to the `apps` array in `apps.json` and put its APK in `releases/`. Optionally add its logo to `assets/`.

## Layout

- `index.html` - the page
- `apps.json` - all app metadata the page reads
- `releases/` - APK files
- `assets/` - logos and icons

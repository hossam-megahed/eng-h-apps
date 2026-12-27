# Modifications in Stein Browser

Stein Browser is a modified build of [Cromite](https://github.com/uazo/cromite)
(GPL-3.0), which is itself based on Chromium.

**Base revision:** Cromite tag
[`v153.0.8010.37-11507ac1061b5ea227806f5e84db5a57df6ccf6a`](https://github.com/uazo/cromite/releases/tag/v153.0.8010.37-11507ac1061b5ea227806f5e84db5a57df6ccf6a)
(Chromium 153.0.8010.37, published 2026-09-15; the tag resolves to commit
`49c23e54e61a84486bb6581cccf6d51ada75999b`). This is the only Cromite release for
Chromium 153.0.8010.37, and it is the base this build carries (versionName
153.0.8010.37).

## What was changed

1. **Application name** changed to "Stein Browser".
2. **Package name** changed to `com.steinapps.browser`.
3. **Launcher icon** and in-app branding replaced with Stein Apps artwork.
4. **ABI set**: the build contains `arm64-v8a` and `armeabi-v7a` native
   libraries (universal). `x86` / `x86_64` libraries are not included.
5. **Native library alignment**: shared libraries are aligned for 16 KB page
   sizes (`zipalign -P 16`).
6. **Signing**: the APK is signed with the Stein Apps release key
   (`stein-release.jks`), not with the Cromite release key.

No Cromite or Chromium source files were modified. Items 1 to 6 are packaging
and branding changes applied to an unmodified Cromite source tree.

## Source

Corresponding source: https://github.com/uazo/cromite at the base revision above,
together with this document. Because no source files were changed, the upstream
source at that revision is the complete corresponding source for this build.

## License

Stein Browser is distributed under the GNU General Public License, version 3.
The full text is in `gpl-3.0.txt`. See `NOTICE-cromite.txt` for the copyright
notice.

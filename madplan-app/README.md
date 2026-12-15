# Madplan app

Android app for the daily meal plan and REMA 1000 shopping list.

## How updates work
- The page (`assets/index.html`) is bundled in the APK, so the app works offline.
- Each time the app opens it downloads `madplan-app/assets/index.html` from the
  `main` branch of this repository (which must be public). If its
  `content-version` is higher than the page being shown, the app saves it and
  shows an "Update" banner. Tapping it switches to the new version.
- **To publish a content update:** edit `assets/index.html`, raise
  `<meta name="content-version">` by 1, and push to `main`. No new APK needed.
  GitHub may take up to ~5 minutes to serve the new file.
- **If the Java code or `AndroidManifest.xml` changes:** raise `versionCode` in
  the manifest, set `min-app-version` in the page to that number, rebuild with
  `./build.sh`, and commit `Madplan.apk` to the repository root. Older apps then
  show a "Download" banner that opens the new APK.

## Build
`./build.sh` needs the Android SDK (`platforms;android-34`, `build-tools;35.0.0`)
and a JDK. It writes a signed `Madplan.apk`. Keep `madplan.keystore`: every
update must be signed with the same key, or Android refuses to install it.

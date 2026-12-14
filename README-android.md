# Open Late — Android app

The game is a static web app wrapped with [Capacitor](https://capacitorjs.com)
so it runs as a native Android app. The web code is unchanged; Android just
hosts the built `dist/` in a full-screen WebView, fully offline. Saves live in
the WebView's localStorage and persist across launches.

- **App id:** `io.github.alyxvrc.openlate`
- **App name:** Open Late
- **Min Android:** 7.0 (API 24) · **Target/compile:** API 36
- Config: `capacitor.config.ts` · Native project: `android/`

## One-time machine setup

You need a JDK (17 or 21) and the Android SDK. The simplest route is
[Android Studio](https://developer.android.com/studio) — install it and let it
fetch the SDK. For command-line builds, install the SDK command-line tools and
set `ANDROID_HOME` (or create `android/local.properties` with
`sdk.dir=/path/to/Android/sdk`). `local.properties` is git-ignored on purpose.

## Build / run

The web build must be copied into the native project before every Android
build. One command does both:

```bash
npm run cap:sync      # builds the web app with a relative base + copies it into android/
```

Then either:

**Android Studio (easiest):**
```bash
npm run android:open  # opens the android/ project in Android Studio
```
Pick a device/emulator and press Run. Android Studio builds, installs and
launches it.

**Command line (debug APK):**
```bash
cd android
./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```
Copy that APK to a phone (enable "install from unknown sources") and open it.

## Release build (for sharing / Play Store)

1. Create a signing keystore once:
   ```bash
   keytool -genkey -v -keystore openlate.keystore -alias openlate \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Reference it from `android/app/build.gradle` (a `signingConfigs` block) or
   via `~/.gradle/gradle.properties`, then:
   ```bash
   cd android && ./gradlew assembleRelease      # signed APK
   ./gradlew bundleRelease                       # .aab for Play Store upload
   ```
3. Play Store listing also needs a one-time $25 Google Play developer account
   plus an icon and screenshots.

## Notes

- `npm run build` (base `/RagsTo67/`) is for GitHub Pages. `npm run build:app`
  (relative base `./`) is for the Android/WebView build — assets must load from
  the app's local server, not from the `/RagsTo67/` sub-path. `cap:sync` uses
  `build:app`.
- The Android hardware **Back** button closes an open sheet first, then exits
  the app (wired in `src/main.ts`, no-op on the web build).
- The generated `android/app/src/main/assets/public/` is git-ignored — it's
  reproduced by `npm run cap:sync`, so run that after a fresh clone.
- To change the app icon, replace the `mipmap-*` resources under
  `android/app/src/main/res/` (or use `@capacitor/assets`).

/// <reference types="@capacitor/app" />
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "io.github.alyxvrc.openlate",
  appName: "Open Late",
  // The web build is copied here; build with a relative base so assets load
  // from the app's local server (npm run build:app). See README-android.md.
  webDir: "dist",
  android: {
    // Keep the dark game background behind the webview while it loads.
    backgroundColor: "#16181f",
  },
};

export default config;

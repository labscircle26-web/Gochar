# Gochar Android app

This Android project creates an installable APK named `Gochar.apk`.

- Package ID: `in.gochar.app`
- Display name: `Gochar`
- The APK launches a native Android Activity containing Gochar in an embedded WebView; it is not a Chrome shortcut or browser tab.
- The app starts at `https://gochar-new.vercel.app/`. Both official Gochar aliases (`gochar-new.vercel.app` and `gochar-three.vercel.app`) stay inside the app through canonical redirects. Only external links are opened in Android's browser.
- An internet connection is required for live transit calculations and account/server features.
- Personal Transit Alerts are calculated on the device from locally saved birth charts. Android schedules local reminders one day before and at the event time, including when Gochar is closed. Pending reminders are restored after a device restart.
- Notifications require the user to grant Android's notification permission. The app does not send birth details to a push-notification provider.
- The GitHub Actions build signs the debug APK with the standard Android debug key. This is suitable for direct installation/testing, not a Play Store production release.

The workflow copies the app's current logo from `public/gochar-icon-192.png` into the Android launcher resources during the build.

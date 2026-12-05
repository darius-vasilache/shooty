# Shooty for Android

The phone app (`apps/mobile`) is one code base for iPhone and Android. What's set up for Android:
package `app.shooty.mobile`, location in the background with the system's ongoing notification
("Noting places for your shoot", required by Android while a session records), the camera for
the sync code, an adaptive icon, edge-to-edge screens. The camera looks, the setup and the four
buttons are the same; Live Activities and Liquid Glass are iPhone-only (Android shows solid
panels).

## Try it today (no build)

```bash
pnpm mobile
```

Install **Expo Go** from Google Play and scan the QR in the terminal (same Wi-Fi). Background
location with the screen off needs a real build (below).

## A real build: an APK to install directly

No Play Store and no Mac needed. With a free Expo account:

```bash
cd apps/mobile
npx eas build -p android --profile preview
```

EAS builds it in the cloud and gives a link to an `.apk`; open it on the phone and allow
"Install unknown apps" for the browser once. Anyone can install it the same way: Android allows
installing apps from outside Google Play everywhere, not only in the EU.

Locally instead (Android Studio installed, phone on USB with USB debugging):

```bash
cd apps/mobile
npx expo run:android --device
```

## Google Play, later

`npx eas build -p android --profile production` makes an `.aab` for the Play Console (one-time
25 USD developer account). Play asks to justify background location: Shooty records places only
between Start and Stop, shows a notification all that time, and keeps everything on the phone.

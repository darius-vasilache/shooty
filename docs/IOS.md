# Shooty for iPhone: running it, and getting it to people (EU sideloading included)

The phone app lives in `apps/mobile` (Expo / React Native, shares `packages/core` with the desktop).

## 1. On your own iPhone (today)

Needs a Mac with Xcode and the iPhone on a cable (or the same Wi-Fi after the first time).

```bash
pnpm install
pnpm --filter @shooty/core build
cd apps/mobile
npx expo run:ios --device
```

- The first run creates the native `ios/` folder and builds with Xcode. Pick your iPhone when asked.
- Signing: Xcode › the `Shooty` target › Signing & Capabilities › Team. A **free Apple ID** works for
  your own phone, but the app stops opening after **7 days** (build it again). A paid Apple Developer
  account (99 USD / year) lasts a year and is needed for everything below.
- On the iPhone: Settings › General › VPN & Device Management › trust your Apple ID, and turn on
  Settings › Privacy & Security › Developer Mode.
- Background location ("Always") is what lets the phone note places in your pocket. iOS asks for
  "While Using" first and offers "Always" later; you can set it in Settings › Shooty › Location.

Looking at the screens without an iPhone: `pnpm --filter @shooty/mobile web` (no background
location or camera there).

## Live Activity and Dynamic Island

While a session records, the Lock Screen and the Dynamic Island show REC, the event, the running
time and the counts, with two buttons that work without opening the app: **Marker** and **This
place** (a place named "Place 1", "Place 2"… at that moment; rename it later). The layout is
`apps/mobile/src/liveActivity.tsx` (SwiftUI through Expo UI); `expo-widgets` adds the widget
extension when the native project is made (`expo run:ios` / EAS). It needs a real build (not Expo
Go), iOS 16.2 or later; the buttons need iOS 17. On iPhones with iOS 26 the controls use Liquid
Glass.

The extension shares an App Group with the app (`group.app.shooty.mobile`): with a paid account,
Xcode / EAS create it; with a free Apple ID, App Groups aren't available, so build without the
extension for now (remove `expo-widgets` from `app.json` plugins) or use a paid account.

## 2. To testers anywhere: TestFlight

Paid developer account. `npx eas build -p ios --profile production`, then `npx eas submit -p ios`,
and invite testers in App Store Connect › TestFlight. Up to 10,000 testers, 90 days per build.
This is the easiest way for friends outside the EU.

## 3. In the EU without the App Store: AltStore PAL

Under the Digital Markets Act, iPhone users in the EU can install apps from alternative
marketplaces. **AltStore PAL** is the open-source one that suits Shooty: you host the app
yourself and people add your "source" to AltStore PAL.

What it takes (check Apple's and AltStore's current pages before relying on any of it; the rules
and fees have changed several times):

1. **A paid Apple Developer account** and, in App Store Connect › Business, **accept the
   Alternative Terms Addendum for Apps in the EU**. Read the fee part: Apple's terms for apps
   outside the App Store have moved from a per-install fee to a commission on sales, and Shooty
   sells nothing, but confirm what applies when you accept.
2. **Upload a build** (as for TestFlight: `eas build` + `eas submit`) and send it for
   **notarization** instead of App Review: a lighter check (security, does it work, honest
   description). Same build number rules as the App Store.
3. Once notarized, App Store Connect gives an **Alternative Distribution Package (ADP)** for that
   version: a manifest, a signature and the app variants. **Host it unchanged** on a server of
   yours (for example GitHub Pages or a release asset).
4. Publish an **AltStore source**: a JSON file describing Shooty and where each version's ADP is.
   A starting point is in `apps/mobile/distribution/altstore-source.json`; fill in the IDs and
   URLs from App Store Connect, and follow AltStore's developer guide for the exact fields
   (AltStore PAL must process each new version before people can install it).
5. People in the EU install AltStore PAL, then add the source with a link like
   `altstore://source?url=https://…/altstore-source.json`, and install Shooty from there.
   Updates come the same way.

Good to know:
- It works on iPhones **in the EU with an EU Apple Account**; a VPN doesn't change that.
- AltStore PAL asks users for a small yearly fee (that goes to AltStore, not to you).
- **Web distribution** (installing straight from your own website) is also possible under the
  DMA, but Apple only allows it for established developers; AltStore PAL is the way to start.
- The app's code is GPL-3.0: as its author you can publish it through Apple's systems. If others
  contribute code later, ask them to agree to that (a short note in CONTRIBUTING) so their part can
  ship the same way.

## Sources

- Apple, Changes for apps in the EU: https://developer.apple.com/support/apps-in-the-eu/
- Apple, Get an alternative distribution package ID: https://developer.apple.com/help/app-store-connect/managing-alternative-distribution/get-an-alternative-distribution-package-id
- Apple, Distributing your app on an alternative marketplace: https://developer.apple.com/documentation/marketplacekit/distributing-your-app-on-an-alternative-marketplace
- AltStore, Distribute with AltStore PAL: https://faq.altstore.io/developers/distribute-with-altstore-pal

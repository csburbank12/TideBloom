# Tidebloom

A calm, clever puzzle game on a glowing reef. Draw through three or more matching sea creatures, then choose which way the tide falls.

One game file, three places to play:

| Where | What builds it | Native extras |
|---|---|---|
| iPhone app | Codemagic workflow `tidebloom-ios` → App Store Connect / TestFlight | Real haptics (Capacitor Haptics), full-screen play with edge swipes deferred so chains near the edge stay in the game |
| Android app | Codemagic workflow `tidebloom-android` → an `.aab` you upload to Google Play | Vibration, Back button that closes dialogs, pauses a level or steps back before it ever quits (Capacitor App) |
| Website | GitHub Actions workflow `Website` → GitHub Pages | Home page, privacy and support page, and the game at `/play/`, installable and playable offline |

The game itself is `www/index.html`, built from the sources in `game/src`. It checks where it is running and turns the right extras on.

## How it gets built

You don't need a Mac or Android Studio. Codemagic builds both apps in the cloud (`codemagic.yaml`), and GitHub builds the website on every push (`.github/workflows/website.yml` runs `scripts/build-site.mjs`). Another workflow, `Tests`, checks the game's rules whenever `game/` or `www/` changes. Follow [LAUNCH.md](LAUNCH.md) for the one-time setup of each.

## Files you might change

| What | Where |
|---|---|
| The game's code | `game/src/` (engine, levels, art, sound, screens), then run `python3 game/tools/make_www.py` |
| The game as shipped | `www/index.html` (rebuilt by `make_www.py`; don't edit by hand) |
| App Store and Google Play buttons on the website | `APP_STORE_ID` and `PLAY_LIVE` at the top of `scripts/build-site.mjs` |
| Support contact on the website | Repository variable `SUPPORT_EMAIL` (Settings > Secrets and variables > Actions > Variables). Without it the page links to GitHub Issues. |
| Website pages | `site/index.html` (home), `site/privacy/index.html` (privacy and support) |
| Store text, keywords, age rating and privacy answers | `STORE-LISTING.md` |
| App ID / package name | `capacitor.config.json`, `ios/App/App.xcodeproj/project.pbxproj`, `android/app/build.gradle`, `codemagic.yaml` (all `com.chrisburbank.tidebloom`) |
| Version shown in the stores | iPhone: `MARKETING_VERSION` in `ios/App/App.xcodeproj/project.pbxproj`. Android: `versionName` in `android/app/build.gradle`. Build numbers are set automatically. |
| App icon and splash | Source art in `assets/`. Generated copies: iPhone `ios/App/App/Assets.xcassets/`, Android `android/app/src/main/res/mipmap-*` and `drawable*/splash.png`, website `site/icons/` and `www/icons/`. |

After changing anything in `game/src`, run `python3 game/tools/make_www.py` and push. The website rebuilds itself; start new Codemagic builds for the apps. Each build copies the game into its project (`npx cap sync`).

## Android signing

Google Play needs every upload signed with your upload key, `tidebloom-upload.jks` (alias `upload`). It is not in this repository and must never be: `.gitignore` blocks `*.jks` and `keystore.properties`. Codemagic signs with the copy you add under Code signing identities > Android keystores, reference `tidebloom_upload`.

To build on your own computer instead, create `android/keystore.properties`:

```
storeFile=/full/path/to/tidebloom-upload.jks
storePassword=YOUR_PASSWORD
keyAlias=upload
keyPassword=YOUR_PASSWORD
```

## Working on it locally (optional)

```
npm install
npx cap sync
node scripts/build-site.mjs        # website into _site/
node game/tools/test_engine.js     # rules, previews, no deadlocks
node game/tools/test_onemove.js    # all 30 One Move puzzles solvable at par
node game/tools/verify_cal.js 24   # bot win rates for all 70 levels at their move limits
```

The Capacitor CLI needs Node 24 or newer. The iPhone project needs a current Xcode on a Mac; the Android project builds with JDK 21 and the Android SDK (`cd android && ./gradlew bundleRelease`). `game/tools/build.py` makes `game/dist/index.html` (Google Fonts version) for the browser QA scripts (`qa_powers.py`, which needs `pip install playwright`).

Font: Fredoka, SIL Open Font License (licence in `www/fonts/`). All art is drawn in code by the game; there are no third-party images.

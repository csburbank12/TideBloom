# Launching Reefturn

Everything is built in the cloud. These are the one-time steps, in the order that gets players fastest. The website is live in two minutes; the iPhone build needs about half an hour of setup; Android needs the Play Console.

## 1. Website (about 2 minutes)

1. On GitHub: this repository > **Settings > Pages > Build and deployment > Source: GitHub Actions**.
2. **Actions > Website > Run workflow**. After a minute the site is at `https://csburbank12.github.io/TideBloom/`:
   - `/` the home page, with screenshots and a Play button
   - `/play/` the game, installable from the browser and playable offline
   - `/privacy/` privacy policy and support. Both stores ask for this address.
3. Optional: to show an email address on the support page instead of a GitHub link, add a repository variable named `SUPPORT_EMAIL` (**Settings > Secrets and variables > Actions > Variables**), then run the workflow again. Apple and Google both expect a way to reach you; an email is easier for players than GitHub.

Every push to `main` republishes the site.

Optional, and best done before you share any links: rename the repository to `Reefturn` (Settings > General > Repository name). The website then moves to `https://csburbank12.github.io/Reefturn/`, and the old address stops working. Afterwards change `SITE_URL` in `game/src/ui.js` (run `python3 game/tools/make_www.py`) and the two URLs at the bottom of `STORE-LISTING.md`.

## 2. iPhone: TestFlight, then the App Store

Codemagic signs with the team's App Store Connect API key integration (named `Codemagic`). The iPhone app's ID is `com.csburbank.reefturn`; Android keeps `com.chrisburbank.tidebloom`. Players never see either.

1. **developer.apple.com > Certificates, Identifiers & Profiles > Identifiers > +**: App IDs > App. Description `Reefturn`, explicit Bundle ID `com.csburbank.reefturn`. No extra capabilities.
2. **Codemagic > Team settings > codemagic.yaml settings > Code signing identities > iOS certificates > Generate certificate**: an Apple Distribution certificate whose private key Codemagic keeps. (A certificate made elsewhere only works if its private key is uploaded too.)
3. **developer.apple.com > Profiles > +**: Distribution > **App Store Connect**, the `com.csburbank.reefturn` App ID and the certificate from step 2. Name it `Reefturn`.
4. **App Store Connect > Apps > + > New App**: iOS, name `Reefturn: Choose the Tide`, primary language English (U.S.), bundle ID `com.csburbank.reefturn`, SKU `reefturn`.
5. **Codemagic > Add application > GitHub > csburbank12/TideBloom**, project type "codemagic.yaml", then **Code signing identities > iOS provisioning profiles > Fetch profiles**: choose `Reefturn`. It should show its certificate as uploaded.
6. Optional sanity check: start **Reefturn iPhone check**. It compiles the app without signing and needs none of the steps above.
7. Start **Reefturn iOS**. When it finishes, the build appears in App Store Connect > TestFlight after Apple processes it (often 10 to 30 minutes). Export compliance is answered in the app (`ITSAppUsesNonExemptEncryption = NO`), so there is no prompt.

For the App Store page, everything is in `STORE-LISTING.md`: name, subtitle, promotional text, description, keywords, category (Games > Puzzle), age rating answers (4+) and the privacy answers (**Data Not Collected**). Screenshots are in `store/screenshots/iphone-6.9in`; the App Preview video is `store/video/reefturn-app-preview-6.9in.mp4`. Privacy policy URL and support URL: `https://csburbank12.github.io/TideBloom/privacy/`.

App Review notes worth pasting: "Single-player puzzle game. No account, no sign-in, no purchases, no ads, no network use. Plays fully offline with native haptics. The only notification is an optional daily reminder that the player switches on themselves (Settings > Daily reminder, or the button on the first Daily One Move result); it is scheduled on the device and nothing is sent to a server."

## 3. Android: Google Play

1. **Codemagic > Team settings > codemagic.yaml settings > Code signing identities > Android keystores > Add keystore**: upload `tidebloom-upload.jks`, enter its password as both the keystore password and the key password, key alias `upload`, reference name `tidebloom_upload`. Keep the file and password somewhere safe outside this repository: every future update must be signed with it (Play App Signing can reset a lost upload key, but it takes a support request).
2. **Play Console > Create app**: name `Reefturn: Choose the Tide`, default language English (United States), **Game**, **Free**. Accept the declarations.
3. In Codemagic, start **Reefturn Android** and download the `.aab` from the build's Artifacts list. Upload it to a testing track. Accept **Play App Signing** when asked; your key becomes the upload key. (Skip the `Tidebloom-android-v1.aab` sent with the first setup: it predates the Daily One Move, the tide pool and the new HUD. Codemagic's builds are numbered from 2, so they're always newer.)
4. Fill in the app content forms from `STORE-LISTING.md`: privacy policy URL, ads (none), data safety (no data collected or shared), content rating questionnaire (expect Everyone / PEGI 3), target audience. Choosing an audience that includes children under 13 brings in Google's Families policy, which Tidebloom already meets (no ads, no data) but which adds review questions.
5. Store listing: short and full description from `STORE-LISTING.md`, icon `store/play-icon-512.png`, feature graphic `store/play-feature-graphic-1024x500.png`, phone screenshots from `store/screenshots/android-phone`, and a YouTube link to `store/video/reefturn-trailer.mp4` as the promo video.
6. Production access: new personal developer accounts must first run a closed test with a minimum number of opted-in testers for a set period (it has been 12 testers for 14 days). The app's Dashboard in Play Console shows whether this applies and the current numbers. Start it early.

For later versions: raise `versionName` in `android/app/build.gradle` if you want a new version label, start **Reefturn Android** in Codemagic, and download the `.aab` from the build's Artifacts list. Version codes count up by themselves (2, 3, 4...).

## 4. When the apps are live

At the top of `scripts/build-site.mjs`, set `APP_STORE_ID` to the number in your App Store link and `PLAY_LIVE` to `true`, then push. The website shows the store buttons and drops the "coming soon" line.

## Playtests

`PLAYTEST.md` has the tester message, what to watch for, the questions to ask and the numbers that say "push harder". Run it on the website first: it costs nothing and needs no store accounts.

## Real-device test pass

Everything so far has run in desktop browser engines and emulated phones (including the save, backup-code, time-zone and midnight checks in `game/tools/test_save.py` and `test_daily.js`). Before release, try at least one older Android phone, one recent Android, one small iPhone and one recent iPhone, in the TestFlight or Play test build:

1. First 30 seconds: does a new player get through the tutorial without help, and does the first chain feel good?
2. Drag accuracy: long chains, diagonal links, fast swipes along a row, aiming the tide outward from the edge columns, closing loops.
3. Haptics on both platforms, and sound after the first tap (on iPhone the silent switch also silences the game).
4. Heat and battery over 15 minutes; watch whether battery saver switches itself on.
5. Settings > **Device check** produces a report testers can copy and send you. Settings > **Playtest report** shows that phone's own funnel.
6. Android Back button: it closes dialogs, pauses a level, steps back from menus, and only exits from the title screen.
7. Share a Daily Tide and a One Move result: the phone's own share menu should open.
8. Settings → Colour-blind symbols: every creature gets a small white shape.

## Analytics (off unless you turn it on)

By default nothing leaves the player's device, and the privacy page and store answers say so. To collect numbers from real players:

1. Run a receiver. `node game/tools/collector.js 8790 events.jsonl` is a small example: it accepts a POST and appends one JSON line per event. Put it behind HTTPS.
2. In `game/tools/make_www.py`, uncomment the `tidebloom-telemetry` meta tag, set its `content` to your HTTPS address, and run the script.
3. Read the results with `node game/tools/funnel.js events.jsonl`: tutorial completion, time to first chain, level-by-level win, lose and quit counts, D1/D7/D30 return, where sessions end and top errors.

**If you turn analytics on, update `site/privacy/index.html` and the store privacy answers first** (`STORE-LISTING.md` lists the answers for that case).

# Reefturn on itch.io

On a computer, sign in at itch.io, open the Dashboard, choose **Create new project**, and fill in the fields below.
Leave it as a **Draft** until the preview plays well, then switch it to **Public**.

## Files in this folder

- `reefturn-itch.zip`: the game (index.html at the top, 11 files, about 300 KB). Rebuild it with `python3 game/tools/make_itch.py` after `make_www.py`.
- `cover-630x500.png`: the cover image.
- Screenshots: use four or five from `store/screenshots/android-phone/` (01-chain, 03-whirlpool, 04-daily, 05-pool, 06-surge).

## Basics

| Field | Value |
|---|---|
| Title | Reefturn |
| Project URL | reefturn |
| Short description or tagline | Draw a chain, choose the tide. A calm, clever puzzle game. |
| Classification | Games |
| Kind of project | HTML |
| Release status | Released |
| Pricing | No payments (it has no ads and nothing to buy, so this matches the promise) |

## Uploads and embed

1. Upload `reefturn-itch.zip` and tick **This file will be played in the browser**.
2. Embed options:
   - **Embed in page**, viewport **450 × 780**. This fits on a laptop screen without scrolling.
   - **Mobile friendly**: on. If it asks for an orientation, choose **Portrait**.
   - **Automatically start on page load**: off. Players click to start, which also lets the sound play.
   - **Fullscreen button**: on. **Enable scrollbars**: off.

## Description

Paste this in the Description box:

> **Draw a chain. Choose the tide.**
>
> Drag through three or more matching sea creatures to clear them, side to side or corner to corner. The direction of your last swipe decides which way the tide flows, so everything left on the board falls that way. Pick the right tide and one move sets off cascade after cascade.
>
> - Seventy levels across seven worlds, from Coral Cove to the Lost Ocean
> - Nine Bloomlings to meet, from Inka the octopus to Snip the crab
> - Long chains grow Ripples, Pulses and Prisms. Close a loop for a Whirlpool. Fill the meter and send a Tide Surge from any side
> - A fresh Daily Tide every day, with a shareable grid of your moves
> - A Weekly Twist every Monday: one board for everyone, with one rule turned around
> - Challenge a friend with a link to the exact board you played, and your score to beat
> - A tide pool where every Bloomling you meet comes to live, to decorate with what you earn
> - A mastery goal on every level, and a replay (or clip) of your best move
> - Thirty One Move puzzles, plus Endless and Zen
> - Colour-blind symbols, keyboard play and reduced motion
> - No ads, no lives, no timers, nothing to buy
>
> **Controls:** drag with the mouse or a finger. On a keyboard: arrows move, Space starts a chain, arrows extend it and aim the tide, Enter lets go, S sends a Tide Surge.
>
> Also on the web at csburbank12.github.io/TideBloom (iPhone and Android versions coming soon).

When the apps are live, add their links in the **App store links** field.

## Details

| Field | Value |
|---|---|
| Genre | Puzzle |
| Tags | puzzle, match-3, casual, relaxing, cute, ocean, singleplayer, colorful, touch-friendly, 2d |
| Cover image | `cover-630x500.png` |
| Gameplay video or trailer | Upload `store/video/reefturn-trailer.mp4` to YouTube, then paste the link here |
| Screenshots | the four or five listed above |
| Made with | HTML5 / JavaScript |
| Inputs | Mouse, Touchscreen, Keyboard |
| Accessibility | Color-blind friendly, Interactive tutorial |
| Average session | A few minutes |
| Languages | English |
| Community | Comments |

## Generative AI disclosure

This field is required, and pages that leave out AI use can be dropped from itch.io's browse pages. Reefturn's code and text were written with an AI assistant, so answer **Yes**, then tick:

- **Code**
- **Text & Dialog**

The creatures, backgrounds and sounds are drawn and played by that code; no image or audio generator was used. Tick **Graphics** and **Sound** as well if you'd rather read the rule strictly.

## Page colours (Edit theme)

Background `#2a9f9a`, second background `#eef8f2`, text `#173033`, links `#9e1f2b`, buttons `#d63a46`.

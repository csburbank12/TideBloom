# Putting Reefturn on CrazyGames

Everything to upload is in this folder. Sign in at developer.crazygames.com, add a new game, and fill it in as below.

## Files

| Portal field | File |
|---|---|
| Game build (HTML5) | `reefturn-crazygames.zip` (index.html at the top level, 11 files, about 300 KB) |
| Landscape cover, 1920 × 1080 | `cover-landscape-1920x1080.png` |
| Portrait cover, 800 × 1200 | `cover-portrait-800x1200.png` |
| Square cover, 800 × 800 | `cover-square-800x800.png` |
| Landscape video, 1080p 16:9 | `preview-landscape-1920x1080.mp4` (17 s, no sound, opens on the cover) |
| Portrait video, 1080p 2:3 | `preview-portrait-1080x1620.mp4` (17 s, no sound, opens on the cover) |

## Settings

- **Orientation:** portrait. On desktop the game sits in the middle of its paper background, which CrazyGames allows for portrait games.
- **Mobile:** yes. **Engine:** HTML5. **Multiplayer:** no. **Category:** Puzzle. **Tags:** match 3, puzzle, relaxing, ocean, casual.
- **SDK:** not used. It's optional for the first stage (Basic Launch), and this build doesn't load it.

## Title

Reefturn

## Description

Draw a chain through three or more matching sea creatures to clear them. The way your last swipe points is the way the tide flows, so everything left on the board falls that way. Pick the right tide and one move sets off cascade after cascade.

Seventy levels across seven worlds, a fresh Daily Tide every day, thirty one-swipe puzzles, Endless and Zen. Long chains grow Ripples, Pulses and Prisms, closed loops become Whirlpools, and a full meter sends a Tide Surge across the board.

## Controls

- Mouse or touch: drag through matching creatures, side to side or corner to corner, then let go. The direction of your last drag is where the tide falls.
- Keyboard: arrow keys move, Space starts a chain, arrows extend it and aim the tide, Enter lets go, S sends a Tide Surge.

## What's different from the website version

`game/tools/make_crazygames.py` builds this zip from `www/`. The game knows it's on a portal, so shared results carry no link to another website, as CrazyGames requires. It also leaves out the install and offline features, because CrazyGames hosts the game itself.

## What happens next

The game goes through a quick review, then Basic Launch: it's live for a limited audience with no ads. After at least 7 days and 500 plays, CrazyGames compares its numbers to their benchmarks. If it does well, they invite you to a full release, which needs their SDK and shows their ads. That conflicts with the "no ads" promise on the stores and website, so treat the full release as a decision for later.

To update the build: run `python3 game/tools/make_www.py`, then `python3 game/tools/make_crazygames.py`, and upload the new zip.
To redraw the covers and videos: film the trailer scenes (`game/tools/trailer.py`), encode s1 to s4 as it describes, then run `python3 game/tools/crazygames_art.py` with the folder holding them.

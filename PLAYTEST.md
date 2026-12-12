# Reefturn playtests

The prelaunch audit's biggest open question is simple: do real people understand the tide, and do they come back? Bots already show every level can be won. Only people can show whether it is fun.

Run this on the website first. It is free, needs no store accounts, and works on any phone.

## Who to ask

Aim for 20 to 30 people who have never seen the game, in two groups:

- **Puzzle players:** people who already play Candy Crush, Two Dots or similar.
- **Non-players:** people who rarely play phone games at all.

Friends of friends are better than close friends: they are more honest and they don't know what you hoped for.

## The message to send

> Hi! I made a small puzzle game called Reefturn and I'd love 10 minutes of your honest opinion.
>
> Play it here on your phone: https://csburbank12.github.io/TideBloom/play/
>
> Please don't look anything up first. Just tap Play and see how far you get. If you feel like playing again tomorrow, do. If you don't, that's useful to know too.
>
> When you're done, send me answers to these four questions (one line each is fine):
> 1. What does your last swipe change?
> 2. Was any loss unfair? Which level?
> 3. Which mode would you open tomorrow?
> 4. Would you pay $2.99 for this exact game with no ads? $4.99?
>
> Then, if you don't mind: Settings (gear icon) → Playtest report → Copy report, and paste it to me. It only contains game events (levels started, won, lost), nothing personal.

## Watching two or three people play

If you can sit beside a few testers, you will learn more from them than from everyone else together. Hand them the phone, say only "it's a puzzle game, try it", and then **say nothing**. Note:

| Watch for | Good sign | Problem sign |
|---|---|---|
| First chain | Within 30 seconds, without help | Taps creatures one at a time; tries to swap them |
| The tide | Says or shows "it falls the way I swipe" by level 3 | Surprised where things land after level 3 |
| Aiming on purpose | Drags past the end to pick a direction | Always uses the direction the chain happened to end in |
| Specials | Smiles at the first Ripple, tries to make another | Ignores the coach card, never makes one on purpose |
| Losing | "Let me try that again" | Puts the phone down after the first loss |
| After 10 minutes | Asks how many levels there are | Asks how long this takes |
| The tide pool | Taps friends to hear them talk, drops snacks, names a favourite | Opens it once and never again |
| A rare Bloomling | Goes out of their way to clear the gold-ringed one | Doesn't notice it, or doesn't know why it mattered |
| A Tsunami or Maelstrom | Reacts out loud, watches the replay | Looks away, or says it was too much |

Write down anything they say out loud. Afterwards ask: "What did your last swipe do?" If they can't answer, the tutorial needs work, not the levels.

## The numbers that say "push harder"

These are our own targets for a small indie launch, set above the industry median on purpose because paid installs are expensive:

| Measure | Target | Where it comes from |
|---|---|---|
| Finish the tutorial | 85% or more | Playtest report: `tutorial_done` |
| First valid chain | within 30 seconds (median) | Playtest report: `first_chain`, and watching |
| Explain the tide afterwards | 80% or more | Question 1 |
| Come back the next day, unprompted | 30% or more | Testers' reports from day 2 (or analytics, if you turn it on) |
| Try a second mode after a few levels | 25% or more | Playtest report: `mode_start` events |
| Crashes or stuck screens | none | Device check reports, testers' messages |
| Play the Daily One Move on day 2 | 40% or more | Playtest report: Daily One Move days played |
| Share or challenge from the Daily One Move | 15% or more | Playtest report: Daily One Move shares |
| Visit the tide pool on day 2 | 30% or more | Playtest report: gifts opened |

If one early level makes many people quit, look at it on its own before changing anything else.

## Three things worth testing against each other

You can run these with two small groups each (10 people per side is enough to spot a big difference):

1. **First launch.** The game opens the full title screen: Play goes straight to level 1 (which shows the three basics as animated cards), and a "New here?" button offers the 20-second lesson. Compare that with a group whose Play starts the lesson first, and watch whether either group can say what the last swipe does.
2. **Trailer.** Show half your group `store/video/reefturn-trailer.mp4` (it shows the same chain played with two tides) and the other half only a screenshot. Ask which made them want to try it.
3. **Price.** Ask question 4 before and after they play. Write down both answers.

## Checks that need a real device

The browser checks are automated (`game/tools/test_save.py`, `test_daily.js`, `qa_powers.py`). These still need a person and a phone: see "Real-device test pass" in `LAUNCH.md`.

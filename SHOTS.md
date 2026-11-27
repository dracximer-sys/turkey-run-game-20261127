# SHOTS.md — Screenshots of GOBBLE DASH

All screenshots are real renders of the game running in desktop Chrome
(headless), viewport **1280×720**, served locally (`node serve.ts`).
Each URL uses a `?shot=` mode that plays a scripted, seeded autopilot and
freezes one frame — so every screenshot reproduces exactly from the same URL.

| File | URL | State shown |
| --- | --- | --- |
| `1-title.jpg` | `http://localhost:8080/?shot=title&seed=1` | **Cover.** Title screen: GOBBLE DASH, the story, the controls, START THE ESCAPE. |
| `2-play.jpg` | `http://localhost:8080/?shot=play&seed=1` | **Mid-run.** Tom mid-jump over a fence with the HUD (score, distance, stage, lives, dash meter, corn) and Farmer Gus closing in behind. |
| `3-caught.jpg` | `http://localhost:8080/?shot=caught&seed=1` | **Caught end screen.** A clumsy turkey that never jumps trips, stumbles, and Gus catches him — CAUGHT! with final score and RUN AGAIN. |
| `4-escaped.jpg` | `http://localhost:8080/?shot=escaped&seed=1` | **Escaped end screen.** Tom through the forest gate — ESCAPED! with confetti, final score and RUN AGAIN. |

Notes:

- The first file by name (`1-title.jpg`) is the cover.
- Each file must be ≤ 256 KiB, long side ≤ 1280 px, short side ≥ 480 px.
- Screenshots are saved as JPEG quality ~85 so they fit the size cap;
  they are never edited, cropped or composited.
- The `caught` shot is earned, not staged: the autopilot plays a turkey
  that never jumps, trips over the farm, and is caught three times by the
  farmer AI — the end screen is the game's own game-over path.

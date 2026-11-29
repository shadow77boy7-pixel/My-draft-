# ONE MARK: EARTH DEFENDER

A 3D educational space-shooting quiz game powered by **Three.js** and **Web Audio API**.

## Project Structure
- `index.html` — Main HTML layout, HUD, Start/Pause/Game Over screens, and Question Bank modal
- `css/styles.css` — Responsive glassmorphism HUD and mobile/desktop styling
- `js/audio.js` — Synthesized Web Audio API sound effects (lasers, explosions, impacts, fanfare)
- `js/questions.js` — Default 15-question bank + JSON/CSV bulk import & `localStorage` persistence
- `js/spaceScene.js` — Three.js 3D space environment (rotating Earth with dynamic visual damage, clouds, atmosphere, starfield, spiral galaxy, ringed gas giant, Moon, futuristic spaceship, 4 asteroids, laser beams, particle explosions)
- `js/main.js` — Game state machine, scoring, keyboard/mouse controls, and UI bindings

## How to Run in Google Chrome
1. Unzip `one-mark-earth-defender.zip` into a folder.
2. **Quickest method:** Double-click `index.html` to open it directly in **Google Chrome** (an internet connection is only needed on first load to fetch Three.js from CDN).
3. **Optional local server:** Run `python3 -m http.server 8000` inside the folder and open `http://localhost:8000` in Chrome.

## Controls
- **Answer / Fire Laser:** Click **A / B / C / D** or press `A`, `B`, `C`, `D` (or `1`, `2`, `3`, `4`)
- **Orbit 3D Camera:** Click and drag anywhere on the space background
- **Pause / Resume:** `P` or `Esc`
- **Mute / Unmute Sound:** `M` or click the speaker icon

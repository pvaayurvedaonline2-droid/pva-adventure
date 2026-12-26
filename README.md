# PVA Adventure

A 3D browser game. No build step: any static web server (such as GitHub Pages) can host this folder.
Opening `index.html` by double-click does not work, because browsers block JavaScript modules on `file://`.

- `js/config.js`: prizes, odds, stock, spins, gift names, information texts, logo path
- `js/story.js`: the nine friends, all conversations, treasure hunts, missions, badges
- `js/minigames.js`: quiz questions and memory match; `js/challenges.js`: obstacle course, plant challenge, race
- `js/hospital.js`, `js/garden.js`: the world; `js/engine.js`: materials, wall fading, shading
- `js/people.js`, `js/character.js`: character look and animation; `js/game.js`: controls, physics, camera, menus
- `tools/make_people.py`: rebuilds the character models in `assets/people`

Prizes, stock and codes live in the player's browser and are for demonstration. A real campaign must pick prizes, count stock and issue codes on a server.

Credits: three.js r160 (MIT). Character bodies are based on the MakeHuman base mesh and targets (CC0).

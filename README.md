# PVA Adventure

A 3D browser game. It has no build step: serve this folder with any static web server and open it.

    npx serve .

(Opening `index.html` by double-click does not work, because browsers block JavaScript modules on `file://`.)

- `js/config.js`: prizes, odds, stock, spins, gift names, information texts and the logo path
- `js/hospital.js`: the building; `js/garden.js`: the outdoors; `js/character.js`: people and animation
- `js/wheel.js`: Spin & Win; `js/game.js`: controls, physics, camera, objectives, menus; `js/audio.js`: sound
- `js/lib/`: three.js r160 (MIT licence)

Prizes, stock and codes live in the player's browser and are for demonstration. A real campaign must pick prizes, count stock and issue codes on a server.

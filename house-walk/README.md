# House Walk

A 3D Android game: walk around a two-storey house with ten rooms and a garden.

## Playing
- Left thumb walks (push further to go faster), right thumb looks around.
- Tap something, or point the dot at it and press the button, to use it: doors,
  light switches, TV, fireplace, fridge, tap, piano, record player and more.
- The sun button changes between day, evening and night.
- The red button fires the shotgun.
- The sliders button opens the debug menu: sensitivity, speed, field of view,
  resolution, flying, stats, lights, doors, jumping to a room, and updates.
- With a keyboard: WASD to walk, arrows or mouse to look, E to use, F to fire, T for time.

## Code
The game is a three.js page inside a WebView. It works offline; only the update check uses the internet.
- `web/src/house.js` – floor plan, walls, doors, windows, stairs, roof
- `web/src/furniture.js` – everything in the rooms; `garden.js` – outside and sky
- `web/src/materials.js` – lighting, one lamp and window set per room
- `web/src/player.js`, `controls.js`, `audio.js`, `main.js` – movement, touch, sound, game loop
- `web/src/shotgun.js`, `debug.js`, `updates.js` – shotgun, debug menu, update messages
- `src/` – the Android activity

Textures and sounds are generated in code, so there are no asset files.

## Releasing an update
Installed games read `version.json` on the `main` branch each time they start.
If its `code` is higher than theirs, they offer to download and install
`HouseWalk.apk` from the same folder. To release:
1. Raise `versionCode` and `versionName` in `AndroidManifest.xml`.
2. Write what is new in `notes` in `version.json`.
3. Run `./build.sh`, which fills in the rest of `version.json`.
4. Commit and merge to `main`. GitHub can take about 5 minutes to serve the new files.

## Build
`./build.sh` needs Node, a JDK and the Android SDK (`platforms;android-34`,
`build-tools;35.0.0`). It writes a signed `HouseWalk.apk`. Keep `housewalk.keystore`:
updates must be signed with the same key.

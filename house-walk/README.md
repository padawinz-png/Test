# House Walk

A 3D Android game: walk around a two-storey house with ten rooms and a garden.

## Playing
- Left thumb walks (push further to go faster), right thumb looks around.
- Tap something, or point the dot at it and press the button, to use it: doors,
  light switches, TV, fireplace, fridge, tap, piano, record player and more.
- The sun button changes between day, evening and night.
- With a keyboard: WASD to walk, arrows or mouse to look, E to use, T for time.

## Code
The game is a three.js page inside a WebView. It works offline and asks for no permissions.
- `web/src/house.js` – floor plan, walls, doors, windows, stairs, roof
- `web/src/furniture.js` – everything in the rooms; `garden.js` – outside and sky
- `web/src/materials.js` – lighting, one lamp and window set per room
- `web/src/player.js`, `controls.js`, `audio.js`, `main.js` – movement, touch, sound, game loop
- `src/` – the Android activity

Textures and sounds are generated in code, so there are no asset files.

## Build
`./build.sh` needs Node, a JDK and the Android SDK (`platforms;android-34`,
`build-tools;35.0.0`). It writes a signed `HouseWalk.apk`. Keep `housewalk.keystore`:
updates must be signed with the same key. Raise `versionCode` in
`AndroidManifest.xml` for each release.

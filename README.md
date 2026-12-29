# Sri Lankan browser games

Four small games in English and Sinhala. They run in any modern browser, with nothing to install.

- **[Planetarium](planetarium/)**: a 3D dome theatre with the real night sky over Sri Lanka, the solar system and a star-finding game for one or two players.
- **[Teak Ball](teak-ball/)**: throw a wooden teak ball at clay pots, coconuts and pins in a 3D village. One player, two players or online.
- **[Kite Battle](kite-battle/)**: cut your rivals' kite lines over Galle Face Green. One player, or two on the same screen.
- **[Night Climb](sri-pada-prototype/)**: a 3D prototype. Climb Sri Pada by torchlight in 1600 and reach the summit before sunrise.

## Play

Download the project and open `index.html`.

## Change

Each game keeps its text in `strings.js`. Settings are at the top of `game.js`, or in `rules.js` for Teak Ball.

## Credits

Night Climb, Teak Ball and Planetarium use [Three.js](https://threejs.org). Teak Ball also uses [cannon-es](https://github.com/pmndrs/cannon-es) and [MQTT.js](https://github.com/mqttjs/MQTT.js). The people in Teak Ball come from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox). All are under the MIT License, with copies in each `lib` folder.

Planetarium also uses star data, planet images and a sky library with their own licences. See its [README](planetarium/README.md#credits).

# Planetarium · ග්‍රහලෝකාගාරය

A 3D planetarium in the browser, in English and Sinhala.

| Part | What it does |
|---|---|
| Watch the show | A guided look at tonight's sky over Colombo at 8 pm |
| Night sky | Look around, zoom, tap anything for details, and change the hour, day or month |
| Solar system | Visit the Sun, the Moon and the eight planets |
| Find it | A game: find the named star, planet or constellation. One player, or two taking turns |

## Play

Open `index.html`. Drag to look around, scroll or pinch to zoom, and tap to choose. On a keyboard, use the arrow keys, + and −, and Esc for the menu. In the game, Enter chooses what is in the middle of the screen.

## What is real

- Stars, planets, the Sun and the Moon are placed for Colombo at the time shown.
- The Moon's phase is real. The Moon is drawn larger than it looks.
- In the solar system, the directions of the planets are real for today. Sizes and distances are not to scale.
- The dome room is made up. It is not a model of a real building.

## Files

| File | Purpose |
|---|---|
| `astro.js` | Sky positions, and the game's rules and points |
| `sky.js` | The dome room and the sky |
| `solar.js` | The solar system and planet facts |
| `game.js` | Screens, controls, the show and the game |
| `strings.js` | All text, in both languages |
| `audio.js` | Sounds, made in code |
| `data.js`, `textures.js` | Star data and images, packed so the game works without a server |

Test: `node tests/astro.test.js`

## Credits

- Stars, names and constellation lines: [d3-celestial](https://github.com/ofrohn/d3-celestial) (BSD 3-Clause)
- Sky positions: [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT)
- 3D: [Three.js](https://threejs.org) (MIT)
- Planet images: [Solar System Scope](https://www.solarsystemscope.com/textures/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), made smaller
- Milky Way: [NASA/Goddard Space Flight Center Scientific Visualization Studio](https://svs.gsfc.nasa.gov/4851/), made smaller
- Planet facts: [NASA Planetary Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/)

The library licences are in `lib`.

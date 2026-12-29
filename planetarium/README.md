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
- The telescope view shows the Moon, Mercury, Venus, Mars, Jupiter and Saturn at their true size, tilt and lighting for that moment, with Jupiter's four big moons in place.
- The Moon's phase is real. It is drawn larger than it looks until you zoom in. Its craters come from NASA height data, made about three times steeper so that they show.
- The cloud patterns on Earth and Jupiter are pictures, not today's weather.
- In the solar system, the directions of the planets are real for today. Sizes and distances are not to scale.
- The dome room is made up. It is not a model of a real building.

## Files

| File | Purpose |
|---|---|
| `astro.js` | Sky positions, and the game's rules and points |
| `room.js` | The dome room, the skyline and the children in the seats |
| `sky.js` | The sky and the telescope view |
| `solar.js` | The solar system and planet facts |
| `game.js` | Screens, controls, the show and the game |
| `strings.js` | All text, in both languages |
| `audio.js` | Sounds, made in code |
| `data.js`, `textures.js`, `people-data.js` | Star data, images and seated children, packed so the game works without a server |
| `textures-hd.js` | Sharper planet images, loaded on computers only when needed |

Test: `node tests/astro.test.js`

## Credits

- Stars, names and constellation lines: [d3-celestial](https://github.com/ofrohn/d3-celestial) (BSD 3-Clause)
- Sky positions: [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT)
- 3D: [Three.js](https://threejs.org) (MIT)
- Planet images: [Solar System Scope](https://www.solarsystemscope.com/textures/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), made smaller
- [Milky Way](https://svs.gsfc.nasa.gov/4851/) and [Moon](https://svs.gsfc.nasa.gov/4720/): NASA/Goddard Space Flight Center Scientific Visualization Studio, made smaller
- Children: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT), with changed colours and pose. They are not real people
- Seat fabric and carpet: [Poly Haven](https://polyhaven.com) (CC0)
- Planet facts: [NASA Planetary Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/)

The library licences are in `lib`.

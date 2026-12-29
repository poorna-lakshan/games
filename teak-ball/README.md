# Teak Ball (තේක්ක බෝල)

A 3D throwing game set in a Sri Lankan village, in English and Sinhala.

**This is a new game, not a traditional one.** No reliable source was found for a traditional teak ball game, so its rules were written for this project. The village setting is inspired by Sri Lankan rural life.

## Play

Open `index.html` in an up-to-date Chrome, Edge, Firefox or Safari. There is nothing to install. Everything except online multiplayer works without the internet.

| Mode | What it is |
|---|---|
| 1 player | Play the computer: easy, medium or hard |
| 2 players | Take turns on one device |
| Multiplayer | Play online. One player creates a room, the other enters its code |
| Challenge | 12 stages. Win up to three stars on each. Some stages have wind |
| Practice | No score or time limit, and the full path of the ball is shown |

## Rules

1. Players take turns throwing a wooden teak ball from behind the white line, two throws each turn.
2. Knock targets down to score: clay pot 1, king coconut 2, painted teak pin 3.
3. One target each round is golden and is worth double.
4. Knock down several targets with one throw for extra points: 1 for two, 2 for three, 4 for four or more.
5. Knock down every target in one turn for 3 extra points.
6. The targets change each round, in a different order each match. After five rounds, the highest score wins.
7. If scores are level, play up to three extra rounds. After that it is a draw.
8. Each throw has a 30 second limit.

Rounds, throws and the time limit can be changed in Settings.

In Challenge mode, half the targets earns one star, three quarters earns two, and all of them earns three. The flag shows which way the wind blows.

## Controls

| Action | Computer | Phone |
|---|---|---|
| Aim | Mouse or arrow keys | Drag |
| Walk along the line | A and D | ◀ ▶ |
| Throw | Hold the mouse button or Space, let go | Hold the Throw button, let go |
| Pause | Esc or P | Pause button |

The power bar goes up and then down again, so timing matters.

## Files

| File | Job |
|---|---|
| `rules.js` | Rules, scoring, turn order and target layouts. No graphics or physics |
| `physics.js` | Ball and target physics, and the computer player |
| `world.js` | The 3D village, children and camera |
| `audio.js` | Sounds, all made in code |
| `net.js` | Online connection |
| `ui.js`, `style.css` | Menus, settings and saved scores |
| `strings.js` | All text, in English and Sinhala |
| `game.js` | Connects the parts |

To use different rules, edit `DEFAULT_RULES`, `LAYOUTS` and `STAGES` in `rules.js`. If the way of scoring or taking turns changes, edit the `Match` class in the same file.

All models, pictures and sounds are made in code, so there are no separate asset files.

## Test

With [Node.js](https://nodejs.org) installed, run these from this folder:

```
node tests/rules.test.js
node tests/physics.test.js
```

To test online play by hand, open the game in two browser windows side by side, create a room in one and join it from the other.

## Online play

Both devices connect to three free public relay servers (EMQX, HiveMQ and shiftr.io), so online play works on networks that block direct connections. It needs at least one server that both devices can reach. The servers are listed at the top of `net.js`.

Names and moves are encrypted with a key made from the room code. Messages are sent again if a device drops out for a short time. If a player is gone for a minute, the game ends.

Scores are saved only in the browser on each device.

## Credits

[Three.js](https://threejs.org), [cannon-es](https://github.com/pmndrs/cannon-es) and [MQTT.js](https://github.com/mqttjs/MQTT.js), all MIT License.

The people are 3D models and recorded movements from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT License, © 2020 Microsoft), with changed colours. They are packed in `people-data.js` (about 4 MB), and `people.js` places and moves them. If that file can't load, the game uses simple figures.

The licences are in `lib`.

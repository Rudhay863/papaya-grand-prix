# papaya-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Rudhay863/papaya-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Rudhay863/papaya-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Papaya Grand Prix is a complete orchard kart racer in the browser: you start fifth on an
eight-kart grid and race three laps against seven rivals. Drift bends to charge a boost,
grab `?` item boxes for turbo berries, bubble shields, slick peels, homing spark seekers
and the papaya star, risk the dirt shortcut through the grove, and cross the finish first.
Trailing karts draw stronger items, so comebacks stay alive to the final lap.

- Keyboard and mouse: WASD/arrows drive, Shift/Space drifts, E or click uses an item,
  holding the mouse steers toward the pointer, P pauses, M mutes.
- Live lap counter, place, standings, track map, speed and drift meter.
- Procedural WebAudio engine, item jingles and music loop; no external assets, no network.
- Plain static files under `game/`, split by job: `track.js`, `karts.js`, `items.js`,
  `race.js`, `render.js`, `hud.js`, `audio.js`, `input.js`, `main.js`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

Hand in / rebuild the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=xk7vph3j&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>

Referral: https://make.fun/r/xk7vph3j

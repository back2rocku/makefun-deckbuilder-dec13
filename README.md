# Emberfall Reliquary

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/back2rocku/makefun-deckbuilder-dec13/rank.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/back2rocku/makefun-deckbuilder-dec13/reward.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder about the last lantern-keeper descending a flooded reliquary: a 12-floor branching room map, turn-based card combat against enemies with telegraphed intents, burn/vulnerable/weak synergies, card drafts, rest-site upgrades, a shop, relics, elites and a boss, the Sunken Cantor. Entry for make.fun's "Make the best roguelike deckbuilder game" bounty.

## Play it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Click cards (or keys 1–5), click an enemy to target, E ends the turn.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>

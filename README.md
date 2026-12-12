# EMBERFUSE — cards that fuse and evolve

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Chapo1245/best-roguelike-deckbuilder-game-20261212-1600-chapo124574/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Chapo1245/best-roguelike-deckbuilder-game-20261212-1600-chapo124574/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder built for the [make.fun bounty](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600):
climb 7 floors of the Ashen Deep, draft a deck room by room, and melt
**THE FURNACE KING** at the top of the map.

## The twist: FUSION

Every card has an element — 🔥 EMBER, ❄️ FROST, 🌿 THORN, 🌀 VOID.
Press **F** and pick two cards of the same element from your hand: they fuse
into one **★ EVOLVED** card whose effects combine with a bonus, at the cost
of the dearer parent. The evolution is permanent — the parents leave your
deck and the evolved card stays for the whole run, so your deck grows
stranger and stronger the deeper you go.

## How to play

- **Mouse:** click cards to play them, click rooms on the map, click rewards.
- **Keys 1–5** play cards, **F** fuses, **E** ends the turn, **M** map,
  **D** deck, **H** help.
- Read the **ENEMY INTENT** banner before it lands: block big hits, race
  buffs, let Burn tick.
- Win a room to draft 1 of 3 cards into your deck. Choose your road:
  BATTLE, ELITE, REST, FORGE — then the BOSS.

## Run it

Static files, no build step, no network: open `game/index.html` in a desktop
browser, or serve the folder:

```sh
python3 -m http.server -d game 8080   # then open http://localhost:8080
```

`main.ts` (Node 22) is the make.fun hand-in program: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored library in `vendor/makefun-game.ts`.

MIT licensed. Original idea, names and art (emoji sprites, synthesized blips).

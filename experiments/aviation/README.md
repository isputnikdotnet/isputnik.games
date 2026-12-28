# Aviation Dynasty — the experiment

An airline game: choose a country, a city and who pays, rent aircraft, open routes and let the months pass (`/`). The aircraft
designer is at `/#designer`: design an airliner, see it in 3D and see what it would do. It is **not part of the games app**: it isn't an npm workspace, the Docker
image doesn't copy it, and it lives on the branch `experiment/aviation`.

```
npm install
npm run dev     # http://localhost:5190
npm run lan     # built, and open to the home network on port 5191
npm test        # the figures against real airliners
npm run briefs  # after changing a formula: looks for the best answer to each brief
npm run build
```

- `src/engine/` — the design record, the layout, the cabin and the flight figures. Plain
  TypeScript with no screen in it, so it can move to `packages/engine` as it is.
- `src/airline/` — the countries and offers, the makers' aircraft (`market.ts`), who wants to
  fly where and what a flight costs (`economy.ts`), the months and the promises
  (`game.ts`), the rivals (`rivals.ts`) and what happens in the world (`events.ts`).
- `src/airline/makers.ts` — early orders, parts of makers and the airline's own aircraft.
- `src/airline/lists.ts` — the player's own aircraft and airlines, from a CSV file.
- `src/pictures/` — side views of the aircraft, made by the owner with an AI tool. An
  aircraft without one gets a drawing (`SideView.tsx`). `tools/picture.mjs` cleans a new
  picture and cuts out its fin, so that it can be painted.
- `src/scene/` — the 3D: the aircraft is built from the same layout the figures
  use; the hangar and the paint are drawn in code, so there are no asset files.
  `src/airline/looks.ts` says how each aircraft for sale looks (nose, wing tips, engines,
  propellers, decks) and `src/scene/dress.ts` applies it. A look changes no figure.
- `src/ui/` — the screen. English only for now; the engine sends codes, not words.

`test/player.ts` is a computer player: `test/balance-*.test.ts` has it run a sensible and a
careless airline in every country. Run them after changing any figure of the airline.

The figures are game estimates. `test/engine.test.ts` holds them to five real
airliners: weights within 10%, seats, range and runway within 15%. The real figures there are
rounded and were written from memory; check them against a source before relying
on them.

The plan: [docs/aviation-plan.md](../../docs/aviation-plan.md).

Not in it yet: owning part of an aircraft maker, avionics, saving on the
server (designs are kept in the browser), Russian.

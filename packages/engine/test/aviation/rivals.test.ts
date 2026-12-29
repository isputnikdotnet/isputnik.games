import assert from "node:assert/strict";
import { test } from "vitest";
import { HOURS, hoursOf, knownAt, marketOf } from "../../src/aviation/airline/economy.ts";
import { answer, barred, begin, fightOf, hints, marketNow, ordinary, pass, plan, temptedBy, rent, resultOf, rentOf, soundState, type State } from "../../src/aviation/airline/game.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { PLACES, placeOf } from "../../src/aviation/airline/places.ts";
import { AWAY, GROWN, LARGEST, LOW, PEACE, PUSH_MONTHS, SHARED, rivalsOf, type Foe } from "../../src/aviation/airline/rivals.ts";

test("some rivals are worth fighting and some are not", () => {
  let all = 0;
  let worth = 0;
  for (const [country, city] of [["nz", "akl"], ["fi", "hel"], ["us", "nyc"], ["es", "mad"]] as const) {
    const { home, state } = begin({ country, city, backer: "investors", extras: [] })!;
    for (const model of ["ax145", "pr296"]) for (const to of PLACES) {
      if (to === home || barred(home, to, model)) continue;
      const flights = Math.min(7, Math.floor(HOURS / hoursOf(modelOf(model), marketOf(home, to).distance)));
      for (const { name } of flights ? rivalsOf(country) : []) {
        const route = { to: to.id, model, flights, price: 1, opened: 0, foe: { rival: name, since: 0, weary: 0 } };
        const now: State = { ...state, month: 30, fleet: [{ model, owned: 0, rented: 1 }], routes: [route] };
        if (Math.max(...[0.8, 0.9, 1, 1.15, 1.3].map((price) => resultOf(home, { ...now, routes: [] }, { ...route, price }, 1).profit)) / 1e6 < rentOf(home, now, route) + 0.1) continue;
        const { cost, gain, months } = fightOf(home, now, route)!;
        assert.ok(months >= 4 && months <= 12 && cost >= 0 && gain > 0, JSON.stringify({ route, months, cost, gain }));
        all += 1;
        if (gain * PEACE > cost) worth += 1;
      }
    }
  }
  assert.ok(all > 60 && worth / all > 0.25 && worth / all < 0.8, `${worth} of ${all}`);
});

test("a fight lasts no longer than was said, and the loser keeps away", () => {
  const { founding, home, state } = begin({ country: "nz", city: "akl", backer: "investors", extras: [] }, 4)!;
  const flown = plan(home, rent(state, "ax145").state!, { to: "chc", model: "ax145", flights: 7, price: 1 }).state!;
  let now: State = { ...flown, routes: flown.routes.map((route) => ({ ...route, opened: -6, foe: { rival: rivalsOf("nz")[0]!.name, since: 0, weary: 0 } })) };
  const { months } = fightOf(home, now, now.routes[0]!)!;
  now = plan(home, now, { to: "chc", model: "ax145", flights: 7, price: LOW }).state!;
  const { rival } = now.routes[0]!.foe!;
  let took = 0;
  while (now.routes[0]!.foe) { now = pass(founding, home, { ...now, ask: null }); took += 1; assert.ok(took <= months, `still there after ${took}`); }
  assert.ok(took >= 4);
  assert.equal(now.beaten[rival], now.month + AWAY);
  assert.equal(now.routes[0]!.foe, undefined);
  assert.equal(now.routes[0]!.safe, now.month + PEACE);
});

test("suggestions don't follow good or bad times", () => {
  const { home, state } = begin({ country: "nz", city: "akl", backer: "investors", extras: [] })!;
  const good: State = { ...state, sponsor: 9, events: [{ kind: "boom", until: 9 }, { kind: "visitors", until: 9 }, { kind: "cheapFuel", until: 9 }] };
  assert.deepEqual(hints(home, good), hints(home, state));
  assert.deepEqual(ordinary(good).events, []);
});

test("advertising covers the routes there were when it was offered", () => {
  const { home, state } = begin({ country: "nz", city: "akl", backer: "investors", extras: [] })!;
  const early = plan(home, rent(state, "ax145", 2).state!, { to: "chc", model: "ax145", flights: 7, price: 1 }).state!;
  const late = plan(home, { ...early, month: 2, ask: { kind: "launch", sum: 0.65 } }, { to: "wlg", model: "ax145", flights: 7, price: 1 }).state!;
  const { routes, month } = answer(late, true).state!;
  assert.deepEqual(routes.map(({ opened }) => knownAt(month - opened)), [1, knownAt(0)]);
  assert.equal(placeOf("wlg")!.country, "nz");
});

/** An airline with one known route and a rival on it, for many different futures. */
function met(foe: Partial<Foe>, price: number, seed: number): { founding: ReturnType<typeof begin> & object; now: State } {
  const founding = begin({ country: "nz", city: "akl", backer: "investors", extras: [] }, seed)!;
  const flown = plan(founding.home, rent(founding.state, "ax145").state!, { to: "chc", model: "ax145", flights: 7, price }).state!;
  return { founding, now: { ...flown, month: 20, routes: flown.routes.map((route) => ({ ...route, opened: 0, foe: { rival: rivalsOf("nz")[0]!.name, since: 0, weary: 0, ...foe } })) } };
}

test("half-way through a fight the rival offers to share, or makes a last push and gives up", () => {
  let shared = 0;
  let pushed = 0;
  for (let seed = 1; seed <= 20; seed += 1) {
    const { founding: { founding, home }, now: first } = met({}, LOW, seed);
    let now = first;
    while (now.routes[0]!.foe && !now.routes[0]!.foe.turned) { if (now.ask) now = answer(now, false).state!; now = pass(founding, home, now); }
    const { foe } = now.routes[0]!;
    assert.ok(foe);
    if (now.ask?.kind === "share") {
      shared += 1;
      assert.ok(now.ask.sum > 0, "it says what sharing brings");
      assert.deepEqual(soundState(home, now)!.ask, now.ask);
      const { foe: friend, price } = answer(now, true).state!.routes[0]!;
      assert.deepEqual([friend!.size, friend!.deal, friend!.weary, price], [SHARED, true, 0, 1]);
      assert.ok(answer(now, false).state!.routes[0]!.foe!.weary > 0);
    } else {
      pushed += 1;
      assert.equal(foe.push, now.month + PUSH_MONTHS);
      for (let month = 0; month < PUSH_MONTHS; month += 1) { assert.ok(now.routes[0]!.foe); now = pass(founding, home, { ...now, ask: null }); }
      assert.equal(now.routes[0]!.foe, undefined);
      assert.ok(now.news.some(({ kind }) => kind === "push") && now.news.some(({ kind }) => kind === "left"));
    }
  }
  assert.ok(shared > 3 && pushed > 3, `${shared} and ${pushed}`);
});

test("a rival left alone moves on, grows or offers to share", () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 30; seed += 1) {
    const { founding: { founding, home }, now: first } = met({}, 1, seed);
    let now = first;
    for (let month = 0; month < 30 && now.routes[0]!.foe; month += 1) {
      now = pass(founding, home, now);
      if (now.ask?.kind === "share") { seen.add("share"); break; }
      if (now.ask) now = answer(now, false).state!;
      if (now.routes[0]!.foe?.size === GROWN) seen.add("grew");
    }
    if (now.news.some(({ kind }) => kind === "quit")) seen.add("quit");
  }
  assert.deepEqual([...seen].sort(), ["grew", "quit", "share"]);
});

test("a shared route holds until the player attacks", () => {
  const { founding: { founding, home }, now } = met({ size: SHARED, deal: true }, 1, 3);
  const at = placeOf("chc")!;
  assert.ok(marketNow(home, now, at).rivals < marketNow(home, met({}, 1, 3).now, at).rivals);
  const kept = pass(founding, home, { ...now, fleet: [{ model: "ax145", owned: 0, rented: 9 }], routes: now.routes.map((route) => ({ ...route, flights: 60 })) });
  assert.ok(!kept.news.some(({ kind }) => kind === "angry"), "many flights don't break it");
  const broken = pass(founding, home, { ...now, routes: now.routes.map((route) => ({ ...route, price: LOW })) });
  assert.ok(broken.news.some(({ kind }) => kind === "angry"));
  assert.equal(broken.routes[0]!.foe!.deal, undefined);
});

test("a game kept before rivals moved is still good", () => {
  const { founding: { home }, now } = met({}, 1, 1);
  const { beaten: _, ...old } = now;
  assert.deepEqual(soundState(home, old), now);
});

test("left alone, a rival grows on a good route and leaves a poor one", () => {
  const years = (people: number): { quit: number; most: number } => {
    let quit = 0;
    let most = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      const { founding: { founding, home }, now: first } = met({}, 1, seed);
      let now: State = { ...first, routes: first.routes.map((route) => ({ ...route, flights: people })) };
      assert.equal(temptedBy(home, now, now.routes[0]!), people > 1);
      for (let month = 0; month < 36 && now.routes[0]!.foe; month += 1) {
        now = pass(founding, home, { ...now, ask: null });
        most = Math.max(most, now.routes[0]!.foe?.size ?? 1);
      }
      if (now.news.some(({ kind }) => kind === "quit")) quit += 1;
    }
    return { quit, most };
  };
  const [good, poor] = [years(7), years(1)];
  assert.ok(poor.quit > good.quit * 2, `${poor.quit} and ${good.quit}`);
  assert.ok(good.most > GROWN && good.most <= LARGEST);
});

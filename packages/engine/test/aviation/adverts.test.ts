import { assert, test } from "vitest";
import { CAMPAIGN, MOST_CAMPAIGNS, TIRED, campaignAt } from "../../src/aviation/airline/adverts.ts";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { begin, campaign, campaignBrings, campaignFor, onceKnown, pass, plan, rent, resultOf, soundState, type State } from "../../src/aviation/airline/game.ts";

const { founding, home, state: first } = begin({ country: "pl", city: "waw", backer: "investors", extras: [] })!;
const flying = ["lhr", "par", "fra", "dxb", "krk"].reduce<State>((state, to) => plan(home, state, { to, model: "ax180", flights: 5, price: 1 }).state ?? state, { ...rent({ ...first, cash: 400 }, "ax180", 4).state!, events: [] });
const quiet = (state: State): State => ({ ...state, ask: null, events: [], cash: 400 });
const people = (state: State, to: string): number => resultOf(home, state, state.routes.find((each) => each.to === to)!).passengers;

test("a campaign brings more people to one part of the world, for a while", () => {
  const { cost, bar } = campaignFor(home, flying, "europe", "posters");
  assert.equal(bar, null);
  const on = campaign(home, flying, "europe", "posters").state!;
  assert.ok(Math.abs(flying.cash - on.cash - cost) < 1e-9 && cost > 0);
  assert.ok(people(on, "lhr") >= people(flying, "lhr") && campaignBrings(founding, home, flying, "europe", "posters") > 0);
  assert.equal(people(on, "krk"), people(flying, "krk"));
  assert.equal(people(on, "dxb"), people(flying, "dxb"));
  // What the airline is worth in ordinary times doesn't change.
  assert.equal(onceKnown(founding, home, on), onceKnown(founding, home, flying));
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(on)))!.campaigns, on.campaigns);
  assert.deepEqual(soundState(home, { ...flying, campaigns: [{ where: "moon", kind: "film", until: 3 }, null] })!.campaigns, []);
});

test("new routes there are known sooner, and then people are left alone for a while", () => {
  let [on, off] = [campaign(home, flying, "europe", "posters").state!, flying];
  const ends = campaignAt(on, "europe")!.until;
  for (let month = 0; month < 3; month += 1) [on, off] = [quiet(pass(founding, home, quiet(on))), quiet(pass(founding, home, quiet(off)))];
  const opened = (state: State, to: string): number => state.routes.find((each) => each.to === to)!.opened;
  assert.ok(opened(on, "lhr") < opened(off, "lhr"));
  assert.equal(opened(on, "dxb"), opened(off, "dxb"));
  while (on.month < ends) on = quiet(pass(founding, home, quiet(on)));
  assert.ok(on.news.some(({ kind, where }) => kind === "advertOver" && where === "europe"));
  assert.equal(campaign(home, on, "europe", "film").refused, "nothing");
  while (on.month < ends + TIRED) on = quiet(pass(founding, home, quiet(on)));
  assert.equal(on.campaigns.length, 0);
  assert.equal(campaignFor(home, on, "europe", "film").bar, null);
});

test("only so many at once, only where it flies, and a film is for later", () => {
  assert.equal(campaign(home, flying, "asia", "posters").refused, "fewRoutes");
  assert.equal(campaign(home, { ...flying, cash: 0.1 }, "europe", "posters").refused, "noMoney");
  const full = (["europe", "home"] as const).reduce<State>((state, where) => campaign(home, state, where, "posters").state!, flying);
  assert.equal(full.campaigns.length, MOST_CAMPAIGNS);
  assert.equal(campaign(home, full, "middleEast", "posters").refused, "enough");
  assert.ok(!decide(founding, home, flying, { do: "campaign", where: "europe", kind: "film" }).state);
  assert.ok(decide(founding, home, flying, { do: "campaign", where: "europe", kind: "posters" }).state);
  assert.ok(CAMPAIGN.film.months > CAMPAIGN.posters.months);
});

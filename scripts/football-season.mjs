// Runs Football Dynasty seasons with no UI, for balancing (docs/football-plan.md
// › Build steps, phase 1):
//
//   npm run football:season -- --seed 7 --seasons 5
//   npm run football:season -- --calibrate 10000
//
// A season prints each tier's top and bottom, the playoff winners, the top
// scorers, the money by tier and how long it took. --calibrate plays that many
// matches between evenly matched sides and prints the averages the
// calibration test holds.
import { Football } from "../packages/engine/dist/index.js";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? Number(args[index + 1]) : fallback;
};

const seed = option("seed", 1);
const seasons = option("seasons", 1);
const calibrate = option("calibrate", 0);

const name = (world, id) => world.clubs.find((c) => c.id === id)?.name.en ?? `#${id}`;
const money = (n) => `£${(n / 1_000_000).toFixed(2)}M`;
const pct = (n) => `${(n * 100).toFixed(1)}%`;

if (calibrate) {
  const world = Football.createWorld(seed);
  // Every match between two clubs of the same tier, drawn at random.
  const rng = new Football.Rng(seed);
  const t = { goals: 0, home: 0, draw: 0, away: 0, shots: 0, onTarget: 0, yellows: 0, reds: 0, nil: 0, fouls: 0, xg: 0, poss: 0, corners: 0 };
  const started = performance.now();
  for (let i = 0; i < calibrate; i++) {
    const tier = rng.int(1, 4);
    const clubs = world.clubs.filter((c) => c.tier === tier);
    const home = rng.pick(clubs);
    let away = rng.pick(clubs);
    while (away === home) away = rng.pick(clubs);
    const fixture = { id: i, seed: rng.int(1, 2 ** 31), home: home.id, away: away.id, competition: "league" };
    const state = Football.playMatch(Football.matchInput(world, fixture));
    const s = Football.summarize(state);
    const [h, a] = state.score;
    t.goals += h + a;
    if (h > a) t.home++; else if (h === a) t.draw++; else t.away++;
    if (h + a === 0) t.nil++;
    for (const side of s.stats) {
      t.shots += side.shots; t.onTarget += side.onTarget; t.yellows += side.yellows; t.reds += side.reds;
      t.fouls += side.fouls; t.xg += side.xg; t.corners += side.corners;
    }
    t.poss += s.stats[0].possession;
  }
  const n = calibrate;
  const ms = performance.now() - started;
  console.log(`${n} matches in ${(ms / 1000).toFixed(1)} s (${(ms / n).toFixed(2)} ms a match)`);
  console.log(`goals/match ${(t.goals / n).toFixed(2)}  home/draw/away ${pct(t.home / n)} / ${pct(t.draw / n)} / ${pct(t.away / n)}  0-0 ${pct(t.nil / n)}`);
  console.log(`shots/team ${(t.shots / n / 2).toFixed(1)}  on target/team ${(t.onTarget / n / 2).toFixed(1)}  xG/team ${(t.xg / n / 2).toFixed(2)}  corners/team ${(t.corners / n / 2).toFixed(1)}`);
  console.log(`fouls/team ${(t.fouls / n / 2).toFixed(1)}  yellows/match ${(t.yellows / n).toFixed(2)}  reds/match ${(t.reds / n).toFixed(3)}  home possession ${(t.poss / n).toFixed(1)}%`);
  process.exit(0);
}

const world = Football.createWorld(seed);
console.log(`World ${seed}: ${world.clubs.length} clubs, ${Object.keys(world.players).length} players, best-eleven level by tier ${bestElevens(world).join(" / ")}`);
for (let s = 0; s < seasons; s++) {
  const started = performance.now();
  const results = [];
  const times = [];
  const season = world.season;
  while (world.season === season) {
    const t0 = performance.now();
    results.push(Football.playDate(world));
    times.push(performance.now() - t0);
  }
  const ms = performance.now() - started;
  const record = results[results.length - 1].record;
  console.log(`\n=== Season ${record.season} — ${(ms / 1000).toFixed(1)} s, slowest league date ${Math.max(...times.slice(0, Football.LEAGUE_DATES)).toFixed(0)} ms, end of season ${times[times.length - 1].toFixed(0)} ms ===`);
  for (const tier of [1, 2, 3, 4]) {
    const table = record.tables[tier];
    const row = (r, i) => `${String(i + 1).padStart(2)}. ${name(world, r.club).padEnd(22)} ${String(r.points).padStart(3)} pts  ${r.goalsFor}-${r.goalsAgainst}`;
    console.log(`\nTier ${tier}`);
    table.slice(0, 3).forEach((r, i) => console.log(row(r, i)));
    console.log("    …");
    table.slice(-3).forEach((r, i) => console.log(row(r, table.length - 3 + i)));
    if (record.playoffWinners[tier]) console.log(`    playoff winner: ${name(world, record.playoffWinners[tier])}`);
    const top = record.topScorers[tier][0];
    if (top) {
      const p = world.players[top.player];
      console.log(`    top scorer: ${p ? `${p.first} ${p.last}` : `#${top.player}`} (${name(world, top.club)}) ${top.goals}`);
    }
  }
  const ledger = results.flatMap((r) => r.ledger);
  console.log("\nMoney by tier (average club, next season's tier):");
  for (const tier of [1, 2, 3, 4]) {
    const clubs = world.clubs.filter((c) => c.tier === tier);
    const cash = clubs.reduce((sum, c) => sum + c.cash, 0) / clubs.length;
    const wages = clubs.reduce((sum, c) => sum + Football.weeklyWages(world, c.id), 0) / clubs.length;
    const negative = clubs.filter((c) => c.cash < 0).length;
    const loans = clubs.filter((c) => c.boardLoan > 0).length;
    console.log(`  tier ${tier}: cash ${money(cash)}  wages ${money(wages * 52)}/yr  below zero ${negative}  board loans ${loans}`);
  }
  const kinds = {};
  for (const e of ledger) kinds[e.kind] = (kinds[e.kind] ?? 0) + e.amount;
  console.log("Ledger totals:", Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, money(v)])));
  const levels = bestElevens(world);
  const all = Object.values(world.players);
  console.log(`Best-eleven level by tier: ${levels.join(" / ")}   players ${all.length} (free ${all.filter((p) => p.club === null).length})`);
}


function bestElevens(world) {
  return [1, 2, 3, 4].map((tier) => {
    const best = world.clubs.filter((c) => c.tier === tier).map((c) => {
      const squad = Football.squadOf(world, c.id).map(Football.playerLevel).sort((a, b) => b - a).slice(0, 11);
      return squad.reduce((a, b) => a + b, 0) / squad.length;
    });
    return (best.reduce((a, b) => a + b, 0) / best.length).toFixed(2);
  });
}

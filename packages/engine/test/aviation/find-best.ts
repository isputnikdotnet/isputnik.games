import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { BRIEFS, forBrief, mark } from "../../src/aviation/design/briefs.ts";
import { fuelled } from "../../src/aviation/design/fuel.ts";
import { evaluate } from "../../src/aviation/design/performance.ts";
import { search, type Found } from "./brief-search.ts";

// npm run aviation:briefs: looks hard for the best answer to every brief and keeps it.
// Run it after changing a formula or a brief. Each brief has its own process.
const ANSWERS = new URL("./brief-answers.json", import.meta.url);
const BEST = new URL("../../src/aviation/design/brief-best.ts", import.meta.url);
const SEEDS = 12;

const better = (goal: string, a: number, b: number): boolean => (goal === "seats" ? a > b : a < b);
const only = process.argv[2];
if (only) {
  const brief = BRIEFS.find(({ id }) => id === only)!;
  let best: Found | null = null;
  // The answer kept from last time, if the formulas still allow it.
  const before = existsSync(ANSWERS) ? JSON.parse(readFileSync(ANSWERS, "utf8"))[only] : null;
  if (before) {
    const design = fuelled(forBrief(brief, before)).design;
    const marked = mark(brief, design, evaluate(design));
    if (marked.score !== null) best = { design, mark: marked };
  }
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    const found = search(brief, 30000, seed * 7919);
    if (found.mark.score !== null && (!best || better(brief.goal, found.mark.value!, best.mark.value!))) best = found;
  }
  process.stdout.write(JSON.stringify(best && { design: best.design, value: best.mark.value }));
} else {
  const kept: Record<string, object> = {};
  const found = await Promise.all(BRIEFS.map(({ id }) => new Promise<[string, { design: object; value: number } | null]>((done) => {
    const child = spawn(process.execPath, [...process.execArgv, process.argv[1]!, id], { stdio: ["ignore", "pipe", "inherit"] });
    let text = "";
    child.stdout.on("data", (part) => { text += part; });
    child.on("close", () => done([id, JSON.parse(text)]));
  })));
  const best: Record<string, number> = {};
  for (const [id, answer] of found) {
    if (!answer) throw new Error(`${id} is impossible`);
    kept[id] = answer.design;
    best[id] = Number(answer.value.toFixed(3));
  }
  writeFileSync(ANSWERS, `${JSON.stringify(kept, null, 1)}\n`);
  writeFileSync(BEST, `// Written by npm run aviation:briefs: the best figure a long search found for each brief.\nexport const BEST: Record<string, number> = ${JSON.stringify(best, null, 2)};\n`);
  console.log(best);
}

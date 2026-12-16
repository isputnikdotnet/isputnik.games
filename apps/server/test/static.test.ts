import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp, isFilePath } from "../src/app.js";

describe("the app's files", () => {
  let dir: string;
  let app: FastifyInstance;
  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "games-static-"));
    fs.mkdirSync(path.join(dir, "static"));
    fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><title>Games</title>");
    fs.writeFileSync(path.join(dir, "static", "index-abc123.js"), "console.log(1);");
    app = await buildApp({ gatewaySecret: "s3cret-s3cret-s3cret", devUser: null, staticPath: dir, dbPath: ":memory:", version: "0.0.0-test", stage: null });
  });
  afterAll(async () => {
    await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("serves a built file, and the page for any page of the app", async () => {
    const file = await app.inject({ method: "GET", url: "/games/static/index-abc123.js" });
    expect(file.statusCode).toBe(200);
    expect(file.headers["content-type"]).toMatch(/javascript/);
    const page = await app.inject({ method: "GET", url: "/games/chess/review/m/abc123?x=1" });
    expect(page.statusCode).toBe(200);
    expect(page.headers["content-type"]).toMatch(/text\/html/);
  });

  it("answers a file it does not have with a 404, never the page", async () => {
    for (const url of ["/games/static/index-gone99.js", "/games/static/index-gone99.css?v=2", "/games/icons/missing.png"]) {
      const res = await app.inject({ method: "GET", url });
      expect(res.statusCode, url).toBe(404);
      expect(res.headers["content-type"], url).not.toMatch(/text\/html/);
    }
  });

  it("tells a file from a page", () => {
    expect(isFilePath("/games/static/a")).toBe(true);
    expect(isFilePath("/games/sw.js")).toBe(true);
    expect(isFilePath("/games/dots/review/QjWEApYH3LH-sPMf")).toBe(false);
    expect(isFilePath("/games/history")).toBe(false);
  });
});

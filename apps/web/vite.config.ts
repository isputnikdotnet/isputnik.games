import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Everything this app serves lives under /games on the home origin (docs/plan.md →
// The contract): the pages, the hashed bundles under /games/static/, the API under
// /games/api/. The server serves the build with the same prefix, and the home
// gateway proxies the whole prefix unchanged.
const port = (fallback: number): number => {
  const fromEnv = Number(process.env.PORT);
  return Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : fallback;
};

// The offline worker (sw/worker.js) is told what this build is made of: every
// built file and everything in public/, so a device stores the whole app the
// first time it opens it. The version is a hash of that list — the built names
// carry their content's hash — so any release makes a new worker.
/** Aviation Dynasty needs the server to open at all, and its 3D, pictures and map
 *  are several megabytes: they stay out of what every visitor's device stores. */
const ONLINE_ONLY = /(^|\/)src\/(games\/aviation\/|styles\/aviation\.css)/;

function offlineWorker(): Plugin {
  const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
  return {
    name: "isputnik-games-offline-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const online = (name: string | null): boolean => name !== null && ONLINE_ONLY.test(name.replaceAll("\\", "/"));
      // The code reached from the page without going through such a game.
      const reached = new Set<string>();
      const reach = (file: string): void => {
        const chunk = bundle[file];
        if (reached.has(file) || chunk?.type !== "chunk" || online(chunk.facadeModuleId)) return;
        reached.add(file);
        [...chunk.imports, ...chunk.dynamicImports].forEach(reach);
      };
      Object.values(bundle).forEach((item) => { if (item.type === "chunk" && item.isEntry) reach(item.fileName); });
      const wanted = (file: string): boolean => {
        const item = bundle[file];
        return item.type === "chunk" ? reached.has(file) : !item.originalFileNames.some(online) && !/^static\/AviationPage-.*\.css$/.test(file);
      };
      const built = Object.keys(bundle).filter((file) => file !== "index.html" && !file.endsWith(".map") && wanted(file));
      const files = [...new Set([...built, ...readdirSync(at("./public"))])].sort();
      const template = readFileSync(at("./sw/worker.js"), "utf8");
      const version = createHash("sha256").update(JSON.stringify(files)).update(template).digest("hex").slice(0, 12);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: `const FILES = ${JSON.stringify(files)};\nconst VERSION = ${JSON.stringify(version)};\n${template}`
      });
    }
  };
}

export default defineConfig({
  base: "/games/",
  build: {
    assetsDir: "static"
  },
  plugins: [react(), offlineWorker()],
  server: {
    port: port(5174),
    proxy: {
      "/games/api": {
        target: "http://127.0.0.1:4200",
        changeOrigin: true
      }
    }
  },
  preview: {
    port: port(4174),
    proxy: {
      "/games/api": {
        target: "http://127.0.0.1:4200",
        changeOrigin: true
      }
    }
  }
});

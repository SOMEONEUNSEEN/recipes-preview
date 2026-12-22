import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { loadRevision } from "../scripts/lib/release-policy.mjs";

const root = "preview-pages/public";
const catalog = JSON.parse(fs.readFileSync("versions/catalog.json"));
const channels = {
  "v0.35.0": "v0.35.0-r1",
  "v0.34.0": "v0.34.0-r2",
};
const revisions = {};
const inputs = ["latest", "v0.35.0-r1", "v0.34.0-r2", "v0.34.0-r1"];
const base = "/recipes-preview";
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data) + "\n");

fs.mkdirSync(root, { recursive: true });
fs.mkdirSync("preview-pages/generated", { recursive: true });
for (const id of inputs) {
  const release = id === "latest" ? null : loadRevision(catalog, id);
  if (release) {
    // A shared client bundle is safe only while all renderers have identical
    // command code, strategies and vocabulary. Fail before uploading on drift.
    execFileSync("git", ["diff", "--exit-code", release.manifest.renderer, "--",
      "src", "scripts/assemble-content.mjs", "scripts/build-recipes-api.mjs",
      "strategies", "kv_store", "taxonomy.yaml", "platforms.yaml", "pnpm-lock.yaml",
      ":(exclude)src/lib/version-catalog.js"], { stdio: "inherit" });
  }
  const env = { ...process.env, CI: "true" };
  for (const key of Object.keys(env)) if (key.startsWith("RECIPES_")) delete env[key];
  env.RECIPES_SOURCES = path.resolve(release?.dir ?? ".", "sources.yaml");
  env.RECIPES_CHANNEL = id;
  env.RECIPES_HIDDEN = release?.manifest.excluded.join(",") || "";
  env.RECIPES_PUBLIC_DIR = path.resolve(".releases", "api", id);
  const run = (...args) => execFileSync(process.execPath, args, { stdio: "inherit", env });
  run("scripts/sync-sources.mjs");
  run("scripts/assemble-content.mjs", "--strict");
  env.RECIPES_CONTENT_DIR = path.resolve(".content", id);
  run("scripts/build-recipes-api.mjs");
  run("preview-pages/export-data.mjs", id);
  const summary = JSON.parse(fs.readFileSync(`preview-pages/generated/${id}.json`));
  const sources = release?.lock[id] || JSON.parse(fs.readFileSync("sources.lock.json")).latest;
  const manifest = { ...release?.manifest, id, sources, ...summary };
  write(`${root}/data/${id}/manifest.json`, manifest);
  revisions[id] = {
    version: manifest.version || "latest", count: summary.count, coverage: manifest.coverage,
    manifest: `${base}/data/${id}/manifest.json`, data: `${base}/data/${id}/${summary.file}`,
  };
}
for (const name of ["platform-logos", "providers", "vLLM-Full-Logo.png"]) {
  if (fs.existsSync("public/" + name)) fs.cpSync("public/" + name, root + "/" + name, { recursive: true });
}
const directory = { preview: true, base, channels, revisions };
write(root + "/versions.json", directory);
write("preview-pages/generated/catalog.json", directory);

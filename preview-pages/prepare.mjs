import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import yaml from "js-yaml";
import { loadRevision } from "../scripts/lib/release-policy.mjs";
import { matchesSource, sourceVersions } from "../scripts/lib/source-versions.mjs";
import { openHistory, buildHistory } from "./history.mjs";

const root = "preview-pages/public";
const catalog = JSON.parse(fs.readFileSync("versions/catalog.json"));
const channels = {};
for (const [version, policy] of Object.entries(sourceVersions())) {
  if (policy.state === "archived") continue;
  const line = catalog.channels[version];
  const id = line?.current;
  if (!id || (policy.state === "active" && !line.hold && !matchesSource(policy, loadRevision(catalog, id)))) {
    throw new Error(`${version} is out of sync. Run node scripts/recipe-versions.mjs sync`);
  }
  channels[version] = id;
}
const revisions = {};
const inputs = ["latest", ...Object.keys(catalog.revisions)];
const base = "/recipes-preview";
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data) + "\n");

const history = openHistory(catalog);
fs.rmSync(root + "/data", { recursive: true, force: true });
fs.mkdirSync(root + "/data", { recursive: true });
fs.mkdirSync("preview-pages/generated", { recursive: true });
for (const id of inputs) {
  const release = id === "latest" ? null : loadRevision(catalog, id);
  const historical = history.find(snapshot => snapshot.ids.includes(id));
  const cwd = historical?.cwd ?? process.cwd();
  if (release && !historical) {
    // Only share the current client when its command code and vocabulary match.
    execFileSync("git", ["diff", "--exit-code", release.manifest.renderer, "--",
      "src", "scripts/assemble-content.mjs", "scripts/build-recipes-api.mjs",
      "strategies", "kv_store", "taxonomy.yaml", "platforms.yaml", "pnpm-lock.yaml"], { stdio: "inherit" });
  }
  const env = { ...process.env, CI: "true" };
  for (const key of Object.keys(env)) if (key.startsWith("RECIPES_")) delete env[key];
  env.RECIPES_SOURCES = path.resolve(release?.dir ?? ".", "sources.yaml");
  env.RECIPES_CHANNEL = id;
  env.RECIPES_HIDDEN = release?.manifest.excluded.join(",") || "";
  env.RECIPES_PUBLIC_DIR = path.join(cwd, ".releases", "api", id);
  const run = (...args) => execFileSync(process.execPath, args, { cwd, stdio: "inherit", env });
  run("scripts/sync-sources.mjs");
  run("scripts/assemble-content.mjs", "--strict");
  env.RECIPES_CONTENT_DIR = path.join(cwd, ".content", id);
  run("scripts/build-recipes-api.mjs");
  run("preview-pages/export-data.mjs", id);
  if (historical) fs.renameSync(path.join(cwd, root, "data", id), path.join(root, "data", id));
  const summary = JSON.parse(fs.readFileSync(path.join(cwd, "preview-pages/generated", id + ".json")));
  const taxonomy = yaml.load(fs.readFileSync(path.join(env.RECIPES_CONTENT_DIR, "taxonomy.yaml"), "utf8"));
  const sources = release?.lock[id] || JSON.parse(fs.readFileSync("sources.lock.json")).latest;
  const manifest = { ...release?.manifest, id, sources, ...summary };
  write(`${root}/data/${id}/manifest.json`, manifest);
  revisions[id] = {
    version: manifest.version || "latest", count: summary.count, coverage: manifest.coverage,
    sourceVersion: id === "latest" || !!manifest.sourceVersion,
    supportsAuto: !!taxonomy.frontends?.auto,
    ...(release?.manifest.excluded.length && { excluded: release.manifest.excluded.map(id => id.toLowerCase()) }),
    core: sources.vllm, ascend: sources["vllm-ascend"],
    manifest: `${base}/data/${id}/manifest.json`, data: `${base}/data/${id}/${summary.file}`,
  };
}
for (const name of ["platform-logos", "providers", "vLLM-Full-Logo.png"]) {
  if (fs.existsSync("public/" + name)) fs.cpSync("public/" + name, root + "/" + name, { recursive: true });
}
const directory = { preview: true, base, channels, revisions };
write(root + "/versions.json", directory);
write("preview-pages/generated/catalog.json", directory);
execFileSync(process.execPath, ["preview-pages/postprocess.mjs"], { stdio: "inherit" });
buildHistory(history);

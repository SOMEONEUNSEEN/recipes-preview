// Keep each published renderer and exporter paired with its original inputs.
// Later snapshots contain older revisions too. The first publication owns them.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const snapshots = [
  "c8f177b3af5a887ce5a2a9014d96fff5e16d973c",
  "6560ae44c9b97a751b21748323a700124aea53c8",
];

// SHA-256 of each published /data/<revision>/recipes-*.json. A source lock
// alone cannot detect changes in the exporter or its dependencies.
const published = {
  "v0.34.0-r1": "a12fcf4b1d3844305f106b6190852acba4e034c30bf6936eb9078849c95f2fef",
  "v0.34.0-r2": "52215561c8b9ce980896b6617eb8c5cdd49e7bb5be251aae796582b5ead64cd3",
  "v0.35.0-r1": "33baacdfcd0b71db3baca1b3aa6ac6b5ce9d3113125d3cb6240ce3c0c899aa42",
  "v0.35.0-r2": "9a23c8995bbad766bfd7ac97aa6673549f38e7d69deba259806ede17307075bd",
  "v0.34.0-r3": "517c4ba792feef02340552059bdecbb66c489c6664d38c156da8f0d78db5fe7e",
  "v0.34.0rc1-r1": "e82e951e47cd2cb519b0366519891f91c08615a44a1818486f203c243856543b",
  "v0.35.0-r3": "572a491ab9d8e61df7e0408ec41496c42562e2a91ae973389aed8c3f951565ec",
  "v0.34.0-r4": "b1f382ea7dbc98d3bb4fa5485dc5fa6cc4d71b558069bdc1bdda1e46d65f50ee",
  "v0.34.0rc1-r2": "16f24cbd2ab7d66ce96cf0a55df5329ee4f919a288cd97ea92b9235f1017b7e1",
};

export function openHistory(catalog) {
  const seen = new Set();
  return snapshots.map(snapshot => openSnapshot(snapshot, catalog, seen));
}

function openSnapshot(snapshot, catalog, seen) {
  const git = (...args) => execFileSync("git", args, { stdio: "inherit" });
  fs.mkdirSync(".releases", { recursive: true });
  const cwd = fs.mkdtempSync(path.resolve(".releases/pages-"));
  process.once("exit", () => fs.rmSync(cwd, { recursive: true, force: true }));
  const file = name => path.join(cwd, name);
  git("-c", "core.autocrlf=false", "archive", "--format=tar", "-o", file("snapshot.tar"), snapshot);
  execFileSync("tar", ["--exclude=.claude", "-xf", "snapshot.tar"], { cwd });
  fs.unlinkSync(file("snapshot.tar"));
  const { revisions } = JSON.parse(fs.readFileSync(file("versions/catalog.json")));
  const ids = [];
  for (const [id, record] of Object.entries(revisions)) {
    if (record.digest !== catalog.revisions[id]?.digest) throw new Error(`Missing or changed history: ${id}`);
    if (!seen.has(id)) ids.push(id);
    seen.add(id);
  }
  // Share installed dependencies only under an unchanged lock. Sources are
  // cached by repository, path and commit. Assembled content stays isolated.
  git("diff", "--exit-code", snapshot, "--", "pnpm-lock.yaml");
  fs.mkdirSync(".sources", { recursive: true });
  for (const dir of ["node_modules", ".sources"]) fs.symlinkSync(path.resolve(dir), file(dir), "junction");
  fs.mkdirSync(file("preview-pages/generated"));
  return { cwd, ids, group: snapshot.slice(0, 7) };
}

export function buildHistory(history) {
  fs.rmSync("preview-pages/generated/history", { recursive: true, force: true });
  for (const snapshot of history) buildSnapshot(snapshot);
}

function buildSnapshot({ cwd, ids, group }) {
  const project = path.join(cwd, "preview-pages");
  for (const id of ids) {
    const summary = JSON.parse(fs.readFileSync(path.join(project, "generated", id + ".json")));
    if (published[id] !== summary.sha256) throw new Error(`Historical data changed: ${id}`);
  }
  // The pinned exporter has finished. Use the same site layout and navigation
  // everywhere, resolving the underlying src/ from this snapshot.
  fs.rmSync(project, { recursive: true });
  fs.cpSync("preview-pages", project, {
    recursive: true,
    filter: src => !["generated", "public", "out", ".next", "node_modules"].includes(path.basename(src)),
  });
  fs.mkdirSync(path.join(project, "generated"));
  for (const name of ["catalog.json", "platforms.json", "hf-dates.json"]) {
    fs.copyFileSync(path.join("preview-pages/generated", name), path.join(project, "generated", name));
  }
  // Keep public model paths unchanged. Only version the Next runtime assets.
  const config = path.join(project, "next.config.mjs");
  fs.renameSync(config, path.join(project, "pinned.config.mjs"));
  fs.writeFileSync(config, `import config from "./pinned.config.mjs";
export default { ...config, assetPrefix: config.basePath + "/history/${group}" };
`);
  execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build", "preview-pages"], {
    cwd, stdio: "inherit",
  });
  const output = path.join("preview-pages/generated/history", group);
  fs.mkdirSync(output, { recursive: true });
  for (const name of ["index.html", "_next"]) {
    fs.renameSync(path.join(project, "out", name), path.join(output, name));
  }
  fs.writeFileSync(path.join(output, "ids.json"), JSON.stringify(ids));
}

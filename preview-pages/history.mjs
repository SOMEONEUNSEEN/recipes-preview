// The initial Pages deployment used one reviewed client for its six revisions.
// Reproduce that exact project, including its exporter, when main moves on.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const snapshot = "c8f177b3af5a887ce5a2a9014d96fff5e16d973c";

export function openHistory(catalog) {
  const git = (...args) => execFileSync("git", args, { stdio: "inherit" });
  fs.mkdirSync(".releases", { recursive: true });
  const cwd = fs.mkdtempSync(path.resolve(".releases/pages-"));
  process.once("exit", () => fs.rmSync(cwd, { recursive: true, force: true }));
  const file = name => path.join(cwd, name);
  git("-c", "core.autocrlf=false", "archive", "--format=tar", "-o", file("snapshot.tar"), snapshot);
  execFileSync("tar", ["--exclude=.claude", "-xf", "snapshot.tar"], { cwd });
  fs.unlinkSync(file("snapshot.tar"));
  const { revisions } = JSON.parse(fs.readFileSync(file("versions/catalog.json")));
  for (const [id, record] of Object.entries(revisions)) {
    if (record.digest !== catalog.revisions[id]?.digest) throw new Error(`Missing or changed history: ${id}`);
  }
  // Share installed dependencies only under an unchanged lock. Sources are
  // cached by repository, path and commit. Assembled content stays isolated.
  git("diff", "--exit-code", snapshot, "--", "pnpm-lock.yaml");
  fs.mkdirSync(".sources", { recursive: true });
  for (const dir of ["node_modules", ".sources"]) fs.symlinkSync(path.resolve(dir), file(dir), "junction");
  fs.mkdirSync(file("preview-pages/generated"));
  return { cwd, revisions };
}

export function buildHistory({ cwd, revisions }) {
  const project = path.join(cwd, "preview-pages");
  fs.copyFileSync("preview-pages/generated/catalog.json", path.join(project, "generated/catalog.json"));
  // Keep public model paths unchanged. Only version the Next runtime assets.
  const config = path.join(project, "next.config.mjs");
  fs.renameSync(config, path.join(project, "pinned.config.mjs"));
  fs.writeFileSync(config, `import config from "./pinned.config.mjs";
export default { ...config, assetPrefix: config.basePath + "/history" };
`);
  execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build", "preview-pages"], {
    cwd, stdio: "inherit",
  });
  const output = "preview-pages/generated/history";
  fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output);
  for (const name of ["index.html", "_next"]) {
    fs.renameSync(path.join(project, "out", name), path.join(output, name));
  }
  fs.writeFileSync(path.join(output, "ids.json"), JSON.stringify(Object.keys(revisions)));
}

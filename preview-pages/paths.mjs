// Pre-create real directories for Pages. A direct request or refresh must
// always find the shell, even if only another revision contains that model.
import fs from "node:fs";
import path from "node:path";
const out = "preview-pages/out";
const read = name => JSON.parse(fs.readFileSync(path.join(out, name)));
const { channels, revisions, base } = read("versions.json");
const history = "preview-pages/generated/history";
const archived = new Set(JSON.parse(fs.readFileSync(path.join(history, "ids.json"))));
if (!fs.readFileSync(path.join(history, "index.html"), "utf8").includes(base + "/history/_next/")) {
  throw new Error("Historical client assets are not isolated");
}
fs.cpSync(path.join(history, "_next"), path.join(out, "history/_next"), { recursive: true });
const models = new Set();
for (const meta of Object.values(revisions)) {
  const data = read(meta.data.slice(base.length + 1));
  if (data.recipes.length !== meta.count) throw new Error("Incomplete recipe data");
  for (const recipe of data.recipes) models.add(recipe.hf_id);
}
for (const id of [...Object.keys(channels), ...Object.keys(revisions)]) {
  const shell = archived.has(channels[id] ?? id) ? history : out;
  for (const model of ["", ...models]) {
    const dir = path.join(out, "v", id, model);
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(path.join(shell, "index.html"), path.join(dir, "index.html"));
  }
}
fs.writeFileSync(path.join(out, ".nojekyll"), "");
console.log(`Published routes for ${models.size} distinct models across ${Object.keys(revisions).length} datasets`);

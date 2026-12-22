// Pre-create real directories for Pages. A direct request or refresh must
// always find the shell, even if only another revision contains that model.
import fs from "node:fs";
import path from "node:path";
const out = "preview-pages/out";
const read = name => JSON.parse(fs.readFileSync(path.join(out, name)));
const { channels, revisions, base } = read("versions.json");
const models = new Set();
for (const meta of Object.values(revisions)) {
  const data = read(meta.data.slice(base.length + 1));
  if (data.recipes.length !== meta.count) throw new Error("Incomplete recipe data");
  for (const recipe of data.recipes) models.add(recipe.hf_id);
}
for (const id of [...Object.keys(channels), ...Object.keys(revisions)]) {
  for (const model of ["", ...models]) {
    const dir = path.join(out, "v", id, model);
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(path.join(out, "index.html"), path.join(dir, "index.html"));
  }
}
fs.writeFileSync(path.join(out, ".nojekyll"), "");
console.log(`Published routes for ${models.size} distinct models across ${Object.keys(revisions).length} datasets`);

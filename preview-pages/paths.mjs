// Pre-create real directories for Pages. A direct request or refresh must
// always find the shell, even if only another revision contains that model.
import fs from "node:fs";
import path from "node:path";
const out = "preview-pages/out";
const read = name => JSON.parse(fs.readFileSync(path.join(out, name)));
const { channels, revisions, base } = read("versions.json");
const history = "preview-pages/generated/history";
const archived = new Map();
for (const group of fs.readdirSync(history)) {
  const shell = path.join(history, group);
  const prefix = `history/${group}/_next`;
  if (!fs.readFileSync(path.join(shell, "index.html"), "utf8").includes(`${base}/${prefix}/`)) {
    throw new Error("Historical client assets are not isolated for " + group);
  }
  fs.cpSync(path.join(shell, "_next"), path.join(out, prefix), { recursive: true });
  for (const id of JSON.parse(fs.readFileSync(path.join(shell, "ids.json")))) {
    if (archived.has(id) || !Object.hasOwn(revisions, id)) throw new Error("Invalid historical revision " + id);
    archived.set(id, shell);
  }
}

const routes = new Set(["", "browse", "api", "changelog"]);
// Match src/app/changelog/[[...page]]/page.js, where page 1 is /changelog.
const pageSize = 100;
const changes = JSON.parse(fs.readFileSync("changelog.json"));
for (let n = 2; n <= Math.ceil(changes.length / pageSize); n++) routes.add(`changelog/page/${n}`);

for (const [id, meta] of Object.entries(revisions)) {
  const data = read(meta.data.slice(base.length + 1));
  if (data.recipes.length !== meta.count) throw new Error("Incomplete recipe data");
  for (const name of ["cards", "search-index"]) {
    const index = read(`data/${id}/${name}.json`);
    const rows = name === "cards" ? index.recipes : index;
    if (rows.length !== meta.count || rows.some((r, i) => r.hf_id !== data.recipes[i].hf_id)) {
      throw new Error("Mismatched " + name + " for " + meta.data);
    }
  }
  for (const recipe of data.recipes) {
    routes.add(recipe.hf_org);
    routes.add(recipe.hf_id);
    for (const variant of Object.values(recipe.variants || {})) {
      const alias = variant?.model_id;
      if (/^[\w.-]+\/[\w.-]+$/.test(alias) && !alias.split("/").some(s => s === "." || s === "..")) routes.add(alias);
    }
  }
}
for (const id of ["", ...Object.keys(channels), ...Object.keys(revisions)]) {
  const shell = archived.get(channels[id] ?? id) ?? out;
  const root = id ? path.join(out, "v", id) : out;
  for (const route of routes) {
    if (!id && !route) continue;
    const dir = path.join(root, route);
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(path.join(shell, "index.html"), path.join(dir, "index.html"));
  }
}
fs.writeFileSync(path.join(out, ".nojekyll"), "");
console.log(`Published ${routes.size} routes across ${Object.keys(revisions).length} datasets`);

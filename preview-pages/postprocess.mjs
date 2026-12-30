// Build lightweight indexes after the immutable revision files are sealed.
import fs from "node:fs";
import yaml from "js-yaml";
import { toCardEntry, toSearchEntry } from "../src/lib/recipe-utils.js";

const root = "preview-pages";
const read = path => JSON.parse(fs.readFileSync(path));
const write = (path, data) => fs.writeFileSync(path, JSON.stringify(data));
const { base, revisions } = read(root + "/generated/catalog.json");
const { platforms } = yaml.load(fs.readFileSync("platforms.yaml", "utf8"));
write(root + "/generated/platforms.json", platforms);
let dates = {};
try {
  const response = await fetch("https://recipes.vllm.ai/hf-dates.json", { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const entries = await response.json();
  dates = Object.fromEntries(Object.entries(entries).filter(([, date]) => typeof date === "string" && Number.isFinite(Date.parse(date))));
} catch (err) {
  console.warn("HF release dates unavailable. Falling back to the default alphabetical sort.", err.message);
}
write(root + "/generated/hf-dates.json", dates);

for (const [id, revision] of Object.entries(revisions)) {
  const { recipes } = read(root + "/public" + revision.data.slice(base.length));
  const dir = root + "/public/data/" + id;
  for (const r of recipes) r.hf_released ||= dates[r.hf_id] || null;
  write(dir + "/search-index.json", recipes.map(toSearchEntry));
  write(dir + "/cards.json", { recipes: recipes.map(toCardEntry) });
}

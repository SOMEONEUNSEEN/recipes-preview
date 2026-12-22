// Run in a fresh process per revision so the recipe and taxonomy caches never mix.
import fs from "node:fs";
import path from "node:path";
import { getAllRecipes } from "../src/lib/recipes.js";
import { loadStrategies } from "../src/lib/strategies.js";
import { loadTaxonomy } from "../src/lib/taxonomy.js";
import { resolveSelection } from "../src/lib/recipe-render.js";
import { versionDifferences } from "../src/lib/version-selection.js";
import { hash } from "../scripts/lib/releases.mjs";

const id = process.argv[2];
const out = path.join("preview-pages/public/data", id);
const recipes = getAllRecipes();
const taxonomy = loadTaxonomy();
const strategies = loadStrategies();
if (!recipes.length) throw new Error("Empty recipe catalog for " + id);
fs.mkdirSync(out, { recursive: true });
for (const recipe of recipes) {
  const key = recipe.hf_id;
  if (!/^[\w.-]+\/[\w.-]+$/.test(key) || key.split("/").includes("..")) throw new Error("Invalid model path " + key);
  const query = new URLSearchParams();
  const result = resolveSelection(recipe, query, strategies, taxonomy, { versioned: id !== "latest" });
  if (versionDifferences(query, result).length) throw new Error("Missing default rendering for " + key);
  const presetPath = path.join(key, "presets");
  const from = path.join(process.env.RECIPES_PUBLIC_DIR, presetPath);
  if (fs.existsSync(from)) fs.cpSync(from, path.join(out, presetPath), { recursive: true });
}
const json = JSON.stringify({ recipes, taxonomy, strategies });
const sha256 = hash(json);
const file = "recipes-" + sha256.slice(0, 16) + ".json";
fs.writeFileSync(path.join(out, file), json);
fs.writeFileSync(`preview-pages/generated/${id}.json`, JSON.stringify({ count: recipes.length, file, sha256 }));
console.log(`${id} · ${recipes.length} recipes · ${file}`);

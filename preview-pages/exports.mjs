import { getRecipeByHfId } from "@/lib/recipes";
import { loadStrategies } from "@/lib/strategies";
import { loadTaxonomy } from "@/lib/taxonomy";
import { derivedVariantInfo, recipeCoverage } from "@/lib/recipe-coverage";
import { selectionMarkdown } from "@/lib/recipe-markdown";
import { resolveSelection } from "@/lib/recipe-render";
import { versionDifferences } from "@/lib/version-selection";
import { base, currentRoute, projectHref } from "./routes.mjs";

function builderQuery(selection) {
  const query = new URLSearchParams(selection);
  if (query.has("strategy") && !query.has("preset")) query.set("preset", "baseline");
  return query;
}

export function filePaths(hfId, selection) {
  const query = builderQuery(selection);
  const suffix = query.size ? `?${query}` : "";
  return {
    mdPath: projectHref(`/${hfId}.md${suffix}`),
    jsonPath: projectHref(`/${hfId}.json${suffix}`),
    apiPath: projectHref("/api"),
  };
}

// The formatter emits domain-root links to presets and page sections. The
// builder also uses domain-root URLs when copying a locally edited pool.
function projectMarkdown(text, hfId, revision) {
  const origin = window.location.origin;
  const root = `${origin}/${hfId}`;
  const page = new URL(projectHref(`/${hfId}`), origin).href;
  return text
    .replaceAll(`${root}/presets/`, `${origin}${base}/data/${revision}/${hfId}/presets/`)
    .replaceAll(`${root}.md?`, `${page}?format=md&`)
    .replaceAll(`${root}.json?`, `${page}?format=json&`)
    .replaceAll(`${root}?`, `${page}?`)
    .replaceAll(`${root}#`, `${page}#`)
    .replace(/\]\((?:https:\/\/recipes\.vllm\.ai)?(\/[\w-]+\/[\w-][\w.-]*\/?(?:[?#][^)\s]*)?)\)/g,
      (_, href) => `](${new URL(projectHref(href), origin).href})`)
    .replace("Unknown or incompatible values fall back to the recipe default, so check the Configuration line.",
      "If this selection is unavailable, open the interactive page and reset the recipe.");
}

export function selectionFile({ recipe, taxonomy, strategies, revision, initialQuery, modelUrl }) {
  const query = new URLSearchParams(initialQuery);
  const format = query.get("format");
  query.delete("format");
  const resolved = resolveSelection(recipe, query, strategies, taxonomy, { versioned: true });
  const differences = versionDifferences(query, resolved);
  if (differences.length) throw new Error(differences.map(d => `${d.param}: ${d.reason}`).join(", "));

  const target = new URL(modelUrl, window.location.origin);
  target.search = query.toString();
  const page = target.href;
  target.searchParams.set("format", "md");
  const md = target.href;
  target.searchParams.set("format", "json");
  const urls = { page, md, json: target.href };
  if (format === "json") {
    const coverage = recipeCoverage(recipe, taxonomy);
    const derived = derivedVariantInfo(recipe, resolved.selection.variant);
    return JSON.stringify({
      hf_id: recipe.hf_id, revision, selection: resolved.selection, ...resolved.rendering,
      ...(coverage && { coverage }),
      ...(derived && { derived }),
      page_url: page, markdown_url: md,
    }, null, 2) + "\n";
  }
  const text = selectionMarkdown(recipe, resolved, { strategies, taxonomy, urls });
  return projectMarkdown(text, recipe.hf_id, revision);
}

export async function copiedMarkdown(hfId, selection) {
  const { revision } = currentRoute();
  if (selection?.copyMarkdown) return projectMarkdown(await selection.copyMarkdown(), hfId, revision);
  return selectionFile({
    recipe: getRecipeByHfId(...hfId.split("/")), taxonomy: loadTaxonomy(), strategies: loadStrategies(),
    revision, initialQuery: builderQuery(selection?.query), modelUrl: projectHref(`/${hfId}`),
  });
}

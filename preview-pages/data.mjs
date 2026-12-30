import dates from "./generated/hf-dates.json";

// Every navigation is a new document. No shared server state, and no data
// from another release while rendering a page or resolving a clipboard action.
let dataset;
export function setDataset(data) {
  for (const recipe of data.recipes) recipe.hf_released ||= dates[recipe.hf_id] || null;
  dataset = data;
}
export const getAllRecipes = () => dataset.recipes;
export const loadTaxonomy = () => dataset.taxonomy;
export const loadStrategies = () => dataset.strategies;
export const loadStrategy = name => dataset.strategies[name] || null;

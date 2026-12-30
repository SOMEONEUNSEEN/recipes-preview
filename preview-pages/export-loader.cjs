// Keep the upstream menu and clipboard flow. Pages serves files from the
// selected browser dataset, including the guide omitted by the builder.
module.exports = function exportLoader(source, filename) {
  function replace(pattern, replacement) {
    const next = source.replace(pattern, replacement);
    if (next === source) throw new Error(`Review Pages export adapter for ${filename}: ${pattern}`);
    source = next;
  }

  if (filename.endsWith("CopyPage.jsx")) {
    replace('"use client";', '"use client";\nimport { filePaths, copiedMarkdown } from "../../../preview-pages/exports.mjs";');
    replace(/const query = sel\?\.query .*\r?\n  const mdPath = .*\r?\n  const jsonPath = .*;/,
      "const { mdPath, jsonPath, apiPath } = filePaths(hfId, sel?.query);");
    replace(/const text = sel\?\.copyMarkdown .*fetch\(mdPath\).*\r?\n +if \(!r.ok\).*\r?\n +return r.text\(\);\r?\n +\}\);/,
      "const text = copiedMarkdown(hfId, sel);");
    replace('href="/api"', 'href={apiPath}');
  } else if (filename.endsWith("recipe-markdown.js")) {
    replace(/const response = await fetch\(`\/\$\{recipe.hf_id\}\.json`\);\r?\n +if \(!response.ok\).*\r?\n +const \{ guide \} = await response.json\(\);/,
      'const { guide } = getRecipeByHfId(...recipe.hf_id.split("/"));');
    source = 'import { getRecipeByHfId } from "@/lib/recipes";\n' + source;
  }
  return source;
};

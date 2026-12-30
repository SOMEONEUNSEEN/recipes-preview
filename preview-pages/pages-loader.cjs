// Use the official pages from each pinned renderer. Only adapt the server
// I/O and routing that a static GitHub Pages deployment cannot provide.
module.exports = function pagesLoader(source) {
  const file = this.resourcePath.replaceAll("\\", "/").split("/src/").pop();
  function replace(pattern, replacement) {
    const before = source;
    source = source.replace(pattern, replacement);
    if (source === before) throw new Error(`Review the Pages adapter for ${file}: ${pattern}`);
  }
  source = require("./export-loader.cjs")(source, file);
  if (file === "lib/strategies.js") return 'export { loadStrategies, loadStrategy } from "@pages/data.mjs";';
  if (file === "lib/taxonomy.js") return 'export { loadTaxonomy } from "@pages/data.mjs";';
  if (file === "lib/recipes.js") {
    const helpers = source.match(/^import .* from "\.\/command-synthesis\.js";/m)?.[0] || "";
    replace(/^[\s\S]+?(?=export function getRecipeByHfId)/,
      helpers + '\nimport { getAllRecipes } from "@pages/data.mjs";\nexport { getAllRecipes };\n');
  }
  if (file === "lib/platforms.js") {
    replace(/^[\s\S]+?(?=export function resolveRecipePlatforms)/,
      'import platforms from "@pages/generated/platforms.json";\nexport const loadPlatforms = () => platforms;\n');
  }
  if (file === "lib/changelog.js") {
    replace(/import \{ loadHidden \} from .*?;/, 'import { currentRelease } from "@pages/routes.mjs";');
    replace("loadHidden()", "new Set(currentRelease?.excluded || [])");
  }
  if (file === "lib/version-selection.js") {
    replace('export const release = JSON.parse(process.env.RECIPES_RELEASE || "null");',
      'import { currentRelease } from "@pages/routes.mjs"; export const release = currentRelease;');
  }

  if (file === "app/layout.js") {
    replace('import "./globals.css";', "");
    replace('"@/components/VersionPicker"', '"@pages/version-picker.jsx"');
    // History uses a nested disclosure. Opening it must not hide the wordmark.
    source = source.replace(" max-sm:has-[details]:[&>a>span]:hidden", "");
    replace("<PreviewBanner />", "");
    replace("<Analytics />", "");
    replace(/<a href="\/api"([^>]*)>JSON API<\/a>/, '<Link href="/api"$1>JSON API</Link>');
  } else if (file.startsWith("app/")) {
    // Params and recipe data have already resolved before the page mounts.
    source = source.replaceAll("export default async function", "export default function")
      .replace("async function pageNumber(", "function pageNumber(")
      .replace(/^export (?=(?:async )?function generate|const metadata)/gm, "")
      .replace(/\bawait (params|searchParams|pageNumber\()/g, "$1")
      .replace('import { notFound, redirect } from "next/navigation";',
        'import { notFound } from "next/navigation"; import { redirect } from "@pages/redirect.jsx";')
      .replace(/^(\s*)redirect\(/gm, "$1return redirect(");
    if (file === "app/page.js") replace("getAllRecipes().map(toCardEntry)", "getAllRecipes()");
  }
  if (file.endsWith("/SearchBox.jsx")) {
    replace('import { useRouter } from "next/navigation";', 'import { useRouter, searchIndexUrl } from "@pages/routes.mjs";');
    replace('fetch("/search-index.json")', "fetch(searchIndexUrl())");
  }
  if (file.endsWith("/ModelSidebar.jsx")) replace('"next/navigation"', '"@pages/routes.mjs"');
  if (file.endsWith("/CommandBuilder.jsx")) source = source.replaceAll("{revisionInfo}", "");

  // Plain anchors (including Markdown links) need the same base as next/link.
  if (["app/browse/page.js", "components/recipes/CommandFallback.jsx", "components/recipes/CommandBuilder.jsx"].includes(file)) {
    source = source.replace(/href=\{(`\/[^`]+`)\}/g, "href={projectHref($1)}");
    source += '\nimport { projectHref } from "@pages/routes.mjs";\n';
  }
  return source.replaceAll('from "next/link"', 'from "@pages/link.jsx"')
    .replaceAll('from "react-markdown"', 'from "@pages/markdown.jsx"')
    .replaceAll('"/providers/', '"/recipes-preview/providers/')
    .replaceAll('"/platform-logos/', '"/recipes-preview/platform-logos/');
};

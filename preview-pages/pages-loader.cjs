// A standalone deployment gets RECIPES_RELEASE from Next at build time.
// On Pages each hard navigation selects one revision from the same bundle.
module.exports = function pagesLoader(source) {
  if (this.resourcePath.endsWith("PlatformLogos.jsx")) {
    return source.replaceAll('src="/platform-logos/', 'src="/recipes-preview/platform-logos/');
  }
  const line = 'export const release = JSON.parse(process.env.RECIPES_RELEASE || "null");';
  if (!source.includes(line)) throw new Error("Review the release binding before exporting this renderer");
  return source.replace(line, 'import { currentRelease } from "../../preview-pages/routes.mjs"; export const release = currentRelease;');
};

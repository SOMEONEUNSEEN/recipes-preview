// Canonical site URL used for metadataBase, sitemap, robots, JSON-LD, OG.
//
// Vercel supplies the production alias even on previews. Keep preview links
// on the exact deployment, including Markdown and JSON links on the API page.
const host = process.env.VERCEL_ENV === "production"
  ? process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
  : process.env.VERCEL_URL;

export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (host ? `https://${host}` : "https://recipes.vllm.ai");

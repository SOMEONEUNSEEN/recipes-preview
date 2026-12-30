import catalog from "./generated/catalog.json";

export const { base, channels, revisions } = catalog;
export const versions = ["latest", ...Object.keys(channels)];
export const revisionHistory = Object.keys(revisions)
  .filter(id => id !== "latest")
  .sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
export const pathFor = (id, model) => `${base}/v/${id}/${model ? model + "/" : ""}`;
export const resolveId = id => Object.hasOwn(channels, id) ? channels[id] : id;

export function currentRoute() {
  const { pathname, search } = typeof window === "undefined" ? { pathname: base } : window.location;
  const parts = pathname.slice(base.length).split("/").filter(Boolean).map(decodeURIComponent);
  const versioned = parts[0] === "v" && parts.length > 1;
  const id = versioned ? parts[1] : "latest";
  const model = parts.slice(versioned ? 2 : 0).join("/");
  const revision = resolveId(id);
  return { id, revision, model, query: new URLSearchParams(search) };
}

function activeRoot() {
  if (typeof window === "undefined" || !window.location.pathname.startsWith(base + "/v/")) return base + "/";
  return pathFor(currentRoute().id);
}

// GitHub Pages serves shared assets from the project root and a separate HTML
// shell for each route. Keep explicit /v/latest/ links scoped like other IDs.
export function projectHref(href, root = activeRoot()) {
  if (!href?.startsWith("/") || href.startsWith("//") || href === base || href.startsWith(base + "/")) return href;
  if (/^\/(providers|platform-logos|_next|data)\//.test(href)) return base + href;
  const url = new URL(href, "https://recipes.vllm.ai");
  let route = url.pathname.slice(1).replace(/\/$/, "");
  // Static hosts can't use the production extension rewrites for exports.
  const format = route.match(/^[^/]+\/[^/]+\.(md|json)$/)?.[1];
  if (format) {
    route = route.slice(0, -format.length - 1);
    url.searchParams.set("format", format);
  }
  return root + (route ? route + "/" : "") + url.search + url.hash;
}

export const searchIndexUrl = () => `${base}/data/${currentRoute().revision}/search-index.json`;
export const usePathname = () => "/" + currentRoute().model;
export const useRouter = () => ({ push: href => window.location.assign(projectHref(href)) });

const revision = typeof window !== "undefined" && currentRoute().revision;
export const currentRelease = revision && revision !== "latest" && Object.hasOwn(revisions, revision)
  ? { id: revision, ...revisions[revision] } : null;

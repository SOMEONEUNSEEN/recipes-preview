import catalog from "./generated/catalog.json";

export const { base, channels, revisions } = catalog;
export const versions = ["latest", ...Object.keys(channels)];
export const revisionHistory = Object.keys(revisions)
  .filter(id => id !== "latest")
  .sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
export const pathFor = (id, model) => `${base}/v/${id}/${model ? model + "/" : ""}`;
export const resolveId = id => Object.hasOwn(channels, id) ? channels[id] : id;

export function currentRoute() {
  const { pathname, search } = window.location;
  const parts = pathname.slice(base.length).split("/").filter(Boolean).map(decodeURIComponent);
  const [, id = "latest", ...model] = parts;
  const revision = resolveId(id);
  return { id, revision, model: model.join("/"), query: new URLSearchParams(search) };
}

const revision = typeof window !== "undefined" && currentRoute().revision;
export const currentRelease = revision && revision !== "latest" && Object.hasOwn(revisions, revision)
  ? { id: revision, ...revisions[revision] } : null;

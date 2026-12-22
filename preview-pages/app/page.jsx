"use client";

import { Suspense, useEffect, useState } from "react";
import { ArrowRight, BookOpen, ChevronRight, Copy, GitBranch, History, Layers, Plus, Search } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getProviderLogo, getProviderLogoClass } from "@/lib/providers";
import { compareRecipesByDateAdded } from "@/lib/recipe-utils";
import { useSelection } from "@/lib/selection-store";
import { versionLink } from "@/lib/version-selection";
import { base, channels, revisions, versions, revisionHistory, pathFor, currentRoute } from "../routes.mjs";
import { Recipe } from "./recipe";

const project = "https://github.com/SOMEONEUNSEEN/recipes-preview/tree/codex/recipe-versions-pages";
const example = "deepseek-ai/DeepSeek-V4.1-Flash";
const a3 = "?hardware=ascend_910c&strategy=pd_cluster&preset=ascend_a3_w4a8_pd";
const control = "rounded-lg border border-border bg-background px-3 py-2 text-sm hover:border-vllm-blue transition-colors";
const count = id => revisions[id].count.toLocaleString("en");

function SourceRef({ name, source }) {
  const { repo, ref, sha } = source;
  const url = `https://github.com/${repo}`;
  const tree = ref.split("/").map(encodeURIComponent).join("/");
  return <span className="inline-flex min-w-0 flex-wrap items-baseline gap-x-1.5">
    <span className="font-medium text-foreground">{name}</span>
    {ref !== sha && <a className="font-mono break-all hover:underline" href={`${url}/tree/${tree}/recipes`} title={repo}>{ref}</a>}
    <a className="font-mono text-vllm-blue hover:underline" href={`${url}/commit/${sha}`} title={`${repo}@${sha}`}>{sha.slice(0, 8)}</a>
  </span>;
}

function Header({ route }) {
  const { id, revision, model } = route;
  const current = useSelection(model);
  const info = revisions[revision];
  const [message, setMessage] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  function href(target) {
    const url = new URL(window.location.href);
    url.pathname = model ? "/" + model + "/" : "/";
    return versionLink(url.origin + base, target, url.href, current?.query);
  }
  async function copy(target) {
    const url = href(target);
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Copied " + target);
      setTimeout(() => setMessage(""), 2500);
    } catch { setMessage(url); }
  }
  return <>
    <header className="border-b border-border bg-background sticky top-0 z-40">
      <div className="mx-auto max-w-6xl px-4 min-h-16 flex flex-wrap items-center gap-2 sm:gap-4 py-2">
        <a href={base + "/"} className="flex items-center gap-2 font-semibold shrink-0">
          <img width="76" height="36" className="max-sm:w-14 dark:brightness-125" alt="vLLM" src={base + "/vLLM-Full-Logo.png"} />
          <span className="text-muted-foreground/50">/</span>Recipes
        </a>
        <span className="hidden md:inline-flex items-center rounded-md bg-vllm-blue/10 px-2 py-1 text-xs font-medium text-sky-700 dark:text-sky-300">Version preview</span>
        <label className="ml-auto flex gap-1.5 items-center text-sm">
          <Layers className="hidden sm:inline text-muted-foreground" size={16} />
          <span className="hidden sm:inline">Ascend</span>
          <select aria-label="Ascend recipe version" className={control + " max-w-[42vw]"} value={info.version}
            onChange={event => window.location.assign(href(event.target.value))}>
            {!versions.includes(info.version) && <option disabled value={info.version}>{info.version} (archived)</option>}
            {versions.map(version => <option key={version} value={version}>{version}</option>)}
          </select>
        </label>
        <a href={project} className="hidden md:flex items-center gap-1 text-sm hover:underline"><GitBranch size={15} /> Source</a>
        <ThemeToggle />
      </div>
    </header>
    <div className="mx-auto max-w-6xl px-4 pt-5 flex items-center flex-wrap gap-x-3 gap-y-2 text-sm text-muted-foreground">
      <a className="inline-flex items-center gap-1 hover:text-foreground" href={pathFor(id)}><BookOpen size={15}/> All recipes</a>
      <ChevronRight size={14} />
      <a href={info.manifest} title="View the source manifest" className="font-mono text-foreground hover:underline">{revision}</a>
      {info.coverage === "partial" && <span className="text-xs">Partial coverage · vLLM + Ascend</span>}
      {id !== info.version && channels[info.version] &&
        <a className="underline" href={href(info.version)}>Follow {info.version}</a>}
      <div className="flex flex-wrap gap-3 sm:ml-auto text-xs">
        <button className="flex items-center gap-1 hover:text-foreground" aria-expanded={showHistory}
          aria-controls="revision-history" onClick={() => setShowHistory(!showHistory)}>
          <History size={14}/> Revision history
        </button>
        {versions.includes(info.version) && <button className="flex items-center gap-1 hover:text-foreground" onClick={() => copy(info.version)}><Copy size={13}/>Copy version link</button>}
        {revision !== "latest" && <button className="flex items-center gap-1 hover:text-foreground" onClick={() => copy(revision)}><Copy size={13}/>Copy permanent link</button>}
      </div>
      {message && <span role="status" className="w-full text-right break-all text-xs">{message}</span>}
      <nav id="revision-history" aria-label="Revision history" hidden={!showHistory}
        className="w-full rounded-lg bg-muted/50 p-3 text-xs">
        <div className="flex flex-wrap gap-2">
          {revisionHistory.map(key => <a key={key} href={href(key)} aria-current={key === revision ? "page" : undefined}
            className="rounded-md border border-border bg-background px-2 py-1.5 font-mono hover:border-vllm-blue aria-[current=page]:border-sky-500">
            {key}
          </a>)}
        </div>
      </nav>
      {info.core && info.ascend && <div className="flex w-full flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-2 gap-y-1 text-xs">
        <SourceRef name="vLLM" source={info.core} />
        <Plus size={12} className="hidden sm:inline" />
        <SourceRef name="vLLM-Ascend" source={info.ascend} />
      </div>}
    </div>
  </>;
}

function Logo({ org, size = 30 }) {
  const logo = getProviderLogo(org);
  const [failed, setFailed] = useState(false);
  return logo && !failed
    ? <img src={base + logo} width={size} height={size} alt="" loading="lazy"
        onError={() => setFailed(true)} className={"rounded-md object-contain shrink-0 " + getProviderLogoClass(org)} />
    : <span className="grid place-items-center rounded-md bg-muted font-semibold" style={{ width: size, height: size }}>{org[0]}</span>;
}

function Directory({ route, recipes }) {
  const [search, setSearch] = useState(route.query.get("q") || "");
  const [ascend, setAscend] = useState(false);
  const matches = recipes.filter(r => (!ascend || Object.keys(r.meta.hardware || {}).some(h => h.startsWith("ascend_"))) &&
    [r.hf_id, r.meta.title, r.meta.provider].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  return <>
    <div className="flex flex-wrap justify-between items-end gap-3 mb-6">
      <div>
        <h1 className="font-semibold tracking-tight text-3xl md:text-4xl">Model recipes</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {revisions[route.revision].sourceVersion && revisions[route.revision].core.sha === revisions.latest.core.sha
            ? "Compare Ascend recipes using the same vLLM main commit."
            : "This saved revision uses its original vLLM and Ascend sources."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {versions.map(id => {
          const selected = route.revision === (channels[id] || id);
          return <a key={id} href={pathFor(id)} aria-current={selected ? "page" : undefined}
            className={control + (selected ? " border-sky-500 bg-sky-500/5 font-semibold" : "")}>
            {id} <span className="ml-1 text-xs font-normal text-muted-foreground">{count(channels[id] || id)}</span>
          </a>;
        })}
      </div>
    </div>
    {channels["v0.34.0rc1"] && channels["v0.34.0"] && <section className="mb-7 rounded-xl border border-sky-500/25 bg-sky-500/5 p-4 sm:px-6 sm:py-5 flex flex-wrap items-center gap-4">
      <Logo org="deepseek-ai" size={40} />
      <div className="flex-1 min-w-48">
        <h2 className="font-semibold">DeepSeek-V4.1-Flash · Ascend A3</h2>
        <p className="text-sm mt-1 text-muted-foreground">Try the same request before and after the A3 preset was added to the 0.34 branch.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <a className={control} href={pathFor("v0.34.0rc1", example) + a3}>v0.34.0rc1</a>
        <a className="flex items-center gap-2 bg-foreground text-background rounded-lg px-3 py-2 font-medium text-sm hover:opacity-85" href={pathFor("v0.34.0", example) + a3}>v0.34.0 <ArrowRight size={14}/></a>
      </div>
    </section>}
    <div className="flex items-center gap-3 flex-wrap">
      <label className="flex items-center gap-2 border rounded-lg border-border px-3 py-2 flex-1 min-w-48 focus-within:border-vllm-blue">
        <Search size={17} className="text-muted-foreground"/>
        <input value={search} onChange={e => setSearch(e.target.value)} type="search"
          aria-label="Search recipes" placeholder="Search models or providers" className="bg-transparent outline-none w-full text-sm"/>
      </label>
      <label className="flex gap-2 items-center text-sm cursor-pointer"><input type="checkbox" checked={ascend} onChange={e => setAscend(e.target.checked)}/> Ascend only</label>
      <span className="text-xs text-muted-foreground tabular-nums">{matches.length} models</span>
    </div>
    <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {matches.map(r => <a className="block min-w-0 border rounded-xl border-border hover:border-vllm-blue hover:shadow-sm transition p-4" key={r.hf_id} href={pathFor(route.id, r.hf_id)}>
        <div className="flex gap-3 items-center"><Logo org={r.hf_org}/><div className="min-w-0">
          <div className="text-xs text-muted-foreground">{r.meta.provider || r.hf_org}</div>
          <h2 className="font-semibold text-base break-words">{r.meta.title || r.hf_repo}</h2>
        </div></div>
        <p className="my-3 text-sm leading-5 text-muted-foreground line-clamp-2">{r.meta.description || r.hf_id}</p>
        <div className="flex gap-1.5 items-center flex-wrap">
          {[r.model?.parameter_count, ...(r.meta.tasks || []).slice(0, 2),
            Object.keys(r.meta.hardware || {}).some(h => h.startsWith("ascend_")) && "Ascend"].filter(Boolean)
            .map(tag => <span key={tag} className="text-xs rounded-md py-1 px-2 bg-muted">{tag}</span>)}
          <ArrowRight className="ml-auto text-muted-foreground" size={16} />
        </div>
      </a>)}
    </div>
    {!matches.length && <p className="text-center py-12 text-muted-foreground">No matches. Try another model name or release.</p>}
  </>;
}

function Preview() {
  const [route, setRoute] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const active = currentRoute();
    const controller = new AbortController();
    setRoute(active);
    document.title = (active.model || "vLLM Recipes") + " · " + active.revision;
    fetch(revisions[active.revision].data, { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error("Recipe data unavailable");
      return response.json();
    }).then(payload => {
      payload.recipes.sort(compareRecipesByDateAdded);
      setData(payload);
    }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, []);
  const recipe = data?.recipes.find(r => r.hf_id === route?.model);
  return <>
    {route && <Header route={route}/>}
    <main className="mx-auto max-w-6xl px-4 pt-7 pb-14">
      {error ? <p role="alert">{error}. Reload this page to try again.</p>
        : !data ? <p role="status" className="text-sm text-muted-foreground">Loading vLLM recipes…</p>
        : !route.model ? <Directory route={route} recipes={data.recipes}/>
        : !recipe ? <div className="rounded-xl border p-6 border-border"><h1 className="text-xl font-semibold break-all">{route.model}</h1>
          <p className="mt-2">This model is unavailable in {route.revision}. Choose a different version above.</p></div>
        : <Recipe recipe={recipe} taxonomy={data.taxonomy} strategies={data.strategies} revision={route.revision}
            initialQuery={route.query} modelUrl={window.location.origin + pathFor(route.id, route.model)} />}
    </main>
    <footer className="border-t border-border py-5 text-xs text-muted-foreground">
      <div className="mx-auto max-w-6xl px-4 flex flex-wrap gap-3 justify-between">
        <span>Unofficial preview · Configurations vary by hardware. Check image tags before deployment.</span>
        <a className="underline" href={base + "/versions.json"}>Version directory</a>
      </div>
    </footer>
  </>;
}

export default function Page() {
  return <Suspense><Preview /></Suspense>;
}

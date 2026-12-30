"use client";

import { useEffect, useState } from "react";
import Home from "@/app/page";
import Browse from "@/app/browse/page";
import Api from "@/app/api/page";
import Changelog from "@/app/changelog/[[...page]]/page";
import OrgLayout from "@/app/[org]/layout";
import Org from "@/app/[org]/page";
import Model from "@/app/[org]/[repo]/page";
import { getRecipeByHfId, getRecipesByOrg, findVariantRedirect } from "@/lib/recipes";
import { base, currentRoute, revisions, projectHref } from "../routes.mjs";
import { setDataset } from "../data.mjs";
import RecipeFile from "./recipe";

function Message({ children }) {
  return <main className="max-w-[1480px] mx-auto px-4 sm:px-6 py-8 space-y-3 text-sm text-muted-foreground">{children}</main>;
}

function View({ route, data }) {
  const { model, query, revision } = route;
  if (!model) return <Home />;
  if (model === "browse") return <Browse />;
  if (model === "api") return <Api />;
  const [org, repo, ...rest] = model.split("/");
  if (org === "changelog") return <Changelog params={{ page: model.split("/").slice(1) }} />;
  const recipe = repo && getRecipeByHfId(org, repo);
  if (rest.length || (repo ? !recipe && !findVariantRedirect(org, repo) : !getRecipesByOrg(org).length)) {
    return <Message>
      <p role="alert">{model} is unavailable in {route.id}.</p>
      <a className="text-vllm-blue hover:underline" href={projectHref("/browse")}>Browse all recipes</a>
    </Message>;
  }
  if (recipe && ["md", "json"].includes(query.get("format"))) {
    return <Message><RecipeFile recipe={recipe} taxonomy={data.taxonomy} strategies={data.strategies}
      revision={revision} initialQuery={query} modelUrl={projectHref("/" + recipe.hf_id)} /></Message>;
  }
  const searchParams = Object.fromEntries(Array.from(query.keys(), key => {
    const values = query.getAll(key);
    return [key, values.length === 1 ? values[0] : values];
  }));
  return <OrgLayout>
    {repo ? <Model params={{ org, repo }} searchParams={searchParams} /> : <Org params={{ org }} />}
  </OrgLayout>;
}

export default function Page() {
  const [page, setPage] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const route = currentRoute();
      const { model, revision } = route;
      if (!Object.hasOwn(revisions, revision)) throw new Error("Unknown recipe version.");
      const url = model ? revisions[revision].data : `${base}/data/${revision}/cards.json`;
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`Could not load ${route.id} (HTTP ${response.status}).`);
      const data = await response.json();
      if (controller.signal.aborted) return;
      setDataset(data);
      const title = { browse: "Browse all recipes", api: "API", changelog: "Changelog" }[model]
        || data.recipes.find(r => r.hf_id === model)?.meta.title || model;
      document.title = title ? title + " | vLLM Recipes" : "vLLM Recipes — Deploy any model on any hardware with vLLM";
      setPage({ route, data });
    }
    load().catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (page && location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, [page]);
  if (error) return <Message><p role="alert">{error}</p></Message>;
  return page ? <View {...page} /> : <Message>Loading...</Message>;
}

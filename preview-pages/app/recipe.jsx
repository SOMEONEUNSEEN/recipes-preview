"use client";

import { useMemo } from "react";
import { Link2 } from "lucide-react";
import Markdown from "react-markdown";
import { CommandBuilder } from "@/components/recipes/CommandBuilder";
import { ReferenceTabs } from "@/components/recipes/ConfigSections";
import { GuideLinks } from "@/components/recipes/GuideLinks";
import { guideRehypePluginsFor, guideRemarkPlugins } from "@/lib/guide-markdown";
import { whenLabels } from "@/lib/recipe-context";
import { selectionMarkdown } from "@/lib/recipe-markdown";
import { recipePresetQuery, resolveSelection } from "@/lib/recipe-render";
import { presetVariantKey } from "@/lib/command-synthesis";
import { derivedVariantInfo, recipeCoverage } from "@/lib/recipe-coverage";
import { toBuilderRecipe } from "@/lib/recipe-utils";
import { useSelection } from "@/lib/selection-store";
import { versionDifferences } from "@/lib/version-selection";

const guideComponents = {
  ...Object.fromEntries(["h1", "h2", "h3", "h4", "h5", "h6"].map((Tag) => [Tag, function Heading({ id, children }) {
    return (
      <Tag id={id}>
        {children}
        {id && (
          <a href={`#${id}`} data-guide-link className="guide-heading-link" aria-label="Copy link to this section">
            <Link2 size={16} aria-hidden="true" />
          </a>
        )}
      </Tag>
    );
  }])),
  table: function Table({ children }) {
    return <div className="guide-table"><table>{children}</table></div>;
  },
};

function Guide({ children, prefix, modelUrl }) {
  return (
    <Markdown skipHtml remarkPlugins={guideRemarkPlugins} rehypePlugins={guideRehypePluginsFor(prefix)} components={guideComponents}>
      {projectLinks(children, modelUrl)}
    </Markdown>
  );
}

function References({ recipe, taxonomy, strategies, defaultHardware, modelUrl }) {
  const hardware = taxonomy.hardware_profiles;
  const strategyLabels = Object.fromEntries(Object.entries(strategies).map(([id, s]) => [id, s.display_name || id]));
  const presets = Object.entries(recipe.presets || {}).map(([key, p]) => ({
    ...p,
    key,
    label: p.label || key,
    variants: (p.variants || []).map((v) => recipe.variants?.[v]?.label || recipe.variants?.[v]?.precision?.toUpperCase() || v),
    points: Object.entries(p.points || {}).map(([key, pt]) => ({ key, label: pt.label, concurrency: pt.concurrency })),
    image: typeof p.image === "string" ? { vllm: p.image } : p.image,
    linkQuery: recipe.meta.supported_variants?.[p.hardware]
      && !presetVariantKey(recipe, p, hardware[p.hardware], p.hardware)
      ? null : recipePresetQuery(recipe, key, hardware),
    runbook: p.runbook && <Guide modelUrl={modelUrl} prefix={`preset-${key}-`}>{p.runbook}</Guide>,
  }));
  const seen = new Map();
  const troubleshooting = (recipe.troubleshooting || []).map((t) => {
    const base = "issue-" + t.title.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s/g, "-");
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    const id = count ? `${base}-${count}` : base;
    return {
      ...t,
      id,
      labels: whenLabels(t.when, { hardwareProfiles: hardware, strategies, recipe }),
      body: <Guide modelUrl={modelUrl} prefix={`${id}-`}>{t.body}</Guide>,
    };
  });
  return (
    <GuideLinks>
      <ReferenceTabs
        hfId={recipe.hf_id}
        hardware={hardware}
        strategyLabels={strategyLabels}
        defaultHardware={defaultHardware}
        presets={presets}
        troubleshooting={troubleshooting}
        guide={recipe.guide && <Guide modelUrl={modelUrl}>{recipe.guide}</Guide>}
      />
    </GuideLinks>
  );
}

function selectionFile({ recipe, taxonomy, strategies, revision, modelUrl }, query, resolved, format) {
  const url = (format) => {
    const target = new URL(modelUrl);
    target.search = query.toString();
    target.searchParams.delete("format");
    if (format) target.searchParams.set("format", format);
    return target.href;
  };
  const urls = { page: url(), json: url("json"), md: url("md") };
  if (format === "json") {
    const coverage = recipeCoverage(recipe, taxonomy);
    const derived = derivedVariantInfo(recipe, resolved.selection.variant);
    return JSON.stringify({
      hf_id: recipe.hf_id, revision, selection: resolved.selection, ...resolved.rendering,
      ...(coverage && { coverage }),
      ...(derived && { derived }),
      page_url: urls.page, markdown_url: urls.md,
    }, null, 2) + "\n";
  }
  // The production formatter builds same-model references at the domain root.
  // Keep those links inside the project and pin all-points data to the revision.
  const root = `${new URL(modelUrl).origin}/${recipe.hf_id}`;
  const data = new URL(`../../../../data/${revision}/${recipe.hf_id}/presets/`, modelUrl);
  return projectLinks(selectionMarkdown(recipe, resolved, { strategies, taxonomy, urls }), modelUrl)
    .replaceAll(`${root}/presets/`, data.href)
    .replaceAll(`${root}.md?`, `${modelUrl}?format=md&`)
    .replaceAll(`${root}#`, `${modelUrl}#`)
    .replace("Unknown or incompatible values fall back to the recipe default, so check the Configuration line.",
      "If this selection is unavailable, open the interactive page and reset the recipe.");
}

// Keep links to other models in the same channel or pinned revision.
function projectLinks(markdown, modelUrl) {
  const prefix = new URL("../../", modelUrl).href;
  return (markdown || "").replace(
    /\]\((?:https:\/\/recipes\.vllm\.ai)?\/([\w-]+\/[\w-][\w.-]*)\/?(?=[?#)])/g,
    (_, model) => `](${prefix}${model}/`,
  );
}

function download(recipe, revision, format, text) {
  const type = format === "json" ? "application/json" : "text/markdown";
  const href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = document.createElement("a");
  link.download = `${recipe.hf_repo}-${revision}.${format}`;
  link.href = href;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

const buttonClass = "rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted";
const formats = { json: "JSON", md: "Markdown" };

function Downloads(props) {
  const { recipe, strategies, taxonomy, revision } = props;
  const current = useSelection(recipe.hf_id);
  if (!current) return null;
  const query = new URLSearchParams(current.query);
  if (query.has("strategy") && !query.has("preset")) query.set("preset", "baseline");
  const resolved = resolveSelection(recipe, query, strategies, taxonomy, { versioned: true });
  if (!resolved.rendering) return <p role="status">No command is available for this selection.</p>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm text-muted-foreground">Download this selection</span>
      {Object.entries(formats).map(([format, label]) => (
        <button type="button" key={format} className={buttonClass}
          onClick={() => download(recipe, revision, format, selectionFile(props, query, resolved, format))}>
          {label}
        </button>
      ))}
      {current.copyMarkdown && (
        <span className="text-xs text-muted-foreground">Local pool settings stay in your browser.</span>
      )}
    </div>
  );
}

export function Recipe({ recipe, taxonomy, strategies, revision, initialQuery, modelUrl }) {
  // Validate only the incoming link. Live changes are owned by CommandBuilder.
  const initial = useMemo(() => {
    const resolved = resolveSelection(recipe, initialQuery, strategies, taxonomy, { versioned: true });
    return { resolved, differences: versionDifferences(initialQuery, resolved) };
  }, [recipe, initialQuery, strategies, taxonomy]);
  const { differences, resolved } = initial;
  const title = (
    <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">
      <span className="font-normal text-muted-foreground">{recipe.hf_org}/</span>{recipe.hf_repo}
    </h1>
  );
  if (differences.length) {
    return (
      <div className="space-y-5">
        {title}
        <section role="alert" className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-5">
          <h2 className="font-semibold">Selection unavailable in {revision}</h2>
          <p className="text-sm">Choose another version above or reset this recipe before using its commands.</p>
          <ul className="list-disc space-y-1 pl-5 text-sm break-words">
            {differences.map(({ param, requested, used, reason }) => (
              <li key={param}>
                <code>{param}{requested != null && `=${requested}`}</code> — {reason}
                {used != null && <> (available value <code>{String(used)}</code>)</>}
              </li>
            ))}
          </ul>
          {initialQuery.size > 0 && (
            <a className="inline-block text-sm text-vllm-blue hover:underline" href={modelUrl}>Reset to {revision} defaults</a>
          )}
        </section>
      </div>
    );
  }
  const props = { recipe, taxonomy, strategies, revision, modelUrl };
  const format = initialQuery.get("format");
  if (format === "json" || format === "md") {
    const query = new URLSearchParams(initialQuery);
    query.delete("format");
    const text = selectionFile(props, query, resolved, format);
    return (
      <div className="space-y-4">
        {title}
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className={buttonClass} onClick={() => download(recipe, revision, format, text)}>
            Download {formats[format]}
          </button>
          <a className="text-sm text-vllm-blue hover:underline" href={modelUrl + (query.size ? `?${query}` : "")}>Open interactive recipe</a>
        </div>
        <pre className="max-h-[75vh] overflow-auto rounded-xl border border-border bg-muted p-4 text-sm">{text}</pre>
      </div>
    );
  }
  const { parameter_count, architecture, context_length } = recipe.model || {};
  const details = [parameter_count, architecture, context_length && `${context_length.toLocaleString("en-US")} token context`].filter(Boolean);
  const contextNotes = (recipe.notes || []).map((note, i) => ({
    title: note.title, when: note.when, body: <Guide modelUrl={modelUrl} prefix={`note-${i}-`}>{note.body}</Guide>,
  }));
  return (
    <div className="space-y-6">
      <header className="space-y-3">
        {title}
        {recipe.meta?.description && <p className="text-sm leading-relaxed">{recipe.meta.description}</p>}
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          {details.length > 0 && <span>{details.join(" · ")}</span>}
          <a href={`https://huggingface.co/${recipe.hf_id}`} target="_blank" rel="noreferrer" className="text-vllm-blue hover:underline">
            Hugging Face ↗
          </a>
        </div>
        <Downloads {...props} />
      </header>
      <section id="recipe-builder" className="scroll-mt-24">
        <CommandBuilder recipe={toBuilderRecipe(recipe)} taxonomy={taxonomy} strategies={strategies} contextNotes={contextNotes} />
      </section>
      <References {...props} defaultHardware={resolved.selection.hardware} />
    </div>
  );
}

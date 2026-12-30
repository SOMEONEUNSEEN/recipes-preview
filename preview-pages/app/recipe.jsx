"use client";

import { selectionFile } from "../exports.mjs";

function download(recipe, revision, format, text) {
  const type = format === "json" ? "application/json" : "text/markdown";
  const href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = document.createElement("a");
  link.download = `${recipe.hf_repo}-${revision}.${format}`;
  link.href = href;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export default function RecipeFile({ recipe, taxonomy, strategies, revision, initialQuery, modelUrl }) {
  const query = new URLSearchParams(initialQuery);
  const format = query.get("format");
  query.delete("format");
  let text;
  try {
    text = selectionFile({ recipe, taxonomy, strategies, revision, initialQuery, modelUrl });
  } catch (error) {
    return (
      <div role="alert" className="space-y-3">
        <h1 className="text-xl font-semibold">Selection unavailable in {revision}</h1>
        <p>{error.message}</p>
        <a className="text-vllm-blue hover:underline" href={modelUrl}>Reset to {revision} defaults</a>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <button type="button" className="rounded-lg border border-border px-3 py-1.5 font-medium hover:bg-muted"
          onClick={() => download(recipe, revision, format, text)}>
          Download {format === "json" ? "JSON" : "Markdown"}
        </button>
        <a className="text-vllm-blue hover:underline" href={modelUrl + (query.size ? `?${query}` : "")}>
          Open interactive recipe
        </a>
      </div>
      <pre className="max-h-[75vh] overflow-auto rounded-xl border border-border bg-muted p-4 text-sm">{text}</pre>
    </div>
  );
}

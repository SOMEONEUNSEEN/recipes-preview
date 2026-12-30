"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy, History, Layers } from "lucide-react";
import { useSelection } from "@/lib/selection-store";
import { versionLink } from "@/lib/version-selection";
import { base, channels, currentRoute, resolveId, revisionHistory, revisions, versions } from "./routes.mjs";

const item = "flex w-full items-center gap-2 rounded-md px-2 py-2 hover:bg-muted hover:text-foreground";

function Source({ name, source }) {
  if (!source) return null;
  const { repo, ref, sha } = source;
  return (
    <div className="flex items-baseline gap-2">
      <span className="shrink-0">{name}</span>
      <span className="ml-auto truncate" title={ref}>{ref !== sha && ref}</span>
      <a className="font-mono hover:underline" href={`https://github.com/${repo}/commit/${sha}`} title={`${repo}@${sha}`}>
        {sha.slice(0, 8)}
      </a>
    </div>
  );
}

export function VersionPicker() {
  const root = useRef(null);
  const button = useRef(null);
  const [route, setRoute] = useState(null);
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const selection = useSelection(route?.model);
  const label = route?.id || "latest";
  const info = revisions[route?.revision];

  // All static routes share one HTML shell. Read the actual URL after hydration.
  useEffect(() => { setRoute(currentRoute()); }, []);
  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function href(target) {
    const url = new URL(window.location.href);
    url.pathname = route.model ? "/" + route.model + "/" : "/";
    const query = selection && new URLSearchParams(selection.query);
    // Older renderers predate Auto. Don't turn an implicit default into an
    // unsupported request, but retain explicit frontend choices for validation.
    if (!revisions[resolveId(target)].supportsAuto && !url.searchParams.has("frontend") && query?.get("frontend") === "auto") {
      query.delete("frontend");
    }
    return versionLink(url.origin + base, target, url.href, query);
  }

  async function copy(id) {
    const url = href(id);
    try {
      await navigator.clipboard.writeText(url);
      setFeedback(`Copied link to ${id}`);
    } catch {
      setFeedback(url);
    }
  }

  return (
    <div ref={root} className="relative shrink-0 text-sm">
      <button ref={button} type="button" aria-label={`Recipe version ${label}`} aria-expanded={open}
        onClick={() => { setFeedback(""); setOpen(!open); }}
        className="flex items-center gap-1 py-2 text-muted-foreground hover:text-foreground transition-colors">
        <Layers size={16} className="md:hidden" />
        <span className="hidden md:inline">{label}</span>
        <ChevronDown size={14} className="hidden md:block" />
      </button>
      {open && info && (
        <nav aria-label="Recipe versions"
          className="fixed inset-x-4 top-[4.25rem] md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-72 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-lg border border-border bg-card p-2 shadow-lg z-50">
          {versions.map(version => (
            <a key={version} className={item} href={href(version)} aria-current={version === label ? "page" : undefined}>
              {version}
              {label === version && <Check size={14} className="ml-auto text-vllm-blue" />}
            </a>
          ))}
          <details className="group mt-1 border-t border-border pt-1">
            <summary className={`${item} cursor-pointer list-none`}>
              <History size={14} /> Revision history
              <ChevronDown size={14} className="ml-auto group-open:rotate-180" />
            </summary>
            {revisionHistory.map(id => (
              <a key={id} href={href(id)} aria-current={id === route.revision ? "page" : undefined}
                className={`${item} pl-7 text-xs aria-[current=page]:text-vllm-blue`}>
                {id}
                {channels[revisions[id].version] === id && <span className="ml-auto text-muted-foreground">current</span>}
              </a>
            ))}
          </details>
          <div className="my-1 space-y-1 border-y border-border px-2 py-3 text-xs text-muted-foreground">
            <a className="font-medium text-foreground hover:underline" href={info.manifest}>Sources · {route.revision}</a>
            <Source name="vLLM" source={info.core} />
            <Source name="vLLM-Ascend" source={info.ascend} />
          </div>
          {versions.includes(info.version) && (
            <button className={item} type="button" onClick={() => copy(info.version)}>
              <Copy size={14} /> Copy version link
              {label !== info.version && <span className="ml-auto text-xs text-muted-foreground">{info.version}</span>}
            </button>
          )}
          {route.revision !== "latest" && (
            <button className={item} type="button" onClick={() => copy(route.revision)}>
              <Copy size={14} /> Copy permanent link
            </button>
          )}
          <p role="status" className="break-all px-2 text-xs text-muted-foreground">{feedback}</p>
        </nav>
      )}
    </div>
  );
}

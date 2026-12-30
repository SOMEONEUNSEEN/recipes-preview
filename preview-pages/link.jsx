"use client";

import { useSyncExternalStore } from "react";
import { base, projectHref } from "./routes.mjs";

// Full navigations load the client pinned to the destination's revision.
// Only the initial hydration of the shared layout needs a server snapshot.
const subscribe = () => () => {};

export default function Link({ href, ...props }) {
  const target = useSyncExternalStore(subscribe, () => projectHref(href), () => projectHref(href, base + "/"));
  return <a {...props} href={target} />;
}

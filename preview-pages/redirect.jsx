import { useEffect } from "react";
import { projectHref } from "./routes.mjs";

function Redirect({ href }) {
  useEffect(() => {
    window.location.replace(projectHref(href) + window.location.hash);
  }, [href]);
  return null;
}

export const redirect = href => <Redirect href={href} />;

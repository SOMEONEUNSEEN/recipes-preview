import Markdown, { defaultUrlTransform } from "react-markdown";
import { projectHref } from "./routes.mjs";

function transform(url, key) {
  const safe = defaultUrlTransform(url);
  return key === "href" ? projectHref(safe) : safe;
}
export default function Guide(props) {
  return <Markdown urlTransform={transform} {...props} />;
}

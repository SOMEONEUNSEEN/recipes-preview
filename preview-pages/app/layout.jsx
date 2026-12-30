import OfficialLayout, { metadata as original } from "@/app/layout";
import "./preview.css";

export const metadata = { ...original, robots: { index: false, follow: false } };
export default OfficialLayout;

import "./preview.css";
import { THEME_SCRIPT } from "@/lib/theme";

export const metadata = {
  title: "vLLM Recipes · Version preview",
  description: "Compare Ascend recipe versions with a shared vLLM main source.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }) {
  return <html lang="en" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
    <body className="min-h-screen bg-background text-foreground antialiased">{children}</body>
  </html>;
}

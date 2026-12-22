import { fileURLToPath } from "node:url";

export default {
  basePath: "/recipes-preview",
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  experimental: { cpus: 2 },
  webpack(config) {
    config.module.rules.push({
      enforce: "pre",
      test: /(?:PlatformLogos\.jsx|version-selection\.js)$/,
      loader: fileURLToPath(new URL("./pages-loader.cjs", import.meta.url)),
    });
    return config;
  },
};

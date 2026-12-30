import fs from "node:fs";
import { fileURLToPath } from "node:url";

const local = name => fileURLToPath(new URL(name, import.meta.url));

export default {
  basePath: "/recipes-preview",
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  experimental: { cpus: 2 },
  webpack(config) {
    config.resolve.alias["@pages"] = local(".");
    if (!fs.existsSync(local("../src/lib/recipe-coverage.js"))) {
      config.resolve.alias["@/lib/recipe-coverage$"] = local("./legacy-coverage.mjs");
    }
    config.module.rules.push({
      enforce: "pre",
      test: /\.jsx?$/,
      include: local("../src"),
      loader: local("./pages-loader.cjs"),
    });
    return config;
  },
};

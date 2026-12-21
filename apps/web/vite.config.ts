import { redact } from "@tanstack/redact/vinext";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import vinext from "vinext";

export default defineConfig(({ mode }) => ({
  // Keep React DOM and the web app on one React instance in the hoisted Expo workspace.
  environments: {
    ssr: { resolve: { dedupe: ["react", "react-dom"], noExternal: ["react", "react-dom"] } },
  },
  plugins: [
    vinext(),
    redact(),
    {
      name: "teag:ssr-react",
      enforce: "post",
      configEnvironment(name, config) {
        const resolve = config.resolve;
        if (name === "ssr" && Array.isArray(resolve?.external)) {
          resolve.external = resolve.external.filter(id => !/^react(-dom)?(\/|$)/.test(id));
        }
      },
    },
    mode === "vercel" && nitro({
      preset: "vercel",
      // Vinext relies on native Response semantics for redirects and API statuses.
      features: { fastResponse: false },
      noExternals: [/^@aws-sdk\//, /^@smithy\//],
    }),
  ],
}));

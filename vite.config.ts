// Portable build configuration (no hosting-vendor wrapper).
//
// Server output target is chosen with the NITRO_PRESET environment variable at build time
// (default "node-server": `node .output/server/index.mjs`). Other presets, e.g. "vercel",
// "netlify", "cloudflare-module" or "bun", work without code changes.
import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";

/** Server-only variables the dev server reads from .env (never bundled: they lack the VITE_ prefix). */
const SERVER_ENV = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "WORKOSYSTEM_URL",
];

export default defineConfig(({ command, mode }) => {
  // In dev, server functions run inside this process, so load their variables from .env.
  // Production hosts inject them (or run: node --env-file=.env .output/server/index.mjs).
  if (command === "serve") {
    const fileEnv = loadEnv(mode, process.cwd(), "");
    for (const k of SERVER_ENV) if (!process.env[k] && fileEnv[k]) process.env[k] = fileEnv[k];
  }
  return {
    plugins: [
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        // Server-only modules (service-role access) can never be bundled into the browser.
        importProtection: {
          behavior: "error",
          client: { files: ["**/server/**"], specifiers: ["server-only"] },
        },
        server: { entry: "server" },
      }),
      ...(command === "build"
        ? [nitro({
            // Explicit NITRO_PRESET wins; on Vercel (VERCEL=1) build its output format; else Node.
            preset: process.env["NITRO_PRESET"] ?? (process.env["VERCEL"] ? "vercel" : "node-server"),
          })]
        : []),
      viteReact(),
    ],
    resolve: { dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-query"] },
    server: { port: Number(process.env["PORT"] ?? 5174) },
  };
});

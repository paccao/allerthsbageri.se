import adapter from "@sveltejs/adapter-vercel";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { keystatic } from "keystatic-sveltekit";
import { sveltekit } from "@sveltejs/kit/vite";
import { enhancedImages } from "@sveltejs/enhanced-img";

export default defineConfig({
  plugins: [
    tailwindcss(),
    keystatic(),
    enhancedImages(),
    sveltekit({
      preprocess: vitePreprocess(),
      compilerOptions: { experimental: { async: true } },
      experimental: { remoteFunctions: true },
      adapter: adapter(),
      // TODO: Migrate this to frontend/package.json
      // Use Node subpath imports instead of the custom $ import path prefix
      alias: {
        $components: "./src/lib/components",
        "$components/*": "./src/lib/components/*",
        $assets: "./src/lib/assets",
        "$assets/*": "./src/lib/assets/*",
        $layouts: "./src/lib/layouts",
        "$layouts/*": "./src/lib/layouts/*",
      },
    }),
  ],

  // Ensure the SvelteKit app is running on 127.0.0.1 to be consistent with Keystatic
  // For production, we want the host to be determined by the runtime instead
  server: process.env.NODE_ENV === "development" ? { host: "127.0.0.1" } : undefined,
});

import { svelteDevtools } from '@sveltejs/vite-devtools-svelte'
import adapter from '@sveltejs/adapter-vercel'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { sveltekit } from '@sveltejs/kit/vite'
import { enhancedImages } from '@sveltejs/enhanced-img'

export default defineConfig({
  plugins: [
    svelteDevtools(),
    tailwindcss(),
    enhancedImages(),
    sveltekit({
      preprocess: vitePreprocess(),
      compilerOptions: { experimental: { async: true } },
      experimental: { remoteFunctions: true },
      adapter: adapter(),
    }),
  ],
  devtools: {
    apply: 'serve',
    // TODO: Verify the auth is required.
    // Try to revoke auth and then refresh the browser. This should require auth before we can use the dev tools.
    clientAuth: false,
    dockPreferences: {
      defaultMode: 'edge',
      defaultPosition: 'bottom',
    },
    mcp: false,
    builtinDevTools: {
      terminals: false,
    },
  },
})

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { cloudflare } from '@cloudflare/vite-plugin';

const isGitHubPages = process.env.DEPLOY_TARGET === 'gh-pages';

export default defineConfig({
  base: isGitHubPages ? '/anara-app/' : '/',
  plugins: [
    react(),
    tailwindcss(),
    ...(!isGitHubPages ? [cloudflare()] : []),
  ],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});

import { dataRoot, publicRoot } from './scripts/data-paths.mjs';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { buildRoot } from './scripts/workspace-paths.mjs';
import { sites } from '@openai/sites-vite-plugin';
import tailwindcss from '@tailwindcss/postcss';
import vinext from 'vinext';
import { defineConfig } from 'vite';
import hostingConfig from './.openai/hosting.json';

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  '00000000-0000-4000-8000-000000000000';

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === 'seatbelt';

const localBindingConfig = {
  main: 'vinext/server/fetch-handler',
  compatibility_flags: ['nodejs_compat'],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: 'site-creator-d1',
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: 'site-creator-r2',
        },
      ]
    : [],
};

export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= 'false';
  process.env.WRANGLER_LOG_PATH ??= '.wrangler/logs';
  process.env.MINIFLARE_REGISTRY_PATH ??= '.wrangler/registry';

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import('@cloudflare/vite-plugin');

  return {
    publicDir: process.env.WEIKA_BUILD_MODE === '1' ? false : publicRoot,
    css: { postcss: { plugins: [tailwindcss()] } },
    server: {
      fs: { allow: [process.cwd(), dataRoot] },
      host: '0.0.0.0',
      port: Number(process.env.WEIKA_WEB_PORT || 3100),
      strictPort: true,
      ...(isCodexSeatbeltSandbox ? { watch: { useFsEvents: false, usePolling: true } } : {}),
    },
    plugins: [
      {
        name: 'customer-content', enforce: 'pre',
        async load(id) {
          const normalized = id.split('?')[0].replaceAll('\\', '/');
          const names = ['site-data', 'case-summaries', 'home-case-summaries', 'case-image-metadata'];
          for (const name of names) {
            if (normalized === path.join(process.cwd(), 'content', name + '.ts').replaceAll('\\', '/')) {
              const file = path.join(name === 'home-case-summaries' || name === 'case-image-metadata' ? process.cwd() : dataRoot, 'content', name + '.ts');
              this.addWatchFile(file);
              if (name === 'case-summaries') {
                try { return await readFile(file, 'utf8'); }
                catch (error) { if (error.code !== 'ENOENT') throw error; return readFile(path.join(process.cwd(), 'content', name + '.ts'), 'utf8'); }
              }
              return await readFile(file, 'utf8');
            }
          }
        },
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const match = /^\/assets\/content\/([\w./-]+\.(?:gallery|gallery-1280)\.webp)$/.exec((req.url || '').split('?')[0]);
            if (!match || match[1].split('/').includes('..')) return next();
            try {
              const file = path.join(buildRoot, 'generated-assets', match[1]);
              const bytes = await readFile(file);
              res.setHeader('Content-Type', 'image/webp');
              res.end(bytes);
            } catch { next(); }
          });
        },
      },      vinext(),
      {
        name: 'production-browser-origin',
        apply: 'build',
        renderChunk(code: string) {
          // Replace Vinext's dummy URL-parser origin before Vite computes hashes.
          if (!code.includes('http://localhost')) return null;
          return { code: code.replace(/(["'`])http:\/\/localhost\1/g, 'globalThis.location.origin'), map: null };
        },
      },
      sites(),
      cloudflare({
        viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] },
        config: localBindingConfig,
      }),
    ],
  };
});

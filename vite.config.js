import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { handlrBuild } from '@phillipsharring/handlr-build/vite';
import path from 'node:path';
import siteConfig from './site.config.js';

// Dev only: also serve unpublished posts from content/drafts, so a draft reads in
// the real layout at its own URL (content/drafts/foo.html -> /foo). The build
// never sees that folder, so a draft can't ship by accident.
const pagesDirs = (command) =>
    command === 'serve'
        ? [path.resolve('content/pages'), path.resolve('content/drafts')]
        : [path.resolve('content/pages')];

export default defineConfig(({ command }) => ({
    root: 'src',
    publicDir: '../public',
    server: {
        host: true,
        allowedHosts: ['phillipharrington.test'],
        // In the Docker dev container, file-change events from the Mac don't
        // always arrive, so edits silently don't show up. Poll there instead
        // (docker-compose.yml sets WATCH_POLL); plain npm run dev keeps events.
        watch: process.env.WATCH_POLL ? { usePolling: true, interval: 300 } : undefined,
        // Comments live in AWS, not in this repo: read them from the live site
        // so pages here don't 404 on /api/comments/*. Posting from here goes
        // to the real moderation inbox.
        proxy: { '/api': { target: 'https://phillipharrington.com', changeOrigin: true } },
    },
    plugins: [tailwindcss(), handlrBuild({ siteConfig, pagesDirs: pagesDirs(command) })],
    build: {
        outDir: '../dist',
        assetsDir: 'assets',
        manifest: true,
        emptyOutDir: true,
        rollupOptions: {
            input: { app: './src/app.js' },
        },
    },
}));

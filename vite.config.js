import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { handlrBuild } from '@phillipsharring/handlr-build/vite';
import fs from 'node:fs';
import path from 'node:path';
import siteConfig from './site.config.js';

// Dev only: also serve unpublished posts from content/drafts, so a draft reads in
// the real layout at its own URL (content/drafts/foo.html -> /foo). The build
// never sees that folder, so a draft can't ship by accident.
const pagesDirs = (command) =>
    command === 'serve'
        ? [path.resolve('content/pages'), path.resolve('content/drafts')]
        : [path.resolve('content/pages')];

// Dev only: /drafts lists every draft, newest edit first, linked to its URL.
const draftsIndex = () => ({
    name: 'drafts-index',
    apply: 'serve',
    configureServer(server) {
        server.middlewares.use((req, res, next) => {
            if (!/^\/drafts\/?$/.test(req.url.split('?')[0])) return next();
            const dir = path.resolve('content/drafts');
            const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
            const rows = fs
                .readdirSync(dir)
                .filter((f) => f.endsWith('.html'))
                .map((f) => {
                    const file = path.join(dir, f);
                    const m = fs.readFileSync(file, 'utf8').match(/<layout[^>]*title="([^"]*)"/);
                    return { slug: f.slice(0, -5), title: m ? m[1] : f, mtime: fs.statSync(file).mtime };
                })
                .sort((a, b) => b.mtime - a.mtime)
                .map(
                    (d) =>
                        `<li><a href="/${d.slug}">${esc(d.title)}</a> <small>/${d.slug}, edited ${d.mtime.toISOString().slice(0, 10)}</small></li>`,
                )
                .join('\n');
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(
                `<!doctype html><meta charset="utf-8"><title>Drafts</title><style>body{font:18px/1.6 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem}small{color:#6b7280}</style><h1>Drafts</h1><ul>${rows}</ul>`,
            );
        });
    },
});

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
    plugins: [draftsIndex(), tailwindcss(), handlrBuild({ siteConfig, pagesDirs: pagesDirs(command) })],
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

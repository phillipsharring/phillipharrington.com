import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { handlrBuild } from '@phillipsharring/handlr-build/vite';
import { renderPage } from '@phillipsharring/handlr-build';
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

// Dev only: /drafts is a table of every draft, alphabetical by title, linked to its URL,
// rendered in the site layout. The page source is written to .vite/ (gitignored)
// so the normal renderer can expand the layout and components.
const draftsIndex = () => ({
    name: 'drafts-index',
    apply: 'serve',
    configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
            if (!/^\/drafts\/?$/.test(req.url.split('?')[0])) return next();
            try {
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
                    .sort((a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }))
                    .map(
                        (d) =>
                            `<tr class="border-th-border-subtle border-b">` +
                            `<td class="py-3 pr-4 align-top"><lnk to="/${d.slug}">${esc(d.title)}</lnk></td>` +
                            `<td class="text-th-muted py-3 pr-4 align-top whitespace-nowrap">/${d.slug}</td>` +
                            `<td class="py-3 pr-4 align-top whitespace-nowrap">${d.mtime.toISOString().slice(0, 10)}</td>` +
                            `</tr>`,
                    )
                    .join('\n');
                // Classes are copied from tables already in content/, so Tailwind
                // generates them even though it never scans this file.
                const th = (label) =>
                    `<th scope="col" class="font-display text-th-accent border-th-border-strong border-b pt-1 pr-4 pb-3 text-xs font-semibold tracking-widest uppercase">${label}</th>`;
                const table =
                    `<div class="overflow-x-auto">` +
                    `<table class="w-full border-collapse text-left text-base tabular-nums max-sm:text-sm">` +
                    `<thead><tr>${th('Draft')}${th('URL')}${th('Edited')}</tr></thead>` +
                    `<tbody>\n${rows}\n</tbody></table></div>`;
                const pagePath = path.resolve('.vite/drafts-index.html');
                fs.mkdirSync(path.dirname(pagePath), { recursive: true });
                fs.writeFileSync(pagePath, `<layout name="default" title="Drafts" />\n${table}\n`);
                const html = await renderPage({
                    layoutsDir: path.resolve('content/layouts'),
                    pagePath,
                    componentsDir: [path.resolve('content/components')],
                    siteConfig,
                    jsSrc: '/app.js',
                    cssHref: siteConfig.devCss,
                    root: process.cwd(),
                });
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.end(await server.transformIndexHtml(req.url, html));
            } catch (err) {
                next(err);
            }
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

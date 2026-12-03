// Writes dist/sitemap.xml after the page build: every built page (each
// dist/**/index.html, so only what ships), with lastmod from the last git
// commit that touched the page's source in content/pages.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://phillipharrington.com';
const root = process.cwd();
const dist = path.join(root, 'dist');

function pages(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) return pages(p);
        return e.name === 'index.html' ? [path.relative(dist, dir)] : [];
    });
}

function lastmod(route) {
    const src = route === '' ? ['index.html'] : [`${route}.html`, `${route}/index.html`];
    const file = src.map((s) => path.join('content/pages', s)).find((s) => fs.existsSync(s));
    if (!file) return null;
    const date = execFileSync('git', ['log', '-1', '--format=%cs', '--', file], { encoding: 'utf8' }).trim();
    return date || null;
}

const urls = pages(dist)
    .map((r) => r.split(path.sep).join('/'))
    .sort()
    .map((route) => {
        const mod = lastmod(route);
        return [
            '  <url>',
            `    <loc>${SITE}/${route}</loc>`,
            ...(mod ? [`    <lastmod>${mod}</lastmod>`] : []),
            '  </url>',
        ].join('\n');
    });

fs.writeFileSync(
    path.join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
);
console.log(`sitemap: ${urls.length} pages`);

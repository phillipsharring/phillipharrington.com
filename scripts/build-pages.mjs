// The production page build: handlr-build-pages, but from .release/pages
// (made by scripts/php-stage.py: everything in content/pages, minus the PHP
// lessons that aren't out yet). The dev server still reads content/pages and
// content/drafts directly (vite.config.js).
import path from 'node:path';
import { buildPages } from '@phillipsharring/handlr-build';
import siteConfig from '../site.config.js';

const root = process.cwd();
await buildPages({
    root,
    siteConfig,
    flatRoutes: siteConfig.flatRoutes,
    minify: siteConfig.minify,
    pagesDirs: [path.join(root, '.release', 'pages')],
});

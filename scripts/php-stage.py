#!/usr/bin/env python3
"""Stage the pages for a production build: only the reviewed PHP lessons ship.

The whole course lives on main in content/pages/php, and the dev server shows
all of it. The build reads .release/pages instead, which this script makes
from content/pages:

- every page is copied, except PHP lessons not listed in
  scripts/php-published.txt (/php and /php/vocabulary always go);
- links to unreleased lessons become plain text, and a lesson's "Next:" link
  to one says it's coming;
- the vocabulary keeps only the words the live pages use, and points at
  unreleased lessons as "(coming soon)".

Releasing a lesson is adding its slug to scripts/php-published.txt.

    python3 scripts/php-stage.py              # before the build (npm run build)
    python3 scripts/php-stage.py --prune-dist # after it: drops unreleased screenshots
"""
import pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'content/pages'
OUT = ROOT / '.release/pages'

published = [l.strip() for l in (ROOT / 'scripts/php-published.txt').read_text().splitlines()
             if l.strip() and not l.startswith('#')]
live = set(published) | {'', 'index', 'vocabulary'}


def is_live(url):
    path = url.split('#')[0].split('?')[0].rstrip('/')
    if path != '/php' and not path.startswith('/php/'):
        return True
    return path.removeprefix('/php').lstrip('/') in live


if '--prune-dist' in sys.argv:
    # Screenshots live in public/img/php/<slug>; vite copies them all to dist.
    imgs = ROOT / 'dist/img/php'
    def keep(rel):
        return any(rel == p or rel.startswith(p + '/') or p.startswith(rel + '/') for p in published)
    if imgs.is_dir():
        for d in sorted((x for x in imgs.rglob('*') if x.is_dir()), key=lambda x: len(x.parts)):
            if d.exists() and not keep(d.relative_to(imgs).as_posix()):
                shutil.rmtree(d)
    sys.exit(0)

LINK = re.compile(r'<(xref|lnk)(\s+)to="([^"]+)"([^>]*)>(.*?)</\1\s*>', re.S)


def unlink(html, coming=''):
    return LINK.sub(lambda m: m.group(0) if is_live(m.group(3)) else m.group(5) + coming, html)


def fix_nav(html):
    # A lesson's Next link to an unreleased lesson: say it's coming.
    def fix(m):
        if is_live(m.group(1)):
            return m.group(0)
        return f'<span class="text-th-muted">Next: {m.group(2).strip()} (coming soon)</span>'
    return re.sub(r'<lnk\s+to="([^"]+)"\s*>\s*Next:\s*(.*?)\s*&rarr;\s*</lnk\s*>', fix, html, flags=re.S)


# 1. Copy the pages, leaving out unreleased lessons
if OUT.exists():
    shutil.rmtree(OUT)
course = SRC / 'php'
for p in SRC.rglob('*.html'):
    rel = p.relative_to(SRC)
    if p.is_relative_to(course):
        slug = p.relative_to(course).with_suffix('').as_posix()
        if slug not in live:
            continue
    d = OUT / rel
    d.parent.mkdir(parents=True, exist_ok=True)
    d.write_text(p.read_text())

# 2. Every page: links to unreleased lessons become text
for p in OUT.rglob('*.html'):
    if p == OUT / 'php/vocabulary.html':
        continue
    p.write_text(unlink(fix_nav(p.read_text())))

# 3. Vocabulary: only the words the live pages use
used = set()
for p in OUT.rglob('*.html'):
    used |= set(re.findall(r'<term\s+def="([^"]+)"', p.read_text()))
voc = OUT / 'php/vocabulary.html'
v = voc.read_text()
entry = re.compile(r'\s*<heading h3 id="([^"]+)">.*?</heading>\s*<p>.*?</p>', re.S)
v = entry.sub(lambda m: m.group(0) if m.group(1) in used else '', v)
v = re.sub(r'\s*<heading h2 id="[a-z]">[A-Z]</heading>(?=\s*(<heading h2|<hr))', '', v)
voc.write_text(unlink(v, ' (coming soon)'))

# 4. Anything still pointing somewhere unreleased stops the build
bad = [f'{p.relative_to(OUT)}: {m.group(3)}' for p in OUT.rglob('*.html')
       for m in LINK.finditer(p.read_text()) if not is_live(m.group(3))]
print(f'php-stage: {len(published)} lessons live, {len(used)} vocabulary words')
if bad:
    print('links to unreleased lessons left:', *bad, sep='\n  ')
    sys.exit(1)

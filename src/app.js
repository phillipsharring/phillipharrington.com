import './styles/style.css';
import { initComments } from './comments.js';

// Hamburger menu — toggles main nav open/closed on small screens.
window.onReady = function (fn) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', fn);
    } else {
        fn();
    }
};

window.onReady(() => {
    initComments();

    // Home's "Built in the Open": link the commit this page was deployed from.
    // handlr-build stamps the short sha into the page as an HTML comment.
    const commitLink = document.querySelector('[data-deployed-commit]');
    if (commitLink) {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_COMMENT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const sha = node.nodeValue.trim();
            if (/^[0-9a-f]{7,40}$/.test(sha)) {
                commitLink.href = commitLink.href.replace(/commits\/main$/, `commit/${sha}`);
                const code = document.createElement('code');
                code.textContent = sha;
                commitLink.replaceChildren(code);
                break;
            }
        }
    }

    // Mark the current page in the header and footer navs. A page that isn't
    // in the nav itself marks its section instead (aria-current="true": part of
    // it, not it): a post says so on its <article data-section="/blog">, and a
    // page under a nav link's path (/x/y under /x) marks that link.
    const clean = (p) => p.replace(/\/+$/, '') || '/';
    const here = clean(location.pathname);
    const navLinks = [...document.querySelectorAll('#main-nav a, nav[aria-label="More pages"] a')];
    const pathOf = (a) => clean(new URL(a.href).pathname);
    const exact = navLinks.filter((a) => pathOf(a) === here);
    exact.forEach((a) => a.setAttribute('aria-current', 'page'));
    if (!exact.length) {
        const section =
            document.querySelector('article[data-section]')?.dataset.section ||
            navLinks.map(pathOf).find((p) => p !== '/' && here.startsWith(p + '/'));
        if (section) {
            navLinks.filter((a) => pathOf(a) === clean(section)).forEach((a) => a.setAttribute('aria-current', 'true'));
        }
    }

    // Hamburger menu toggle
    const hamburger = document.getElementById('hamburger-menu');
    if (hamburger) {
        const body = document.getElementById('body');
        const header = hamburger.closest('header');
        const mainNav = document.getElementById('main-nav');
        const navLinks = mainNav.querySelectorAll('a');
        const bar1 = document.getElementById('bar-1');
        const bar2 = document.getElementById('bar-2');
        const bar3 = document.getElementById('bar-3');

        const bars = [
            { element: body, classLists: ['overflow-auto', 'overflow-hidden'] },
            { element: header, classLists: ['backdrop-blur-lg'] },
            { element: mainNav, classLists: ['hidden', 'flex flex-col pt-16'] },
            { element: bar1, classLists: ['-translate-y-0.5', 'rotate-45 translate-y-1'] },
            { element: bar2, classLists: ['opacity-100', 'opacity-0'] },
            { element: bar3, classLists: ['translate-y-0.5', '-rotate-45 -translate-y-1'] },
        ];

        let isOpen = false;

        const toggleOpen = () => {
            bars.forEach(({ element, classLists }) => {
                classLists.forEach((classList) => {
                    classList.split(' ').forEach((className) => {
                        element.classList.toggle(className);
                    });
                });
            });

            isOpen = !isOpen;
            hamburger.setAttribute('aria-expanded', String(isOpen));
            hamburger.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');

            navLinks.forEach((navLink) => {
                navLink.addEventListener(
                    'click',
                    () => {
                        setTimeout(() => {
                            toggleOpen();
                        }, 500);
                    },
                    { once: true },
                );
            });
        };

        hamburger.addEventListener('click', toggleOpen);
    }

    // Theme toggle — cycles light → dark → system
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        const THEMES = ['light', 'dark', 'system'];

        // Storage can be blocked (privacy settings, "block all cookies"), and then
        // reading it throws. Keep the choice in memory too, so the toggle still
        // works for this visit.
        let memoryPref = 'system';

        function getStoredPref() {
            try {
                return localStorage.getItem('theme') || 'system';
            } catch {
                return memoryPref;
            }
        }

        function storePref(pref) {
            memoryPref = pref;
            try {
                localStorage.setItem('theme', pref);
            } catch {}
        }

        function updateIcons(pref) {
            document.getElementById('theme-icon-light')?.classList.toggle('hidden', pref !== 'light');
            document.getElementById('theme-icon-dark')?.classList.toggle('hidden', pref !== 'dark');
            document.getElementById('theme-icon-system')?.classList.toggle('hidden', pref !== 'system');
        }

        function applyTheme(pref) {
            const isDark =
                pref === 'system' ? window.matchMedia('(prefers-color-scheme:dark)').matches : pref === 'dark';
            document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
            updateIcons(pref);
        }

        // Initialize icons for stored preference
        updateIcons(getStoredPref());

        // Cycle on click
        themeToggle.addEventListener('click', () => {
            const current = getStoredPref();
            const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
            storePref(next);
            applyTheme(next);
        });

        // React to system preference changes when in "system" mode. Keep the
        // query in a variable that lives as long as the page: Safari can throw
        // away a query nothing refers to, and its listener with it.
        window.themeQuery = window.matchMedia('(prefers-color-scheme:dark)');
        window.themeQuery.addEventListener('change', () => {
            if (getStoredPref() === 'system') {
                applyTheme('system');
            }
        });
    }

    // Scroll reveal animations
    const reveals = document.querySelectorAll('.reveal');
    if (reveals.length) {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('revealed');
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.1, rootMargin: '0px 0px -40px 0px' },
        );
        reveals.forEach((el) => observer.observe(el));
    }

    // Back to top: shown once you've scrolled past the first screen, or halfway
    // down a page shorter than that, measured fresh on every scroll so each
    // page gets its own point. The page scrolls in body (see the layout), so
    // both body and window are read and scrolled. On wider screens it lifts to
    // stay above the footer (--footer-lift, used by the component's sm: class).
    const toTop = document.querySelector('[data-back-to-top]');
    if (toTop) {
        const scroller = document.body;
        const doc = document.documentElement;
        const footer = document.querySelector('nav[aria-label="More pages"]') || document.querySelector('footer');
        let queued = false;
        const update = () => {
            queued = false;
            const top = Math.max(scroller.scrollTop, doc.scrollTop);
            const max = Math.max(scroller.scrollHeight - scroller.clientHeight, doc.scrollHeight - doc.clientHeight);
            const shown = max > 0 && top > Math.min(window.innerHeight, max / 2);
            toTop.toggleAttribute('data-shown', shown);
            toTop.tabIndex = shown ? 0 : -1;
            toTop.setAttribute('aria-hidden', shown ? 'false' : 'true');
            const lift = footer ? Math.max(0, window.innerHeight - footer.getBoundingClientRect().top) : 0;
            toTop.style.setProperty('--footer-lift', `${lift}px`);
        };
        const queue = () => {
            if (!queued) {
                queued = true;
                requestAnimationFrame(update);
            }
        };
        scroller.addEventListener('scroll', queue, { passive: true });
        window.addEventListener('scroll', queue, { passive: true });
        window.addEventListener('resize', queue);
        update();
        toTop.addEventListener('click', () => {
            const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
            const opts = { top: 0, behavior: smooth ? 'smooth' : 'auto' };
            scroller.scrollTo(opts);
            window.scrollTo(opts);
        });
    }

    // The weather picture (Now page): the caption and alt text come from the
    // Lambda's notes, so they match the picture. If the read fails, the
    // generic caption stays.
    const weather = document.querySelector('[data-weather]');
    if (weather) {
        fetch('/img/weather.json')
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (!d || !d.alt) return;
                const words = d.alt.replace(/^.*right now: /, '').replace(/\.$/, '');
                weather.querySelector('img').alt = d.alt;
                weather.querySelector('[data-weather-caption]').textContent =
                    `: ${words}` + (d.variant === 'christmas' ? '. Merry Christmas' : '');
            })
            .catch(() => {});
    }
});

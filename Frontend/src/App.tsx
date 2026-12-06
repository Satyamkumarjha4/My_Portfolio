import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";

import Home from './ui/features/Home';
import NotFound from './ui/components/NotFound';
import ErrorBoundary from './ui/components/ErrorBoundary';
import { currentAnchor } from './content/routes';
import { jumpTo, startSmoothScroll, syncSmooth } from './ui/utils/smoothScroll';

// The home page is in the main bundle. The case files (projects, companies and their files, and
// every other entry of the line) load on demand, with the full content: the home page ships only
// the line's copy of it (src/content/lineIndex.ts). The build's HTML for those pages preloads
// the chunk (scripts/postbuild.mjs), so landing there directly does not wait for the main bundle.
const CaseFilePage = lazy(() => import('./ui/features/CaseFilePage'));
// The local admin exists only in the dev server. `import.meta.env.DEV` is a build-time false
// in production, so the lazy import below is dead code and its chunk is never emitted.
const Admin = import.meta.env.DEV ? lazy(() => import('./admin/Page/Admin')) : null;

// Where the page was scrolled to, per history entry, so Back and Forward land where you were.
// Kept in sessionStorage so a reload keeps it too.
// The home page's timeline scrolls by itself on a desktop (the one-screen journey): its place is
// kept the same way, so Back lands on the row the visitor left from.
const STORE = 'scroll-positions';
const LINE_STORE = 'scroll-positions-line';
const LINE = '[data-line-scroll]';
const readPositions = (store: string): Record<string, number> => {
    try {
        return JSON.parse(sessionStorage.getItem(store) ?? '{}');
    } catch {
        return {};
    }
};
const positions = readPositions(STORE);
const linePositions = readPositions(LINE_STORE);
const persistPositions = () => {
    try {
        sessionStorage.setItem(STORE, JSON.stringify(positions));
        sessionStorage.setItem(LINE_STORE, JSON.stringify(linePositions));
    } catch {
        /* storage blocked: scroll restoration just works for this visit */
    }
};

export const ScrollToTop: React.FC = () => {
    const { pathname, hash, key, state } = useLocation();
    // A change that asks to stay put (a filter of the line, see components/line/query.ts).
    const keepScroll = (state as { keepScroll?: boolean } | null)?.keepScroll === true;
    const navigationType = useNavigationType();
    // The history entry whose scroll position the scroll listener is recording.
    const current = useRef(key);

    useEffect(() => {
        // We restore positions ourselves (the browser would do it before the page has rendered).
        window.history.scrollRestoration = 'manual';
        // Recorded at once, not on the next frame: a tap during a fling navigates in the same frame,
        // and a late write would land on the new page's entry.
        const onScroll = () => {
            positions[current.current] = window.scrollY;
        };
        // An element's scroll does not bubble: caught on the way down.
        const onLineScroll = (e: Event) => {
            if (e.target instanceof HTMLElement && e.target.matches(LINE)) linePositions[current.current] = e.target.scrollTop;
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        document.addEventListener('scroll', onLineScroll, { capture: true, passive: true });
        window.addEventListener('pagehide', persistPositions);
        return () => {
            window.removeEventListener('scroll', onScroll);
            document.removeEventListener('scroll', onLineScroll, { capture: true });
            window.removeEventListener('pagehide', persistPositions);
        };
    }, []);

    useEffect(() => {
        // Point the recorder at the new entry before the browser reports any scroll caused by the new page.
        current.current = key;
        const saved = positions[key];
        if (keepScroll && navigationType !== 'POP') {
            positions[key] = window.scrollY;
            return;
        }
        // Old anchor names (#line) still find their section (content/routes.ts currentAnchor).
        const target = hash ? document.getElementById(currentAnchor(decodeURIComponent(hash.slice(1)))) : null;
        if (navigationType === 'POP' && saved !== undefined) {
            jumpTo(saved);
            const line = document.querySelector<HTMLElement>(LINE);
            if (line && linePositions[key] !== undefined) line.scrollTop = linePositions[key];
        }
        // The terminus waits behind the page (sticky at the bottom): its place is the very end.
        else if (target && getComputedStyle(target).position === 'sticky') jumpTo(document.documentElement.scrollHeight);
        // A #fragment (e.g. /#toolkit) scrolls to that element (the sticky top bar's height is
        // scroll-padding on <html>); otherwise start at the top.
        else if (target) {
            target.scrollIntoView();
            syncSmooth();
        } else jumpTo(0);
    }, [pathname, hash, key, navigationType, keepScroll]);
    return null;
};

const Fallback: React.FC = () => (
    <div className="min-h-screen flex items-center justify-center text-muted" role="status">
        Loading...
    </div>
);

const App: React.FC = () => {
    const { pathname } = useLocation();
    // Lenis eases the wheel on every page (ui/utils/smoothScroll.ts); one instance, one loop.
    useEffect(() => startSmoothScroll(), []);
    return (
        <>
            <ScrollToTop />
            <ErrorBoundary resetKey={pathname}>
                <Suspense fallback={<Fallback />}>
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/projects/:slug" element={<CaseFilePage />} />
                        <Route path="/work/:company" element={<CaseFilePage />} />
                        <Route path="/work/:company/:file" element={<CaseFilePage />} />
                        <Route path="/file/:slug" element={<CaseFilePage />} />
                        {/* Production redirects live in vercel.json; these keep dev and in-app links working. */}
                        <Route path="/about" element={<Navigate to="/#journey" replace />} />
                        <Route path="/projects" element={<Navigate to="/#journey" replace />} />
                        <Route path="/info" element={<Navigate to="/" replace />} />
                        <Route path="/status" element={<Navigate to="/" replace />} />
                        <Route path="/contact" element={<Navigate to="/#terminus" replace />} />
                        {Admin && <Route path="/admin/*" element={<Admin />} />}
                        <Route path="*" element={<NotFound />} />
                    </Routes>
                </Suspense>
            </ErrorBoundary>
        </>
    );
};

export default App;

import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";

import Home from './ui/features/Home';
import FilePlaceholder from './ui/features/FilePlaceholder';
import NotFound from './ui/components/NotFound';
import ErrorBoundary from './ui/components/ErrorBoundary';

// The home page is in the main bundle. The project pages (the old v2 pages until v3 stage 3
// replaces them) load on demand: they are not needed for the first screen of the home page.
// route-pages.mjs preloads their chunk on the /projects/... pages, so landing there directly
// does not wait for the main bundle before asking for it.
const ProjectPage = lazy(() => import('./ui/features/ProjectPage'));
// The local admin exists only in the dev server. `import.meta.env.DEV` is a build-time false
// in production, so the lazy import below is dead code and its chunk is never emitted.
const Admin = import.meta.env.DEV ? lazy(() => import('./admin/Page/Admin')) : null;

// Where the page was scrolled to, per history entry, so Back and Forward land where you were.
// Kept in sessionStorage so a reload keeps it too.
const STORE = 'scroll-positions';
const readPositions = (): Record<string, number> => {
    try {
        return JSON.parse(sessionStorage.getItem(STORE) ?? '{}');
    } catch {
        return {};
    }
};
const positions = readPositions();
const persistPositions = () => {
    try {
        sessionStorage.setItem(STORE, JSON.stringify(positions));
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
        let frame = 0;
        const onScroll = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                positions[current.current] = window.scrollY;
            });
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('pagehide', persistPositions);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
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
        const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
        if (navigationType === 'POP' && saved !== undefined) window.scrollTo(0, saved);
        // A #fragment (e.g. /#terminus) scrolls to that element (the header's height is
        // scroll-padding on <html>); otherwise start at the top.
        else if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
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
    return (
        <>
            <ScrollToTop />
            <ErrorBoundary resetKey={pathname}>
                <Suspense fallback={<Fallback />}>
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/projects/:slug" element={<ProjectPage />} />
                        {/* The pages of the line's other entries: placeholders until v3 stage 3. */}
                        <Route path="/work/:company" element={<FilePlaceholder />} />
                        <Route path="/work/:company/:file" element={<FilePlaceholder />} />
                        <Route path="/file/:slug" element={<FilePlaceholder />} />
                        {/* Production redirects live in vercel.json; these keep dev and in-app links working. */}
                        <Route path="/about" element={<Navigate to="/#line" replace />} />
                        <Route path="/projects" element={<Navigate to="/#line" replace />} />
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

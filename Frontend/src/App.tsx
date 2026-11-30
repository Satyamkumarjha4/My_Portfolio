import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';

import Home from './ui/features/Home';
import ProjectPage from './ui/features/ProjectPage';
import NotFound from './ui/components/NotFound';
import ErrorBoundary from './ui/components/ErrorBoundary';

// Public pages are small (10-17 kB each), so splitting them only added a
// request waterfall to every landing page (measured: LCP +0.5s). Only the
// heavy, rarely visited admin panel (~96 kB) is split out.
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
    const { pathname, hash, key } = useLocation();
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
        const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
        if (navigationType === 'POP' && saved !== undefined) window.scrollTo(0, saved);
        // A #fragment (e.g. /#contact) scrolls to that element (the header's height is
        // scroll-padding on <html>); otherwise start at the top.
        else if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
    }, [pathname, hash, key, navigationType]);
    return null;
};

const Fallback: React.FC = () => (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center text-gray-400" role="status">
        Loading...
    </div>
);

const App: React.FC = () => {
    const { pathname } = useLocation();
    return (
        // LazyMotion: components use the small `m` element and the animation features are loaded
        // once, here (strict makes a leftover `motion.*` an error instead of a silent size cost).
        // reducedMotion="user": people who ask their OS for less motion get no movement from the
        // framer-motion animations (fades stay).
        <LazyMotion features={domAnimation} strict>
        <MotionConfig reducedMotion="user">
            <ScrollToTop />
            <ErrorBoundary resetKey={pathname}>
                <Suspense fallback={<Fallback />}>
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/projects/:slug" element={<ProjectPage />} />
                        {/* Production redirects live in vercel.json; these keep dev and in-app links working. */}
                        <Route path="/about" element={<Navigate to="/#about" replace />} />
                        <Route path="/projects" element={<Navigate to="/#projects" replace />} />
                        <Route path="/info" element={<Navigate to="/" replace />} />
                        <Route path="/status" element={<Navigate to="/" replace />} />
                        <Route path="/contact" element={<Navigate to="/#contact" replace />} />
                        {Admin && <Route path="/admin/*" element={<Admin />} />}
                        <Route path="*" element={<NotFound />} />
                    </Routes>
                </Suspense>
            </ErrorBoundary>
        </MotionConfig>
        </LazyMotion>
    );
};

export default App;

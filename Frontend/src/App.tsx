import React, { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import Home from './ui/features/Home';
import About from './ui/features/About';
import Projects from './ui/features/Projects';
import Info from './ui/features/Info';
import ErrorBoundary from './ui/components/ErrorBoundary';

// Public pages are small (10-17 kB each), so splitting them only added a
// request waterfall to every landing page (measured: LCP +0.5s). Only the
// heavy, rarely visited admin panel (~96 kB) is split out.
// The local admin exists only in the dev server. `import.meta.env.DEV` is a build-time false
// in production, so the lazy import below is dead code and its chunk is never emitted.
const Admin = import.meta.env.DEV ? lazy(() => import('./admin/Page/Admin')) : null;

const ScrollToTop: React.FC = () => {
    const { pathname, hash } = useLocation();
    useEffect(() => {
        // A #fragment (e.g. /#contact) scrolls to that element; otherwise start at the top.
        const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
        if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
    }, [pathname, hash]);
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
        <>
            <ScrollToTop />
            <ErrorBoundary resetKey={pathname}>
                <Suspense fallback={<Fallback />}>
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/about" element={<About />} />
                        <Route path="/projects" element={<Projects />} />
                        <Route path="/info" element={<Info />} />
                        {/* Production redirects live in vercel.json; these keep dev and in-app links working. */}
                        <Route path="/contact" element={<Navigate to="/#contact" replace />} />
                        <Route path="/status" element={<Navigate to="/info" replace />} />
                        {Admin && <Route path="/admin/*" element={<Admin />} />}
                        <Route path="*" element={<NotFound />} />
                    </Routes>
                </Suspense>
            </ErrorBoundary>
        </>
    );
};

const NotFound: React.FC = () => (
    <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center text-white gap-4">
        <h1 className="text-5xl font-bold">404</h1>
        <p className="text-gray-400">That page doesn't exist.</p>
        <a href="/" className="bg-indigo-500 hover:bg-indigo-600 px-5 py-2 rounded-full">Back home</a>
    </div>
);

export default App;

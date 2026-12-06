import React from 'react';
import { Route, Routes } from "react-router-dom";

import Table from './Table';
import RecordEditor from '../editor/RecordEditor';
import AdminDashboard from './AdminDashboard';
import PublishProvider from '../publish/PublishProvider';
import { ADMIN_SENTINEL } from '../api';
import MotionProvider from '../../ui/components/MotionProvider';

// Local-only: this component is only imported when import.meta.env.DEV is true (see App.tsx).
// No login: the dev-server API only answers requests from this machine.
const Admin: React.FC = () => {
    return (
        <div data-admin={ADMIN_SENTINEL}>
            {/* Never indexed (and never built: it exists only in the dev server). */}
            <meta name="robots" content="noindex, nofollow" />
            <MotionProvider>
                <PublishProvider>
                    <Routes>
                        <Route path="/" element={<AdminDashboard />} />
                        <Route path="/table/*" element={<Table />} />
                        <Route path="/edit/:name" element={<RecordEditor />} />
                    </Routes>
                </PublishProvider>
            </MotionProvider>
        </div>
    );
};

export default Admin;

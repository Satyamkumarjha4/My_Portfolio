import React from 'react';
import { Routes, Route } from 'react-router-dom';
import ProjectsTable from '../components/ProjectsTable';
import TimelineTable from '../components/TimelineTable';
import TechStackTable from '../components/TechStackTable';
import AchievementsTable from '../components/AchievementsTable'

const Table: React.FC = () => {
    return (
        <Routes>
            <Route path="/projects" element={<ProjectsTable />} />
            <Route path="/timeline" element={<TimelineTable />} />
            <Route path="/tech-stack" element={<TechStackTable />} />
            <Route path="/achievements" element={<AchievementsTable />} />
        </Routes>
    );
};

export default Table;

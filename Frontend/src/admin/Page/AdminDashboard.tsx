import React, { useMemo } from 'react';
import { m } from 'framer-motion';
import DashboardHeader from '../components/DashboardHeader';
import FeatureCard from '../components/FeatureCard';
import { Database, Clock, Code, Award } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EDITABLE } from '../editor/schemaForm';

const AdminDashboard: React.FC = () => {
    const features = [
        {
            title: "Projects",
            url: "/admin/table/projects",
            icon: Database,
            description: "Manage and showcase your portfolio projects",
            color: "indigo"
        },
        {
            title: "Timeline",
            url: "/admin/table/timeline",
            icon: Clock,
            description: "Update your professional journey timeline",
            color: "purple"
        },
        {
            title: "Tech Stack",
            url: "/admin/table/tech-stack",
            icon: Code,
            description: "Maintain your technical skills and tools",
            color: "blue"
        },
        {
            title: "Achievements",
            url: "/admin/table/achievements",
            icon: Award,
            description: "Highlight your accomplishments and awards",
            color: "emerald"
        }
    ];

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                delayChildren: 0.3,
                staggerChildren: 0.1
            }
        }
    };

    // Generated once so the background does not re-randomise on every render
    const particles = useMemo(
      () => Array.from({ length: 12 }).map((_, i) => (
                    <div
                        key={i}
                        className="absolute rounded-full bg-indigo-500/5 animate-pulse"
                        style={{
                            width: Math.random() * 60 + 30,
                            height: Math.random() * 60 + 30,
                            left: `${Math.random() * 100}%`,
                            top: `${Math.random() * 100}%`,
                            animationDelay: `${Math.random() * 5}s`,
                            animationDuration: `${Math.random() * 8 + 6}s`,
                        }}
                    />
                )),
      []
    )

    return (
        <div className="min-h-screen bg-gray-900">
            {/* Background Elements */}
            <div className="absolute inset-0 bg-gradient-to-b from-gray-900 via-gray-900 to-indigo-900/10" />
            
            {/* Animated particles */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                {particles}
            </div>

            {/* Main Content */}
            <div className="relative z-10">
                <DashboardHeader />
                
                <m.div
                    className="container mx-auto px-6 py-8"
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                >
                    {/* Dashboard Title */}
                    <m.div
                        className="text-center mb-12"
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                    >
                        <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
                            Portfolio <span className="text-indigo-500">Dashboard</span>
                        </h1>
                        <div className="w-16 h-1 bg-indigo-500 mx-auto mb-4" />
                        <p className="text-gray-300 text-lg max-w-2xl mx-auto">
                            Edit your portfolio content. Every change is previewed, then committed and pushed as its own commit.
                        </p>
                    </m.div>

                    {/* Features Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
                        {features.map((feature, index) => (
                            <FeatureCard
                                key={feature.title}
                                title={feature.title}
                                url={feature.url}
                                icon={feature.icon}
                                description={feature.description}
                                color={feature.color}
                                index={index}
                            />
                        ))}
                    </div>

                    <section aria-labelledby="every-field" className="mx-auto mt-10 max-w-6xl">
                        <h2 id="every-field" className="text-2xl font-bold text-white">Every field of the site</h2>
                        <p className="mt-1 text-gray-300">
                            The forms below edit every field the site shows, checked by the same rules as the build. The tables above are the
                            quick view.
                        </p>
                        <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {EDITABLE.map((e) => (
                                <li key={e.name}>
                                    <Link
                                        to={`/admin/edit/${e.name}`}
                                        className="block h-full rounded-xl border border-gray-700 bg-gray-800/70 p-5 text-gray-100 hover:border-indigo-400"
                                    >
                                        <span className="block text-lg font-semibold text-white">{e.title}</span>
                                        <span className="mt-1 block text-sm text-gray-300">{e.description}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                </m.div>
            </div>

            {/* Ambient glow effect */}
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
        </div>
    );
};

export default AdminDashboard;
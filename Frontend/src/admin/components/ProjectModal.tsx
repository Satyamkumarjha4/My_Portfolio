import { useEscapeKey } from '../../ui/hooks/useEscapeKey';
import { useFocusTrap } from '../../ui/hooks/useFocusTrap';
import React, { useState, useEffect } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { usePublish } from '../publish/context';
import { getErrorMessage } from '../hooks';
import type { Project } from '../types';
import { slugify, uniqueSlug } from '../../content/slug';
import { X, Save, Plus } from 'lucide-react';
import CardTab from './project/CardTab';
import CaseStudyTab from './project/CaseStudyTab';
import MediaTab from './project/MediaTab';
import ReadmeTab from './project/ReadmeTab';
import { ProjectView } from '../../ui/components/project/ProjectView';
import { emptyForm, ERROR_TAB, formToProject, toForm, toItem, toPayload, validateForm, type ProjectForm } from './project/projectForm';
import ReadOnlyFields from './ReadOnlyFields';

interface Props {
    onClose: () => void;
    existingProject?: Project | null;
    onSuccess?: () => void; // Add callback for successful operations
    // Suggested sortOrder for a new project: last place (max + 1).
    nextSortOrder?: number;
    // Slugs of the other projects, for instant duplicate feedback (the server checks too).
    takenSlugs?: string[];
}

type TabId = 'card' | 'case' | 'media' | 'readme' | 'preview';
const TABS: { id: TabId; label: string }[] = [
    { id: 'card', label: 'Card' },
    { id: 'case', label: 'Case study' },
    { id: 'media', label: 'Media' },
    { id: 'readme', label: 'README' },
    { id: 'preview', label: 'Preview' },
];

const ProjectModal: React.FC<Props> = ({ onClose, existingProject, onSuccess, nextSortOrder = 1, takenSlugs = [] }) => {
    useEscapeKey(onClose);
    const publish = usePublish();
    const dialogRef = useFocusTrap<HTMLDivElement>();
    const [form, setForm] = useState<ProjectForm>(emptyForm(nextSortOrder));
    const [tab, setTab] = useState<TabId>('card');
    // A new project's slug follows its title until the slug is edited; an existing one is locked.
    const [slugTouched, setSlugTouched] = useState(false);
    const [slugLocked, setSlugLocked] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        setForm(existingProject ? toForm(existingProject) : emptyForm(nextSortOrder));
        setSlugTouched(Boolean(existingProject));
        setSlugLocked(Boolean(existingProject?.slug));
        setErrors({});
        setTab('card');
    }, [existingProject, nextSortOrder]);

    const set = <K extends keyof ProjectForm>(key: K, value: ProjectForm[K]) => {
        setForm((prev) => {
            const next = { ...prev, [key]: value };
            if (key === 'title' && !slugTouched && !slugLocked) {
                next.slug = value ? uniqueSlug(slugify(String(value)), takenSlugs) : '';
            }
            return next;
        });
        // Clear the error when the user starts fixing it.
        if (errors[key as string]) setErrors((prev) => ({ ...prev, [key as string]: '' }));
    };

    const onSlugChange = (value: string) => {
        setSlugTouched(true);
        set('slug', value);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const found = validateForm(form, takenSlugs);
        if (Object.keys(found).length > 0) {
            setErrors(found);
            const first = Object.keys(found)[0];
            setTab(ERROR_TAB[first] ?? 'card');
            return;
        }

        setLoading(true);
        setErrors({});

        try {
            // Opens the preview/confirm dialog; resolves true once the change is committed and pushed.
            const published = await publish(
                existingProject?.id
                    ? { name: 'projects', action: 'update', item: toItem(form, existingProject) }
                    : { name: 'projects', action: 'create', item: toPayload(form) }
            );
            if (published) {
                onSuccess?.();
                onClose();
            }
        } catch (err) {
            console.error('Submit error:', err);
            setErrors({ submit: getErrorMessage(err, 'Failed to save project. Please try again.') });
        } finally {
            setLoading(false);
        }
    };

    const tabHasError = (id: TabId) => Object.entries(errors).some(([key, msg]) => msg && ERROR_TAB[key] === id);

    return (
        <AnimatePresence>
            <m.div
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={existingProject ? 'Update Project' : 'Create Project'}
                className="fixed inset-0 z-50 flex items-center justify-center p-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
            >
                {/* Backdrop */}
                <m.div className="absolute inset-0 bg-black/60" onClick={onClose} />

                {/* Modal */}
                <m.div
                    className="relative w-full max-w-3xl bg-gray-800 rounded-lg shadow-xl"
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between p-6 border-b border-gray-700">
                        <div className="flex items-center gap-3">
                            {existingProject ? <Save className="h-5 w-5 text-indigo-400" /> : <Plus className="h-5 w-5 text-indigo-400" />}
                            <h2 className="text-xl font-semibold text-white">{existingProject ? 'Update Project' : 'Create Project'}</h2>
                        </div>
                        <button onClick={onClose} aria-label="Close" className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-gray-700 transition-colors">
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    {/* Tabs */}
                    <div role="tablist" aria-label="Project sections" className="flex gap-1 border-b border-gray-700 px-6">
                        {TABS.map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                role="tab"
                                id={`project-tab-${t.id}`}
                                aria-selected={tab === t.id}
                                aria-controls={`project-panel-${t.id}`}
                                onClick={() => setTab(t.id)}
                                className={`-mb-px border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                                    tab === t.id ? 'border-indigo-500 text-white' : 'border-transparent text-gray-400 hover:text-white'
                                }`}
                            >
                                {t.label}
                                {tabHasError(t.id) && <span className="ml-1 text-red-400" aria-label="has errors">•</span>}
                            </button>
                        ))}
                    </div>

                    {/* Form */}
                    <form id="project-form" onSubmit={handleSubmit} className="p-6 max-h-[60vh] overflow-y-auto">
                        <div role="tabpanel" id={`project-panel-${tab}`} aria-labelledby={`project-tab-${tab}`}>
                            {tab === 'card' && (
                                <CardTab
                                    form={form}
                                    errors={errors}
                                    set={set}
                                    isNew={!existingProject}
                                    slugLocked={slugLocked}
                                    onSlugChange={onSlugChange}
                                    onUnlockSlug={() => setSlugLocked(false)}
                                />
                            )}
                            {tab === 'case' && <CaseStudyTab form={form} errors={errors} set={set} />}
                            {tab === 'media' && <MediaTab form={form} errors={errors} set={set} />}
                            {tab === 'readme' && <ReadmeTab form={form} errors={errors} set={set} />}
                            {tab === 'preview' && (
                                <div className="-mx-6 -my-6 bg-gray-900">
                                    {/* The public project page, built from the form as it is now (not saved yet). */}
                                    <ProjectView project={formToProject(form, existingProject?.id, existingProject)} mode="preview" />
                                </div>
                            )}
                        </div>

                        {tab !== 'preview' && <ReadOnlyFields record={existingProject} edited={Object.keys(toPayload(form))} />}

                        {/* Submit Error */}
                        {errors.submit && (
                            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">{errors.submit}</div>
                        )}
                    </form>

                    {/* Footer */}
                    <div className="flex items-center justify-between p-6 border-t border-gray-700">
                        <p className="text-sm text-gray-400">
                            <span className="text-red-400">*</span> Required fields
                        </p>

                        <div className="flex items-center gap-3">
                            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white transition-colors">
                                Cancel
                            </button>

                            <button
                                type="submit"
                                form="project-form"
                                disabled={loading}
                                className={`flex items-center gap-2 px-6 py-2 rounded-lg font-medium transition-colors ${
                                    loading ? 'bg-gray-600 text-gray-400 cursor-not-allowed' : 'bg-indigo-500 text-white hover:bg-indigo-600'
                                }`}
                            >
                                {loading ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-gray-400/30 border-t-gray-400 rounded-full animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save className="h-4 w-4" />
                                        {existingProject ? 'Update' : 'Create'}
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </m.div>
            </m.div>
        </AnimatePresence>
    );
};

export default ProjectModal;

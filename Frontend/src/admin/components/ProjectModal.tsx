import { useEscapeKey } from '../../ui/hooks/useEscapeKey';
import { useFocusTrap } from '../../ui/hooks/useFocusTrap';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi, AdminApiError, readFileAsBase64, type UploadResponse } from '../api';
import { usePublish } from '../publish/context';
import { getErrorMessage } from '../hooks';
import type { Project } from '../types';
import { X, Save, Plus, Github, ExternalLink, Image, Upload } from 'lucide-react';

interface Props {
    onClose: () => void;
    existingProject?: Project | null;
    onSuccess?: () => void; // Add callback for successful operations
    // Suggested sortOrder for a new project: last place (max + 1).
    nextSortOrder?: number;
}

const ProjectModal: React.FC<Props> = ({ onClose, existingProject, onSuccess, nextSortOrder = 1 }) => {
    useEscapeKey(onClose);
    const publish = usePublish();
    const fileInput = React.useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);
    const dialogRef = useFocusTrap<HTMLDivElement>();
    const [form, setForm] = useState({
        title: '',
        description: '',
        techStack: '',
        tags: '',
        imageUrl: '',
        githubUrl: '',
        demoUrl: '',
        imageOnRight: false,
        sortOrder: String(nextSortOrder),
        caseStudy: '',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        if (existingProject) {
            setForm({
                title: existingProject.title || '',
                description: existingProject.description || '',
                techStack: Array.isArray(existingProject.techStack) 
                    ? existingProject.techStack.join(', ') 
                    : existingProject.techStack || '',
                tags: Array.isArray(existingProject.tags) 
                    ? existingProject.tags.join(', ') 
                    : existingProject.tags || '',
                imageUrl: existingProject.imageUrl || '',
                githubUrl: existingProject.githubUrl || '',
                demoUrl: existingProject.demoUrl || '',
                imageOnRight: existingProject.imageOnRight || false,
                sortOrder: String(existingProject.sortOrder ?? 0),
                caseStudy: existingProject.caseStudy || '',
            });
        } else {
            // Reset form for new project
            setForm({
                title: '',
                description: '',
                techStack: '',
                tags: '',
                imageUrl: '',
                githubUrl: '',
                demoUrl: '',
                imageOnRight: false,
                sortOrder: String(nextSortOrder),
                caseStudy: '',
            });
        }
        setErrors({});
    }, [existingProject, nextSortOrder]);

    const validateForm = () => {
        const newErrors: Record<string, string> = {};
        
        if (!form.title.trim()) {
            newErrors.title = 'Project title is required';
        }
        
        if (!form.description.trim()) {
            newErrors.description = 'Project description is required';
        }

        // Validate URLs if provided
        if (form.githubUrl && !isValidUrl(form.githubUrl)) {
            newErrors.githubUrl = 'Please enter a valid GitHub URL';
        }
        
        if (form.demoUrl && !isValidUrl(form.demoUrl)) {
            newErrors.demoUrl = 'Please enter a valid demo URL';
        }
        
        const order = Number(form.sortOrder);
        if (form.sortOrder.trim() === '' || !Number.isInteger(order) || order < 0 || order > 10000) {
            newErrors.sortOrder = 'Order must be a whole number from 0 to 10000';
        }

        if (!form.imageUrl.trim()) {
            newErrors.imageUrl = 'Please enter a valid image URL';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const isValidUrl = (string: string) => {
        try {
            new URL(string);
            return true;
        } catch {
            return false;
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        const checked = (e.target as HTMLInputElement).checked;
        
        const newValue = type === 'checkbox' ? checked : value;
        
        setForm(prev => ({ ...prev, [name]: newValue }));
        
        // Clear error when user starts typing
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!validateForm()) return;

        setLoading(true);
        setErrors({});

        const payload = {
            title: form.title.trim(),
            description: form.description.trim(),
            techStack: form.techStack.split(',').map(s => s.trim()).filter(s => s),
            tags: form.tags.split(',').map(s => s.trim()).filter(s => s),
            imageUrl: form.imageUrl.trim(),
            githubUrl: form.githubUrl.trim(),
            demoUrl: form.demoUrl.trim(),
            imageOnRight: form.imageOnRight,
            sortOrder: Number(form.sortOrder),
            caseStudy: form.caseStudy.trim() || null,
        };

        try {
            // Opens the preview/confirm dialog; resolves true once the change is committed and pushed.
            const published = await publish(
                existingProject?.id
                    ? { name: 'projects', action: 'update', item: { id: existingProject.id, ...payload } }
                    : { name: 'projects', action: 'create', item: payload }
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

    // Saves an image into public/project_images/ and fills in its path. It is committed together
    // with the project when the change is published.
    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > 1024 * 1024) {
            setErrors(prev => ({ ...prev, imageUrl: 'Image is larger than 1 MB' }));
            return;
        }
        setUploading(true);
        setErrors(prev => ({ ...prev, imageUrl: '' }));
        try {
            const dataBase64 = await readFileAsBase64(file);
            let res: UploadResponse;
            try {
                res = await adminApi.post<UploadResponse>('/upload-image', { filename: file.name, dataBase64 });
            } catch (err) {
                const suggestion = err instanceof AdminApiError && err.status === 409 ? String(err.details?.suggestion ?? '') : '';
                if (!suggestion) throw err;
                const overwrite = window.confirm(`${err instanceof Error ? err.message : 'File exists'}.\n\nOK = replace the existing file\nCancel = save as "${suggestion}" instead`);
                res = await adminApi.post<UploadResponse>('/upload-image', {
                    filename: overwrite ? file.name : suggestion,
                    dataBase64,
                    overwrite,
                });
            }
            setForm(prev => ({ ...prev, imageUrl: res.path }));
        } catch (err) {
            setErrors(prev => ({ ...prev, imageUrl: getErrorMessage(err, 'Upload failed') }));
        } finally {
            setUploading(false);
        }
    };

    return (
        <AnimatePresence>
            <motion.div
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                className="fixed inset-0 z-50 flex items-center justify-center p-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
            >
                {/* Backdrop */}
                <motion.div
                    className="absolute inset-0 bg-black/60"
                    onClick={onClose}
                />

                {/* Modal */}
                <motion.div
                    className="relative w-full max-w-2xl bg-gray-800 rounded-lg shadow-xl"
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between p-6 border-b border-gray-700">
                        <div className="flex items-center gap-3">
                            {existingProject ? 
                                <Save className="h-5 w-5 text-indigo-400" /> : 
                                <Plus className="h-5 w-5 text-indigo-400" />
                            }
                            <h2 className="text-xl font-semibold text-white">
                                {existingProject ? 'Update Project' : 'Create Project'}
                            </h2>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-gray-700 transition-colors"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                        {/* Title */}
                        <div>
                            <label className="block text-sm font-medium text-white mb-2">
                                Project Title *
                            </label>
                            <input
                                type="text"
                                name="title"
                                value={form.title}
                                onChange={handleChange}
                                placeholder="Enter project title"
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                            />
                            {errors.title && (
                                <p className="text-red-400 text-sm mt-1">{errors.title}</p>
                            )}
                        </div>

                        {/* Description */}
                        <div>
                            <label className="block text-sm font-medium text-white mb-2">
                                Description *
                            </label>
                            <textarea
                                name="description"
                                value={form.description}
                                onChange={handleChange}
                                placeholder="Describe your project"
                                rows={3}
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500 resize-none"
                            />
                            {errors.description && (
                                <p className="text-red-400 text-sm mt-1">{errors.description}</p>
                            )}
                        </div>

                        {/* Case study */}
                        <div>
                            <label className="block text-sm font-medium text-white mb-2">
                                Case study (optional)
                            </label>
                            <textarea
                                name="caseStudy"
                                value={form.caseStudy}
                                onChange={handleChange}
                                placeholder={"## Problem\n\n## Key decisions\n\n## Trade-offs\n\n## Result"}
                                rows={8}
                                maxLength={20000}
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                            />
                            <p className="text-gray-400 text-xs mt-1">Blank line = new paragraph. Start a line with "## " for a heading.</p>
                        </div>

                        {/* Tech Stack */}
                        <div>
                            <label className="block text-sm font-medium text-white mb-2">
                                Technologies
                            </label>
                            <input
                                type="text"
                                name="techStack"
                                value={form.techStack}
                                onChange={handleChange}
                                placeholder="React, Node.js, MongoDB (comma separated)"
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        {/* Tags */}
                        <div>
                            <label className="block text-sm font-medium text-white mb-2">
                                Tags
                            </label>
                            <input
                                type="text"
                                name="tags"
                                value={form.tags}
                                onChange={handleChange}
                                placeholder="web app, mobile, ai (comma separated)"
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        {/* Image URL */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-medium text-white mb-2">
                                <Image className="h-4 w-4" />
                                Image URL
                            </label>
                            <input
                                type="text"
                                name="imageUrl"
                                value={form.imageUrl}
                                onChange={handleChange}
                                placeholder="/project_images/name.png or https://example.com/image.jpg"
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                            />
                            <div className="mt-2 flex items-center gap-3">
                                <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUpload} className="hidden" aria-label="Upload an image file" />
                                <button
                                    type="button"
                                    onClick={() => fileInput.current?.click()}
                                    disabled={uploading}
                                    className="inline-flex items-center gap-2 rounded-lg bg-gray-700 px-3 py-1.5 text-sm text-gray-200 hover:bg-gray-600 disabled:opacity-50"
                                >
                                    <Upload className="h-4 w-4" aria-hidden="true" />
                                    {uploading ? 'Uploading…' : 'Upload image'}
                                </button>
                                <span className="text-xs text-gray-400">PNG, JPG or WebP, up to 1 MB. Saved to public/project_images/.</span>
                            </div>
                            {errors.imageUrl && (
                                <p className="text-red-400 text-sm mt-1">{errors.imageUrl}</p>
                            )}
                        </div>

                        {/* Order on the Projects page (lower first; ties sort by title) */}
                        <div>
                            <label htmlFor="sortOrder" className="block text-sm font-medium text-white mb-2">
                                Order
                            </label>
                            <input
                                id="sortOrder"
                                type="number"
                                name="sortOrder"
                                min={0}
                                max={10000}
                                step={1}
                                value={form.sortOrder}
                                onChange={handleChange}
                                className="w-32 bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500"
                            />
                            <p className="text-gray-400 text-xs mt-1">Lower numbers appear first on the Projects page.</p>
                            {errors.sortOrder && (
                                <p className="text-red-400 text-sm mt-1">{errors.sortOrder}</p>
                            )}
                        </div>

                        {/* Image Position Toggle */}
                        <div>
                            <label className="block text-sm font-medium text-white mb-2">
                                Image Position
                            </label>
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    name="imageOnRight"
                                    checked={form.imageOnRight}
                                    onChange={handleChange}
                                    className="w-4 h-4 text-indigo-600 bg-gray-700 border-gray-600 rounded focus:ring-indigo-500 focus:ring-2"
                                />
                                <label className="ml-2 text-sm text-gray-300">
                                    Show image on right side
                                </label>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* GitHub URL */}
                            <div>
                                <label className="flex items-center gap-2 text-sm font-medium text-white mb-2">
                                    <Github className="h-4 w-4" />
                                    GitHub URL
                                </label>
                                <input
                                    type="url"
                                    name="githubUrl"
                                    value={form.githubUrl}
                                    onChange={handleChange}
                                    placeholder="https://github.com/username/repo"
                                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                                />
                                {errors.githubUrl && (
                                    <p className="text-red-400 text-sm mt-1">{errors.githubUrl}</p>
                                )}
                            </div>

                            {/* Demo URL */}
                            <div>
                                <label className="flex items-center gap-2 text-sm font-medium text-white mb-2">
                                    <ExternalLink className="h-4 w-4" />
                                    Demo URL
                                </label>
                                <input
                                    type="url"
                                    name="demoUrl"
                                    value={form.demoUrl}
                                    onChange={handleChange}
                                    placeholder="https://your-demo.com"
                                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                                />
                                {errors.demoUrl && (
                                    <p className="text-red-400 text-sm mt-1">{errors.demoUrl}</p>
                                )}
                            </div>
                        </div>

                        {/* Submit Error */}
                        {errors.submit && (
                            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                                {errors.submit}
                            </div>
                        )}
                    </form>

                    {/* Footer */}
                    <div className="flex items-center justify-between p-6 border-t border-gray-700">
                        <p className="text-sm text-gray-400">
                            <span className="text-red-400">*</span> Required fields
                        </p>
                        
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
                            >
                                Cancel
                            </button>
                            
                            <button
                                type="submit"
                                form="project-form"
                                onClick={handleSubmit}
                                disabled={loading}
                                className={`flex items-center gap-2 px-6 py-2 rounded-lg font-medium transition-colors ${
                                    loading
                                        ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                                        : 'bg-indigo-500 text-white hover:bg-indigo-600'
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
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};

export default ProjectModal;
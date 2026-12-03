import { useEscapeKey } from '../../ui/hooks/useEscapeKey';
import { useFocusTrap } from '../../ui/hooks/useFocusTrap';
import React, { useState, useEffect } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { usePublish } from '../publish/context';
import { ACHIEVEMENT_CATEGORIES } from '../../content/enums';
import { ImageField } from './fields';
import { getErrorMessage } from '../hooks';
import type { Achievement } from '../types';
import { X, Save, Plus, Award, Calendar, FileText } from 'lucide-react';
import ReadOnlyFields from './ReadOnlyFields';

interface Props {
    onClose: () => void;
    existingAchievement?: Achievement | null;
    onSuccess?: () => void; // Add callback for successful operations
}

// The fields this form edits. All others are carried over unchanged on update.
const ACHIEVEMENT_FIELDS = ['title', 'date', 'overview', 'issuer', 'category', 'credentialUrl', 'credentialId', 'image', 'featured'];

const AchievementModal: React.FC<Props> = ({ onClose, existingAchievement, onSuccess }) => {
    useEscapeKey(onClose);
    const publish = usePublish();
    const dialogRef = useFocusTrap<HTMLDivElement>();
    const [form, setForm] = useState({
        title: '',
        date: '',
        overview: '',
        issuer: '',
        category: 'other' as Achievement['category'],
        credentialUrl: '',
        credentialId: '',
        image: '',
        featured: false,
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        if (existingAchievement) {
            setForm({
                title: existingAchievement.title || '',
                date: existingAchievement.date ? new Date(existingAchievement.date).toISOString().split('T')[0] : '',
                overview: existingAchievement.overview || '',
                issuer: existingAchievement.issuer || '',
                category: existingAchievement.category,
                credentialUrl: existingAchievement.credentialUrl || '',
                credentialId: existingAchievement.credentialId || '',
                image: existingAchievement.image || '',
                featured: existingAchievement.featured ?? false,
            });
        } else {
            // Reset form for new achievement
            setForm({
                title: '',
                date: '',
                overview: '',
                issuer: '',
                category: 'other',
                credentialUrl: '',
                credentialId: '',
                image: '',
                featured: false,
            });
        }
        setErrors({});
    }, [existingAchievement]);

    const validateForm = () => {
        const newErrors: Record<string, string> = {};
        
        if (!form.title.trim()) {
            newErrors.title = 'Achievement title is required';
        }
        
        if (!form.date) {
            newErrors.date = 'Achievement date is required';
        }
        
        if (!form.overview.trim()) {
            newErrors.overview = 'Achievement overview is required';
        }

        // The credential may be a link or a /path to a file in public/.
        if (form.credentialUrl && !form.credentialUrl.startsWith('/') && !isValidUrl(form.credentialUrl)) {
            newErrors.credentialUrl = 'Please enter a valid credential URL';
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

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        
        setForm(prev => ({ ...prev, [name]: value }));
        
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
            date: new Date(form.date).toISOString(),
            overview: form.overview.trim(),
            // Blank optional fields are dropped by the server.
            issuer: form.issuer.trim(),
            category: form.category,
            credentialUrl: form.credentialUrl.trim(),
            credentialId: form.credentialId.trim(),
            image: form.image.trim(),
            featured: form.featured || undefined,
        };

        try {
            const published = await publish(
                existingAchievement?.id
                    ? { name: 'achievements', action: 'update', item: { ...existingAchievement, ...payload } }
                    : { name: 'achievements', action: 'create', item: payload }
            );
            if (published) {
                onSuccess?.();
                onClose();
            }
        } catch (err) {
            console.error('Submit error:', err);
            setErrors({ submit: getErrorMessage(err, 'Failed to save achievement. Please try again.') });
        } finally {
            setLoading(false);
        }
    };

    return (
        <AnimatePresence>
            <m.div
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
                <m.div
                    className="absolute inset-0 bg-black/60"
                    onClick={onClose}
                />

                {/* Modal */}
                <m.div
                    className="relative w-full max-w-2xl bg-gray-800 rounded-lg shadow-xl"
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between p-6 border-b border-gray-700">
                        <div className="flex items-center gap-3">
                            {existingAchievement ? 
                                <Save className="h-5 w-5 text-indigo-400" /> : 
                                <Plus className="h-5 w-5 text-indigo-400" />
                            }
                            <h2 className="text-xl font-semibold text-white">
                                {existingAchievement ? 'Update Achievement' : 'Create Achievement'}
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
                            <label htmlFor="title" className="flex items-center gap-2 text-sm font-medium text-white mb-2">
                                <Award className="h-4 w-4" />
                                Achievement Title *
                            </label>
                            <input
                                type="text"
                                id="title" name="title"
                                value={form.title}
                                onChange={handleChange}
                                placeholder="Enter achievement title"
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                            />
                            {errors.title && (
                                <p className="text-red-400 text-sm mt-1">{errors.title}</p>
                            )}
                        </div>

                        {/* Date */}
                        <div>
                            <label htmlFor="date" className="flex items-center gap-2 text-sm font-medium text-white mb-2">
                                <Calendar className="h-4 w-4" />
                                Achievement Date *
                            </label>
                            <input
                                type="date"
                                id="date" name="date"
                                value={form.date}
                                onChange={handleChange}
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                            />
                            {errors.date && (
                                <p className="text-red-400 text-sm mt-1">{errors.date}</p>
                            )}
                        </div>

                        {/* Overview */}
                        <div>
                            <label htmlFor="overview" className="flex items-center gap-2 text-sm font-medium text-white mb-2">
                                <FileText className="h-4 w-4" />
                                Overview *
                            </label>
                            <textarea
                                id="overview" name="overview"
                                value={form.overview}
                                onChange={handleChange}
                                placeholder="Describe your achievement"
                                rows={4}
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500 resize-none"
                            />
                            {errors.overview && (
                                <p className="text-red-400 text-sm mt-1">{errors.overview}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {/* Category */}
                            <div>
                                <label htmlFor="category" className="block text-sm font-medium text-white mb-2">
                                    Category *
                                </label>
                                <select
                                    id="category"
                                    name="category"
                                    value={form.category}
                                    onChange={handleChange}
                                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-indigo-500"
                                >
                                    {ACHIEVEMENT_CATEGORIES.map((c) => (
                                        <option key={c} value={c}>{c}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Issuer */}
                            <div>
                                <label htmlFor="issuer" className="block text-sm font-medium text-white mb-2">
                                    Issuer (Optional)
                                </label>
                                <input
                                    id="issuer"
                                    type="text"
                                    name="issuer"
                                    value={form.issuer}
                                    onChange={handleChange}
                                    placeholder="NPTEL, Internshala, ..."
                                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        {/* Credential URL */}
                        <div>
                            <label htmlFor="credentialUrl" className="block text-sm font-medium text-white mb-2">
                                Credential URL (Optional)
                            </label>
                            <input
                                id="credentialUrl"
                                type="text"
                                name="credentialUrl"
                                value={form.credentialUrl}
                                onChange={handleChange}
                                placeholder="https://example.com/certificate.pdf"
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                            />
                            {errors.credentialUrl && (
                                <p className="text-red-400 text-sm mt-1">{errors.credentialUrl}</p>
                            )}
                        </div>

                        {/* Credential ID */}
                        <div>
                            <label htmlFor="credentialId" className="block text-sm font-medium text-white mb-2">
                                Credential ID (Optional)
                            </label>
                            <input
                                id="credentialId"
                                type="text"
                                name="credentialId"
                                value={form.credentialId}
                                onChange={handleChange}
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        {/* Thumbnail */}
                        <div>
                            <label htmlFor="image" className="block text-sm font-medium text-white mb-2">
                                Thumbnail image (Optional)
                            </label>
                            <ImageField
                                id="image"
                                value={form.image}
                                onChange={(v) => setForm(prev => ({ ...prev, image: v }))}
                                dir="achievement_images"
                            />
                        </div>

                        <label className="flex items-center gap-2 text-sm text-gray-200">
                            <input
                                type="checkbox"
                                checked={form.featured}
                                onChange={(e) => setForm(prev => ({ ...prev, featured: e.target.checked }))}
                                className="w-4 h-4 text-indigo-600 bg-gray-700 border-gray-600 rounded focus:ring-indigo-500 focus:ring-2"
                            />
                            Featured
                        </label>

                        <ReadOnlyFields record={existingAchievement} edited={ACHIEVEMENT_FIELDS} />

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
                                        {existingAchievement ? 'Update' : 'Create'}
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

export default AchievementModal;
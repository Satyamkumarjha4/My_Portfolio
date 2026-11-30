import React from 'react';
import { Github, ExternalLink, Image, Lock, Unlock } from 'lucide-react';
import { Counter, Field, ImageField, inputClass } from '../fields';
import { SUMMARY_MAX } from '../../../content/derive';
import type { TabProps } from './types';

interface Props extends TabProps {
    slugLocked: boolean;
    onSlugChange: (value: string) => void;
    onUnlockSlug: () => void;
    isNew: boolean;
}

// Everything a card on the site needs, plus the page address (slug).
const CardTab: React.FC<Props> = ({ form, errors, set, slugLocked, onSlugChange, onUnlockSlug, isNew }) => (
    <div className="space-y-4">
        <Field id="title" label="Project Title *" error={errors.title}>
            <input id="title" type="text" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Enter project title" className={inputClass} />
        </Field>

        <Field
            id="slug"
            label="Slug (page address) *"
            error={errors.slug}
            hint={
                slugLocked
                    ? 'The project page lives at /projects/' + (form.slug || '…') + '. Unlock to change it: links already shared would stop working.'
                    : isNew
                      ? 'Filled in from the title until you edit it. Lowercase letters, digits and dashes.'
                      : 'Changing the slug breaks shared links: the old URL will 404.'
            }
        >
            <div className="flex items-center gap-2">
                <input
                    id="slug"
                    type="text"
                    value={form.slug}
                    onChange={(e) => onSlugChange(e.target.value)}
                    readOnly={slugLocked}
                    spellCheck={false}
                    className={`${inputClass} ${slugLocked ? 'opacity-70' : ''}`}
                />
                {slugLocked && (
                    <button type="button" onClick={onUnlockSlug} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-gray-700 px-3 py-2 text-sm text-gray-200 hover:bg-gray-600">
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        Unlock
                    </button>
                )}
                {!slugLocked && !isNew && <Unlock className="h-4 w-4 shrink-0 text-amber-400" aria-label="Slug unlocked" />}
            </div>
        </Field>

        <Field
            id="summary"
            label={
                <>
                    Summary <span className="text-gray-400 font-normal">(optional)</span>
                </>
            }
            error={errors.summary}
            hint={`One or two lines for the project card and search results. Left empty, the start of the description (up to ${SUMMARY_MAX} characters) is used.`}
        >
            <textarea id="summary" value={form.summary} onChange={(e) => set('summary', e.target.value)} rows={2} className={`${inputClass} resize-none`} />
            <div className="mt-1 text-right">
                <Counter value={form.summary} max={SUMMARY_MAX} />
            </div>
        </Field>

        <Field id="description" label="Description *" error={errors.description}>
            <textarea id="description" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Describe your project" rows={4} className={`${inputClass} resize-none`} />
        </Field>

        <Field id="techStack" label="Technologies">
            <input id="techStack" type="text" value={form.techStack} onChange={(e) => set('techStack', e.target.value)} placeholder="React, Node.js, MongoDB (comma separated)" className={inputClass} />
        </Field>

        <Field id="tags" label="Tags">
            <input id="tags" type="text" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="web app, mobile, ai (comma separated)" className={inputClass} />
        </Field>

        <Field
            id="imageUrl"
            label={
                <>
                    <Image className="h-4 w-4" aria-hidden="true" /> Cover image *
                </>
            }
            error={undefined}
        >
            <ImageField id="imageUrl" value={form.imageUrl} onChange={(v) => set('imageUrl', v)} dir="project_images" error={errors.imageUrl} />
        </Field>

        <Field id="imageAlt" label="Cover image alt text" hint="Describes the picture for screen readers. Left empty, the title is used.">
            <input id="imageAlt" type="text" value={form.imageAlt} onChange={(e) => set('imageAlt', e.target.value)} className={inputClass} />
        </Field>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field id="githubUrl" label={<><Github className="h-4 w-4" aria-hidden="true" /> GitHub URL *</>} error={errors.githubUrl}>
                <input id="githubUrl" type="url" value={form.githubUrl} onChange={(e) => set('githubUrl', e.target.value)} placeholder="https://github.com/username/repo" className={inputClass} />
            </Field>
            <Field id="demoUrl" label={<><ExternalLink className="h-4 w-4" aria-hidden="true" /> Demo URL (optional)</>} error={errors.demoUrl}>
                <input id="demoUrl" type="url" value={form.demoUrl} onChange={(e) => set('demoUrl', e.target.value)} placeholder="https://your-demo.com" className={inputClass} />
            </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field id="sortOrder" label="Order" error={errors.sortOrder} hint="Lower numbers come first; ties sort by title.">
                <input id="sortOrder" type="number" min={0} max={10000} step={1} value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} className={`${inputClass} w-32`} />
            </Field>
            <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm text-gray-200">
                    <input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} className="w-4 h-4 text-indigo-600 bg-gray-700 border-gray-600 rounded focus:ring-indigo-500 focus:ring-2" />
                    Featured (listed first)
                </label>
            </div>
        </div>

        <fieldset className="rounded-lg border border-dashed border-gray-600 p-3">
            <legend className="px-2 text-xs uppercase tracking-wide text-gray-400">Current layout (removed in a later step)</legend>
            <label className="flex items-center gap-2 text-sm text-gray-300">
                <input type="checkbox" checked={form.imageOnRight} onChange={(e) => set('imageOnRight', e.target.checked)} className="w-4 h-4 text-indigo-600 bg-gray-700 border-gray-600 rounded focus:ring-indigo-500 focus:ring-2" />
                Show image on the right side (Projects page)
            </label>
        </fieldset>
    </div>
);

export default CardTab;

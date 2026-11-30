import React from 'react';
import { PROJECT_STATUSES, PROJECT_TYPES } from '../../../content/enums';
import { Field, ImageField, inputClass, smallInputClass } from '../fields';
import RowListEditor from '../RowListEditor';
import type { TabProps } from './types';

const textarea = `${inputClass} resize-y`;

// The fields behind the project detail page. Every one is optional: an empty field simply
// does not show on the page.
const CaseStudyTab: React.FC<TabProps> = ({ form, errors, set }) => (
    <div className="space-y-5">
        <p className="text-sm text-gray-400">All optional. A section only appears on the project page when it has content.</p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field id="role" label="Your role">
                <input id="role" type="text" value={form.role} onChange={(e) => set('role', e.target.value)} placeholder="Full-stack developer" className={inputClass} />
            </Field>
            <Field id="period" label="Period" hint='Free text, e.g. "2025" or "Mar – May 2025".'>
                <input id="period" type="text" value={form.period} onChange={(e) => set('period', e.target.value)} className={inputClass} />
            </Field>
            <Field id="teamSize" label="Team size" error={errors.teamSize} hint="1 is shown as Solo.">
                <input id="teamSize" type="number" min={1} max={50} step={1} value={form.teamSize} onChange={(e) => set('teamSize', e.target.value)} className={inputClass} />
            </Field>
            <Field id="status" label="Status">
                <select id="status" value={form.status} onChange={(e) => set('status', e.target.value as typeof form.status)} className={inputClass}>
                    <option value="">Not set</option>
                    {PROJECT_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                    ))}
                </select>
            </Field>
            <Field id="projectType" label="Type">
                <select id="projectType" value={form.projectType} onChange={(e) => set('projectType', e.target.value as typeof form.projectType)} className={inputClass}>
                    <option value="">Not set</option>
                    {PROJECT_TYPES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                    ))}
                </select>
            </Field>
        </div>

        <Field id="problem" label="The problem" hint="2 to 4 sentences. Blank line = new paragraph.">
            <textarea id="problem" value={form.problem} onChange={(e) => set('problem', e.target.value)} rows={4} maxLength={3000} className={textarea} />
        </Field>
        <Field id="approach" label="Approach & architecture" hint='Blank line = new paragraph. Start a line with "## " for a heading or "- " for a bullet.'>
            <textarea id="approach" value={form.approach} onChange={(e) => set('approach', e.target.value)} rows={6} maxLength={5000} className={textarea} />
        </Field>

        <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-white mb-2">Architecture figure</legend>
            <ImageField id="architecture-src" value={form.architecture.src} onChange={(v) => set('architecture', { ...form.architecture, src: v })} dir="project_images" small />
            <input type="text" aria-label="Architecture figure alt text" value={form.architecture.alt} onChange={(e) => set('architecture', { ...form.architecture, alt: e.target.value })} placeholder="Alt text (describes the diagram)" className={smallInputClass} />
            <input type="text" aria-label="Architecture figure caption" value={form.architecture.caption} onChange={(e) => set('architecture', { ...form.architecture, caption: e.target.value })} placeholder="Caption (optional)" className={smallInputClass} />
            {errors.architecture && <p className="text-red-400 text-sm" role="alert">{errors.architecture}</p>}
        </fieldset>

        <div>
            <RowListEditor
                label="Key features"
                rows={form.highlights}
                onChange={(rows) => set('highlights', rows)}
                newRow={() => ({ text: '' })}
                max={8}
                addLabel="Add feature"
                hint="3 to 6 short bullets work best."
                renderRow={(row, update, i) => (
                    <input type="text" aria-label={`Feature ${i + 1}`} value={row.text} onChange={(e) => update({ text: e.target.value })} maxLength={200} className={smallInputClass} />
                )}
            />
            {errors.highlights && <p className="text-red-400 text-sm mt-1" role="alert">{errors.highlights}</p>}
        </div>

        <div>
            <RowListEditor
                label="Tech stack details"
                rows={form.stackDetails}
                onChange={(rows) => set('stackDetails', rows)}
                newRow={() => ({ name: '', purpose: '' })}
                max={20}
                addLabel="Add technology"
                renderRow={(row, update, i) => (
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                        <input type="text" aria-label={`Technology ${i + 1} name`} value={row.name} onChange={(e) => update({ name: e.target.value })} placeholder="Technology" maxLength={60} className={smallInputClass} />
                        <input type="text" aria-label={`Technology ${i + 1} used for`} value={row.purpose} onChange={(e) => update({ purpose: e.target.value })} placeholder="Used for" maxLength={200} className={`${smallInputClass} md:col-span-2`} />
                    </div>
                )}
            />
            {errors.stackDetails && <p className="text-red-400 text-sm mt-1" role="alert">{errors.stackDetails}</p>}
        </div>

        <div>
            <RowListEditor
                label="Results (metrics)"
                rows={form.metrics}
                onChange={(rows) => set('metrics', rows)}
                newRow={() => ({ value: '', label: '', context: '' })}
                max={6}
                addLabel="Add metric"
                hint='For example value "R² 0.91", label "CatBoost on held-out data".'
                renderRow={(row, update, i) => (
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                        <input type="text" aria-label={`Metric ${i + 1} value`} value={row.value} onChange={(e) => update({ value: e.target.value })} placeholder="Value" maxLength={30} className={smallInputClass} />
                        <input type="text" aria-label={`Metric ${i + 1} label`} value={row.label} onChange={(e) => update({ label: e.target.value })} placeholder="Label" maxLength={60} className={smallInputClass} />
                        <input type="text" aria-label={`Metric ${i + 1} context`} value={row.context} onChange={(e) => update({ context: e.target.value })} placeholder="Context (optional)" maxLength={200} className={smallInputClass} />
                    </div>
                )}
            />
            {errors.metrics && <p className="text-red-400 text-sm mt-1" role="alert">{errors.metrics}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field id="challenges" label="Challenges">
                <textarea id="challenges" value={form.challenges} onChange={(e) => set('challenges', e.target.value)} rows={5} maxLength={3000} className={textarea} />
            </Field>
            <Field id="learnings" label="What I learned">
                <textarea id="learnings" value={form.learnings} onChange={(e) => set('learnings', e.target.value)} rows={5} maxLength={3000} className={textarea} />
            </Field>
        </div>

        <fieldset className="rounded-lg border border-dashed border-gray-600 p-3">
            <legend className="px-2 text-xs uppercase tracking-wide text-gray-400">Current Projects page (removed in a later step)</legend>
            <Field id="caseStudy" label="Case study text" hint='Blank line = new paragraph. Start a line with "## " for a heading.'>
                <textarea id="caseStudy" value={form.caseStudy} onChange={(e) => set('caseStudy', e.target.value)} rows={5} maxLength={20000} placeholder={'## Problem\n\n## Key decisions\n\n## Result'} className={textarea} />
            </Field>
        </fieldset>
    </div>
);

export default CaseStudyTab;

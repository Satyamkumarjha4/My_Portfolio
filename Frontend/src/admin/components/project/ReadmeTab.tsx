import React from 'react';
import { Field, inputClass } from '../fields';
import type { TabProps } from './types';

const OPTIONS = [
    { value: 'auto', label: 'Auto', hint: "Use the repository in the GitHub URL (when it is a repository link)." },
    { value: 'custom', label: 'Custom repository', hint: 'Show the README of a different repository, folder or branch.' },
    { value: 'off', label: 'Off', hint: 'Never show a README for this project.' },
] as const;

const ReadmeTab: React.FC<TabProps> = ({ form, errors, set }) => (
    <div className="space-y-4">
        <p className="text-sm text-gray-400">
            Which GitHub README the project page may show. The README itself is fetched by a separate build step that is not part of the site yet,
            so until it exists nothing is shown whatever you choose here.
        </p>
        <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-white mb-2">README source</legend>
            {OPTIONS.map((o) => (
                <label key={o.value} className="flex items-start gap-3 rounded-lg border border-gray-600 p-3 text-sm text-gray-200 has-[:checked]:border-indigo-500">
                    <input type="radio" name="readmeMode" value={o.value} checked={form.readmeMode === o.value} onChange={() => set('readmeMode', o.value)} className="mt-1" />
                    <span>
                        <span className="font-medium text-white">{o.label}</span>
                        <span className="block text-gray-400">{o.hint}</span>
                    </span>
                </label>
            ))}
        </fieldset>
        {form.readmeMode === 'custom' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Field id="readmeRepo" label="Repository *" error={errors.readmeRepo}>
                    <input id="readmeRepo" type="text" value={form.readmeRepo} onChange={(e) => set('readmeRepo', e.target.value)} placeholder="owner/repo" spellCheck={false} className={inputClass} />
                </Field>
                <Field id="readmePath" label="Folder (optional)">
                    <input id="readmePath" type="text" value={form.readmePath} onChange={(e) => set('readmePath', e.target.value)} placeholder="apps/web" spellCheck={false} className={inputClass} />
                </Field>
                <Field id="readmeRef" label="Branch or tag (optional)">
                    <input id="readmeRef" type="text" value={form.readmeRef} onChange={(e) => set('readmeRef', e.target.value)} placeholder="main" spellCheck={false} className={inputClass} />
                </Field>
            </div>
        )}
    </div>
);

export default ReadmeTab;

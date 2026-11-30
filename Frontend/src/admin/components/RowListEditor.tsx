import React from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

interface Props<T> {
    label: string;
    rows: T[];
    onChange: (rows: T[]) => void;
    newRow: () => T;
    renderRow: (row: T, update: (patch: Partial<T>) => void, index: number) => React.ReactNode;
    max?: number;
    addLabel?: string;
    hint?: React.ReactNode;
}

// Repeatable rows (add, remove, move up/down) for the fields that are lists of small records:
// highlights, stack details, metrics and screenshots.
function RowListEditor<T>({ label, rows, onChange, newRow, renderRow, max, addLabel = 'Add row', hint }: Props<T>) {
    const update = (index: number) => (patch: Partial<T>) =>
        onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    const remove = (index: number) => onChange(rows.filter((_, i) => i !== index));
    const move = (index: number, by: -1 | 1) => {
        const target = index + by;
        if (target < 0 || target >= rows.length) return;
        const next = [...rows];
        [next[index], next[target]] = [next[target], next[index]];
        onChange(next);
    };
    const atMax = max !== undefined && rows.length >= max;
    const iconButton = 'p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400';

    return (
        <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-white mb-2">
                {label}
                {max !== undefined && <span className="ml-2 text-xs font-normal text-gray-400">{rows.length} / {max}</span>}
            </legend>
            {rows.length === 0 && <p className="text-sm text-gray-500">None yet.</p>}
            <ul className="space-y-2">
                {rows.map((row, index) => (
                    <li key={index} className="flex items-start gap-2 rounded-lg border border-gray-600 bg-gray-700/40 p-3">
                        <div className="min-w-0 flex-1">{renderRow(row, update(index), index)}</div>
                        <div className="flex shrink-0 flex-col">
                            <button type="button" className={iconButton} onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${label} ${index + 1} up`}>
                                <ArrowUp className="h-4 w-4" />
                            </button>
                            <button type="button" className={iconButton} onClick={() => move(index, 1)} disabled={index === rows.length - 1} aria-label={`Move ${label} ${index + 1} down`}>
                                <ArrowDown className="h-4 w-4" />
                            </button>
                            <button type="button" className={`${iconButton} hover:text-red-400`} onClick={() => remove(index)} aria-label={`Remove ${label} ${index + 1}`}>
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
            <button
                type="button"
                onClick={() => onChange([...rows, newRow()])}
                disabled={atMax}
                className="inline-flex items-center gap-2 rounded-lg bg-gray-700 px-3 py-1.5 text-sm text-gray-200 hover:bg-gray-600 disabled:opacity-50"
            >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {addLabel}
            </button>
            {hint && <p className="text-gray-400 text-xs">{hint}</p>}
        </fieldset>
    );
}

export default RowListEditor;

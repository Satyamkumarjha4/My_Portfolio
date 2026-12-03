import React from 'react';

interface Props {
    record?: object | null;
    // The fields the form above edits; everything else (except the id) is listed.
    edited: readonly string[];
}

// The fields no form edits yet. They are kept exactly as they are when the record is saved.
const ReadOnlyFields: React.FC<Props> = ({ record, edited }) => {
    const rest = Object.entries(record ?? {}).filter(([key]) => key !== 'id' && !edited.includes(key));
    if (rest.length === 0) return null;
    return (
        <details className="mt-4 rounded-lg border border-gray-700 p-3 text-sm text-gray-300" data-testid="read-only-fields">
            <summary className="cursor-pointer">Other fields (read-only, kept on save)</summary>
            <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words text-xs text-gray-400">
                {JSON.stringify(Object.fromEntries(rest), null, 2)}
            </pre>
        </details>
    );
};

export default ReadOnlyFields;

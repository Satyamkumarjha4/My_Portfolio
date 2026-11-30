import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { uploadImage, type UploadDir } from '../api';
import { getErrorMessage } from '../hooks';

// Shared form pieces for the admin modals.
export const inputClass =
    'w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500';
export const smallInputClass =
    'w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-indigo-500';

interface FieldProps {
    id: string;
    label: React.ReactNode;
    hint?: React.ReactNode;
    error?: string;
    children: React.ReactNode;
    className?: string;
}

export const Field: React.FC<FieldProps> = ({ id, label, hint, error, children, className }) => (
    <div className={className}>
        <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium text-white mb-2">
            {label}
        </label>
        {children}
        {hint && <p className="text-gray-400 text-xs mt-1">{hint}</p>}
        {error && <p className="text-red-400 text-sm mt-1" role="alert">{error}</p>}
    </div>
);

interface CounterProps {
    value: string;
    max: number;
}

// "123 / 160", turning red when over the limit.
export const Counter: React.FC<CounterProps> = ({ value, max }) => (
    <span className={`text-xs ${value.length > max ? 'text-red-400' : 'text-gray-400'}`}>
        {value.length} / {max}
    </span>
);

interface ImageFieldProps {
    id: string;
    value: string;
    onChange: (value: string) => void;
    dir: UploadDir;
    placeholder?: string;
    small?: boolean;
    error?: string;
}

// A path/URL text box with an "Upload image" button. The file lands in public/<dir>/ and is
// committed together with the record when the change is published.
export const ImageField: React.FC<ImageFieldProps> = ({ id, value, onChange, dir, placeholder, small, error }) => {
    const fileInput = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState('');

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setUploading(true);
        setUploadError('');
        try {
            onChange(await uploadImage(file, dir));
        } catch (err) {
            setUploadError(getErrorMessage(err, 'Upload failed'));
        } finally {
            setUploading(false);
        }
    };

    return (
        <div>
            <input
                id={id}
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder ?? `/${dir}/name.png or https://example.com/image.jpg`}
                className={small ? smallInputClass : inputClass}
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
                <span className="text-xs text-gray-400">PNG, JPG or WebP, up to 1 MB. Saved to public/{dir}/.</span>
            </div>
            {(uploadError || error) && <p className="text-red-400 text-sm mt-1" role="alert">{uploadError || error}</p>}
        </div>
    );
};

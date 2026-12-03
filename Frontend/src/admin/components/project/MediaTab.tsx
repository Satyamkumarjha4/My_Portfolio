import React from 'react';
import { ImageField, smallInputClass } from '../fields';
import RowListEditor from '../RowListEditor';
import { emptyFigure } from './projectForm';
import type { TabProps } from './types';

const MediaTab: React.FC<TabProps> = ({ form, errors, set }) => (
    <div className="space-y-4">
        <p className="text-sm text-gray-400">Extra pictures for the project page. Each needs alt text so screen readers can describe it. A row without an image is kept but not shown.</p>
        <RowListEditor
            label="Screenshots"
            rows={form.screenshots}
            onChange={(rows) => set('screenshots', rows)}
            newRow={emptyFigure}
            max={12}
            addLabel="Add screenshot"
            renderRow={(row, update, i) => (
                <div className="space-y-2">
                    <ImageField id={`shot-${i}`} value={row.src} onChange={(v) => update({ src: v })} dir="project_images" small />
                    <input type="text" aria-label={`Screenshot ${i + 1} alt text`} value={row.alt} onChange={(e) => update({ alt: e.target.value })} placeholder="Alt text (required)" maxLength={200} className={smallInputClass} />
                    <input type="text" aria-label={`Screenshot ${i + 1} caption`} value={row.caption} onChange={(e) => update({ caption: e.target.value })} placeholder="Caption (optional)" maxLength={200} className={smallInputClass} />
                </div>
            )}
        />
        {errors.screenshots && <p className="text-red-400 text-sm" role="alert">{errors.screenshots}</p>}
    </div>
);

export default MediaTab;

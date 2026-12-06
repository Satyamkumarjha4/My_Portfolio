import { useState } from 'react';
import { projectDoc, type SheetId } from '../../../content/files';
import type { Project } from '../../../content/schema';
import CaseFile from '../../../ui/components/casefile/CaseFile';
import { useReadme } from '../../../ui/hooks/useReadme';

// The public case file of the project being edited, built from the form as it is now (not saved
// yet). The sheets work as on the site; nothing opens a lightbox or a video.
export default function CaseFilePreview({ project }: { project: Project }) {
    const [sheet, setSheet] = useState<SheetId>('cover');
    const readme = useReadme(project.readme === false ? undefined : project.slug);
    return <CaseFile doc={projectDoc(project)} sheet={sheet} onSheet={setSheet} readme={readme} preview />;
}

// Form state for the project modal, and the two conversions between it and a stored project.
// Kept free of React so the round trip can be unit-tested against the real content.
import { SLUG_MAX, SLUG_PATTERN, slugify } from '../../../content/slug';
import type { PROJECT_STATUSES, PROJECT_TYPES } from '../../../content/enums';
import type { Project } from '../../types';

type Status = (typeof PROJECT_STATUSES)[number];
type ProjectType = (typeof PROJECT_TYPES)[number];

export interface FigureRow {
    src: string;
    alt: string;
    caption: string;
}

export interface ProjectForm {
    // Card
    title: string;
    slug: string;
    summary: string;
    description: string;
    techStack: string; // comma separated
    tags: string; // comma separated
    imageUrl: string;
    imageAlt: string;
    githubUrl: string;
    demoUrl: string;
    featured: boolean;
    sortOrder: string;
    // Case study
    role: string;
    periodLabel: string; // empty = the label is made from `period`
    teamSize: string;
    status: '' | Status;
    projectType: '' | ProjectType;
    problem: string;
    approach: string;
    architecture: FigureRow; // stored as `architectureImage`
    highlights: { text: string }[];
    stackDetails: { name: string; purpose: string }[];
    metrics: { value: string; label: string; context: string }[];
    challenges: string;
    learnings: string;
    // Media
    screenshots: FigureRow[];
    // README
    readmeMode: 'auto' | 'custom' | 'off';
    readmeRepo: string;
    readmePath: string;
    readmeRef: string;
}

export const emptyFigure = (): FigureRow => ({ src: '', alt: '', caption: '' });

export const emptyForm = (sortOrder = 1): ProjectForm => ({
    title: '',
    slug: '',
    summary: '',
    description: '',
    techStack: '',
    tags: '',
    imageUrl: '',
    imageAlt: '',
    githubUrl: '',
    demoUrl: '',
    featured: false,
    sortOrder: String(sortOrder),
    role: '',
    periodLabel: '',
    teamSize: '',
    status: '',
    projectType: '',
    problem: '',
    approach: '',
    architecture: emptyFigure(),
    highlights: [],
    stackDetails: [],
    metrics: [],
    challenges: '',
    learnings: '',
    screenshots: [],
    readmeMode: 'auto',
    readmeRepo: '',
    readmePath: '',
    readmeRef: '',
});

const list = (value: unknown) => (Array.isArray(value) ? value.join(', ') : typeof value === 'string' ? value : '');

export const toForm = (project: Project): ProjectForm => {
    const readme = project.readme;
    return {
        title: project.title ?? '',
        slug: project.slug ?? '',
        summary: project.summary ?? '',
        description: project.description ?? '',
        techStack: list(project.techStack),
        tags: list(project.tags),
        imageUrl: project.imageUrl ?? '',
        imageAlt: project.imageAlt ?? '',
        githubUrl: project.githubUrl ?? '',
        demoUrl: project.demoUrl ?? '',
        featured: project.featured ?? false,
        sortOrder: String(project.sortOrder ?? 0),
        role: project.role ?? '',
        periodLabel: project.periodLabel ?? '',
        teamSize: project.teamSize === undefined ? '' : String(project.teamSize),
        status: project.status ?? '',
        projectType: project.projectType ?? '',
        problem: project.problem ?? '',
        approach: project.approach ?? '',
        architecture: project.architectureImage
            ? { src: project.architectureImage.src, alt: project.architectureImage.alt, caption: project.architectureImage.caption ?? '' }
            : emptyFigure(),
        highlights: (project.highlights ?? []).map((text) => ({ text })),
        stackDetails: (project.stackDetails ?? []).map((r) => ({ name: r.name, purpose: r.purpose })),
        metrics: (project.metrics ?? []).map((r) => ({ value: r.value, label: r.label, context: r.context ?? '' })),
        challenges: project.challenges ?? '',
        learnings: project.learnings ?? '',
        screenshots: (project.screenshots ?? []).map((s) => ({ src: s.src ?? '', alt: s.alt, caption: s.caption ?? '' })),
        readmeMode: readme === false ? 'off' : readme ? 'custom' : 'auto',
        readmeRepo: readme ? readme.repo : '',
        readmePath: readme ? readme.path ?? '' : '',
        readmeRef: readme ? readme.ref ?? '' : '',
    };
};

const split = (value: string) => value.split(',').map((s) => s.trim()).filter(Boolean);
const trimmed = (value: string) => value.trim();
const blank = (...values: string[]) => values.every((v) => v.trim() === '');

const figure = (row: FigureRow) => ({ src: row.src.trim(), alt: row.alt.trim(), caption: row.caption.trim() });

// The record to send to the admin server (without `id`). Blank optional fields come out as
// '' / [] / undefined; the server drops them (content-store normalizeItem), so an untouched
// form of an existing project produces the record that is already stored.
export const toPayload = (form: ProjectForm): Record<string, unknown> => ({
    slug: trimmed(form.slug),
    title: trimmed(form.title),
    summary: trimmed(form.summary),
    description: trimmed(form.description),
    techStack: split(form.techStack),
    tags: split(form.tags),
    imageUrl: trimmed(form.imageUrl),
    imageAlt: trimmed(form.imageAlt),
    githubUrl: trimmed(form.githubUrl),
    demoUrl: trimmed(form.demoUrl),
    featured: form.featured || undefined,
    status: form.status || undefined,
    projectType: form.projectType || undefined,
    role: trimmed(form.role),
    periodLabel: trimmed(form.periodLabel),
    teamSize: form.teamSize.trim() === '' ? undefined : Number(form.teamSize),
    problem: trimmed(form.problem),
    approach: trimmed(form.approach),
    architectureImage: blank(form.architecture.src, form.architecture.alt, form.architecture.caption) ? undefined : figure(form.architecture),
    highlights: form.highlights.map((r) => r.text.trim()).filter(Boolean),
    stackDetails: form.stackDetails
        .filter((r) => !blank(r.name, r.purpose))
        .map((r) => ({ name: r.name.trim(), purpose: r.purpose.trim() })),
    metrics: form.metrics
        .filter((r) => !blank(r.value, r.label, r.context))
        .map((r) => ({ value: r.value.trim(), label: r.label.trim(), context: r.context.trim() })),
    challenges: trimmed(form.challenges),
    learnings: trimmed(form.learnings),
    screenshots: form.screenshots.filter((r) => !blank(r.src, r.alt, r.caption)).map(figure),
    readme:
        form.readmeMode === 'off'
            ? false
            : form.readmeMode === 'custom'
              ? { repo: trimmed(form.readmeRepo), path: trimmed(form.readmePath), ref: trimmed(form.readmeRef) }
              : undefined,
    sortOrder: Number(form.sortOrder),
});

const isHttpUrl = (value: string) => {
    try {
        const u = new URL(value);
        return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
        return false;
    }
};

// Which tab shows each error key, so the modal can jump to the first problem.
export const ERROR_TAB: Record<string, 'card' | 'case' | 'media' | 'readme'> = {
    title: 'card',
    slug: 'card',
    summary: 'card',
    description: 'card',
    imageUrl: 'card',
    githubUrl: 'card',
    demoUrl: 'card',
    sortOrder: 'card',
    teamSize: 'case',
    architecture: 'case',
    stackDetails: 'case',
    metrics: 'case',
    highlights: 'case',
    screenshots: 'media',
    readmeRepo: 'readme',
};

// Quick checks for instant feedback. The server's zod validation (shown in the publish
// dialog) is the authority.
export const validateForm = (form: ProjectForm, takenSlugs: readonly string[]): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (!form.title.trim()) errors.title = 'Project title is required';
    if (!form.description.trim()) errors.description = 'Project description is required';

    const slug = form.slug.trim();
    if (!slug) errors.slug = 'Slug is required';
    else if (slug.length < 3 || slug.length > SLUG_MAX || !SLUG_PATTERN.test(slug)) {
        errors.slug = `3 to ${SLUG_MAX} characters: lowercase letters, digits and single dashes`;
    } else if (takenSlugs.includes(slug)) errors.slug = `Another project already uses "${slug}"`;

    if (form.summary.trim().length > 160) errors.summary = 'Summary is longer than 160 characters';
    if (form.githubUrl.trim() && !isHttpUrl(form.githubUrl.trim())) errors.githubUrl = 'Please enter a valid GitHub URL';
    if (form.demoUrl.trim() && !isHttpUrl(form.demoUrl.trim())) errors.demoUrl = 'Please enter a valid demo URL';
    if (!form.imageUrl.trim()) errors.imageUrl = 'Please enter an image URL or upload one';

    const order = Number(form.sortOrder);
    if (form.sortOrder.trim() === '' || !Number.isInteger(order) || order < 0 || order > 10000) {
        errors.sortOrder = 'Order must be a whole number from 0 to 10000';
    }
    if (form.teamSize.trim() !== '') {
        const n = Number(form.teamSize);
        if (!Number.isInteger(n) || n < 1 || n > 50) errors.teamSize = 'Team size must be a whole number from 1 to 50';
    }

    const a = form.architecture;
    if (!blank(a.src, a.alt, a.caption) && (!a.src.trim() || !a.alt.trim())) errors.architecture = 'Architecture figure needs an image and alt text';
    if (form.stackDetails.some((r) => !blank(r.name, r.purpose) && (!r.name.trim() || !r.purpose.trim()))) {
        errors.stackDetails = 'Every stack row needs a name and a "used for" line';
    }
    if (form.metrics.some((r) => !blank(r.value, r.label, r.context) && (!r.value.trim() || !r.label.trim()))) {
        errors.metrics = 'Every metric needs a value and a label';
    }
    if (form.highlights.length > 8) errors.highlights = 'At most 8 highlights';
    if (form.screenshots.some((r) => !blank(r.src, r.alt, r.caption) && !r.alt.trim())) {
        errors.screenshots = 'Every screenshot needs alt text (for screen readers)';
    }
    if (form.readmeMode === 'custom' && !/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(form.readmeRepo.trim())) {
        errors.readmeRepo = 'Use owner/repo, for example Satyamkumarjha4/Car_Price_Predictor';
    }
    return errors;
};

// Blank values ('' / null / undefined / empty lists) removed, like the admin server does before
// it saves a record. Keeps false and 0.
const compact = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(compact);
    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value as Record<string, unknown>)
                .filter(([, v]) => !(v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0)))
                .map(([k, v]) => [k, compact(v)])
        );
    }
    return value;
};

// The record an update sends: the form's fields over the stored record, so the fields no form
// edits yet survive. A cleared form field is '' / undefined here and so replaces the old value.
export const toItem = (form: ProjectForm, existing: Project): Record<string, unknown> => ({
    ...existing,
    ...toPayload(form),
    id: existing.id,
});

// What the project page would show for the form as it is now (the admin's Preview tab). Only
// meant for display: it is not validated, and missing required text stays empty.
export const formToProject = (form: ProjectForm, id = 'preview', existing?: Project | null): Project => {
    const edited = toPayload(form);
    const kept = Object.fromEntries(Object.entries(existing ?? {}).filter(([key]) => !(key in edited)));
    const payload = compact(edited) as Record<string, unknown>;
    const team = Number(form.teamSize);
    if (!Number.isInteger(team) || team < 1) delete payload.teamSize;
    return {
        id,
        slug: slugify(form.title) || 'preview',
        title: '',
        description: '',
        techStack: [],
        tags: [],
        imageUrl: '',
        ...kept,
        ...payload,
    } as unknown as Project;
};

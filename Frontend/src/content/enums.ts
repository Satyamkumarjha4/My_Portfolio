// Kept apart from schema.ts so browser code (sort rules, types) can use the enum
// lists without pulling zod into the bundle.

// Declaration order matters: the tech stack is sorted by position in this list.
export const TECH_CATEGORIES = ['Languages', 'AI / agents', 'ML / vision', 'Backend', 'Data', 'Frontend', 'Automation and deploy', 'Also familiar'] as const;

export const TIMELINE_TYPES = ['EDUCATION', 'HACKATHON', 'WORK'] as const;

export const PROJECT_STATUSES = ['live', 'completed', 'in-progress', 'archived'] as const;

export const PROJECT_TYPES = ['personal', 'academic', 'hackathon', 'internship', 'freelance', 'open-source'] as const;

export const ACHIEVEMENT_CATEGORIES = ['certification', 'hackathon', 'award', 'other'] as const;

// v3 content (see docs/v3/MAPPING.md)
export const PROJECT_TIERS = ['major', 'learning'] as const;

export const CASE_STATUSES = ['active', 'solved', 'learning'] as const;

export const LINK_KINDS = ['repo', 'live', 'store', 'other'] as const;

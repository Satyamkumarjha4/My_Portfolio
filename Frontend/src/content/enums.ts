// Kept apart from schema.ts so browser code (sort rules, types) can use the enum
// lists without pulling zod into the bundle.

// Declaration order matters: the tech stack is sorted by position in this list.
export const TECH_CATEGORIES = ['Languages', 'Frontend', 'Python_Frameworks', 'Databases', 'Data_Science', 'Tools'] as const;

export const TIMELINE_TYPES = ['EDUCATION', 'HACKATHON', 'WORK'] as const;

export const PROJECT_STATUSES = ['live', 'completed', 'in-progress', 'archived'] as const;

export const PROJECT_TYPES = ['personal', 'academic', 'hackathon', 'internship', 'freelance', 'open-source'] as const;

export const ACHIEVEMENT_CATEGORIES = ['certification', 'hackathon', 'award', 'other'] as const;

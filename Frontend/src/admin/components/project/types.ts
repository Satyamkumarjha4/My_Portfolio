import type { ProjectForm } from './projectForm';

export interface TabProps {
    form: ProjectForm;
    errors: Record<string, string>;
    set: <K extends keyof ProjectForm>(key: K, value: ProjectForm[K]) => void;
}

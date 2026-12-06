import { createContext } from 'react';
import type { ContentName } from '../../content/schema';
import type { Json, Obj, Path } from './schemaForm';

export interface EditorContext {
  name: ContentName;
  // The record being edited, as it is now, and as it was loaded (so a value that was absent stays absent).
  record: Obj;
  original: Obj | null;
  problems: Map<string, string[]>;
  // The toolkit's names, offered in the lists that tie a stop to its skills.
  skills: string[];
  set: (path: Path, value: Json) => void;
}

export const Ctx = createContext<EditorContext | null>(null);

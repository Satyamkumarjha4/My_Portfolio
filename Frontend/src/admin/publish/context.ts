import { createContext, useContext } from 'react';
import type { PublishInput } from '../api';

// Opens the publish dialog for one change. Resolves true once the change was published
// (committed and pushed), false if the user cancelled or it failed.
export type PublishFn = (input: PublishInput) => Promise<boolean>;

export const PublishContext = createContext<PublishFn | null>(null);

export const usePublish = (): PublishFn => {
    const publish = useContext(PublishContext);
    if (!publish) throw new Error('usePublish must be used inside <PublishProvider>');
    return publish;
};

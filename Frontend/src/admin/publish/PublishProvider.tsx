import React, { useCallback, useRef, useState } from 'react';
import type { PublishInput } from '../api';
import { PublishContext, type PublishFn } from './context';
import PublishDialog from './PublishDialog';

interface Pending {
    input: PublishInput;
    resolve: (published: boolean) => void;
}

const PublishProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [pending, setPending] = useState<Pending | null>(null);
    const busy = useRef(false);

    const publish: PublishFn = useCallback(
        (input) =>
            new Promise<boolean>((resolve) => {
                if (busy.current) {
                    resolve(false);
                    return;
                }
                busy.current = true;
                setPending({ input, resolve });
            }),
        []
    );

    const finish = (published: boolean) => {
        pending?.resolve(published);
        busy.current = false;
        setPending(null);
    };

    return (
        <PublishContext.Provider value={publish}>
            {children}
            {pending && <PublishDialog input={pending.input} onDone={finish} />}
        </PublishContext.Provider>
    );
};

export default PublishProvider;

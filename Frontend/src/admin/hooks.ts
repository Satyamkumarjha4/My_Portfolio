import { useCallback, useEffect, useState } from 'react';
import { adminApi } from './api';
import { usePublish } from './publish/context';
import type { ContentName } from '../content/schema';

// Shared list/refresh/select/delete behaviour for the admin tables. Reads the JSON file via
// the local dev API. Writes (create/update/delete) go through the publish dialog, one
// confirmed change per commit.
export function useAdminResource<T extends { id: string }>(name: ContentName) {
    const publish = usePublish();
    const [items, setItems] = useState<T[]>([]);
    const [selected, setSelected] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchItems = useCallback(async () => {
        // `loading` is only true for the initial load (it starts true). Re-fetches after a
        // publish keep the table mounted, so focus can return to the button that opened a modal.
        try {
            const res = await adminApi.get<{ items: T[] }>(`/content/${name}`);
            setItems(res.items);
            // Drop selections of rows that no longer exist.
            setSelected(prev => prev.filter(id => res.items.some(i => i.id === id)));
        } catch (err) {
            setError(getErrorMessage(err, 'Could not load data. Is the dev server running?'));
        } finally {
            setLoading(false);
        }
    }, [name]);

    useEffect(() => {
        fetchItems();
    }, [fetchItems]);

    const refreshData = async () => {
        setIsRefreshing(true);
        await fetchItems();
        setTimeout(() => setIsRefreshing(false), 500);
    };

    const handleCheckbox = (id: string) => {
        setSelected(prev => (prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]));
    };

    const toggleAll = (visibleIds: string[]) => {
        setSelected(selected.length === visibleIds.length ? [] : visibleIds);
    };

    // One item per commit: deleting is only offered for exactly one selected row, and the
    // publish dialog shows what will be removed before anything is written.
    const handleDelete = async () => {
        setError(null);
        if (selected.length !== 1) return;
        const ok = await publish({ name, action: 'delete', id: selected[0] });
        if (ok) setSelected([]);
        await fetchItems();
    };

    const clearError = () => setError(null);

    return { items, selected, setSelected, loading, isRefreshing, error, clearError, fetchItems, refreshData, handleCheckbox, toggleAll, handleDelete };
}

// Extracts a human readable message from an API error without using `any`.
export function getErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
    const data = (err as { response?: { data?: { error?: string } } })?.response?.data;
    return data?.error || (err instanceof Error && err.message) || fallback;
}

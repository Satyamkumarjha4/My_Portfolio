// The v3 editor: every field of a content file, read from its schema (schemaForm.ts). The records on
// the left, the form on the right; the form checks each field as it is typed, the way the build will,
// and "Publish" opens the same dialog as the tables (a preview of the change, the server's checks
// including the content guard, then one commit). "View on the site" opens the page the record is on,
// in this dev server, which shows a published change at once.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ContentName } from '../../content/schema';
import { isContentName } from '../../content/validate';
import { adminApi } from '../api';
import { getErrorMessage } from '../hooks';
import { usePublish } from '../publish/context';
import { Ctx, type EditorContext } from './context';
import { ObjectFields } from './SchemaField';
import { blankFor, EDITABLE, pageOf, problemsOf, prune, recordSchema, setAt, SITE_GROUPS, titleOf, type Json, type Obj, type Path } from './schemaForm';

const button = 'rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-40';

const RecordEditor: React.FC = () => {
  const { name: raw = '' } = useParams();
  if (!isContentName(raw) || !EDITABLE.some((e) => e.name === raw)) {
    return (
      <p className="p-8 text-gray-200">
        Nothing to edit here. <Link to="/admin" className="text-indigo-300 underline">Back to the dashboard</Link>
      </p>
    );
  }
  return <Editor key={raw} name={raw} />;
};

const Editor: React.FC<{ name: ContentName }> = ({ name }) => {
  const publish = usePublish();
  const info = EDITABLE.find((e) => e.name === name)!;
  const schema = useMemo(() => recordSchema(name), [name]);
  const [items, setItems] = useState<Obj[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<Obj | null>(null);
  const [skills, setSkills] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (keep?: string | null) => {
      try {
        const res = await adminApi.get<{ items: Obj[] }>(`/content/${name}`);
        setItems(res.items);
        const pick = res.items.find((i) => i.id === keep) ?? (name === 'site' ? res.items[0] : null);
        setSelected(pick ? String(pick.id) : null);
        setDraft(pick ? structuredClone(pick) : null);
      } catch (err) {
        setError(getErrorMessage(err, 'Could not load the content. Is the dev server running?'));
      } finally {
        setLoading(false);
      }
    },
    [name]
  );

  useEffect(() => {
    void load();
    adminApi
      .get<{ items: { name: string }[] }>('/content/techStacks')
      .then((r) => setSkills(r.items.map((s) => s.name)))
      .catch(() => setSkills([]));
  }, [load]);

  const original = useMemo(() => items.find((i) => i.id === selected) ?? null, [items, selected]);
  const problems = useMemo(() => (draft ? problemsOf(name, draft) : new Map<string, string[]>()), [name, draft]);
  const changed = useMemo(() => !!draft && JSON.stringify(prune(draft)) !== JSON.stringify(original), [draft, original]);

  const ctx: EditorContext | null = draft
    ? { name, record: draft, original, problems, skills, set: (path: Path, value: Json) => setDraft((d) => setAt(d, path, value) as Obj) }
    : null;

  const choose = (id: string | null) => {
    if (changed && !window.confirm('Leave this record? Its changes are not published.')) return;
    setNotice('');
    setSelected(id);
    const item = items.find((i) => i.id === id);
    setDraft(item ? structuredClone(item) : null);
  };

  const startNew = () => {
    if (changed && !window.confirm('Leave this record? Its changes are not published.')) return;
    setNotice('');
    setSelected('(new)');
    setDraft({ ...(blankFor(schema) as Obj), id: '(new)' });
  };

  const isNew = selected === '(new)';

  const submit = async () => {
    if (!draft) return;
    setError('');
    const item = prune(draft) as Obj;
    const ok = await publish(isNew ? { name, action: 'create', item: { ...item, id: undefined } } : { name, action: 'update', item });
    if (ok) {
      setNotice('Published. The local site shows it now; the status strip follows the deploy.');
      await load(isNew ? null : selected);
    }
  };

  const remove = async () => {
    if (!original || name === 'site') return;
    if (await publish({ name, action: 'delete', id: String(original.id) })) {
      setNotice('Deleted.');
      await load(null);
    }
  };

  const problemCount = [...problems.values()].reduce((n, l) => n + l.length, 0);
  const page = draft ? pageOf(name, draft) : '/';

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100">
      <header className="border-b border-gray-800 px-6 py-4">
        <Link to="/admin" className="text-sm text-indigo-300 hover:underline">
          ← Dashboard
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-white">{info.title}</h1>
        <p className="text-sm text-gray-400">{info.description}</p>
      </header>

      {error && (
        <p role="alert" className="mx-6 mt-4 whitespace-pre-line rounded-lg border border-red-500/50 bg-red-900/30 p-3 text-sm text-red-200">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-6 p-6 lg:flex-row">
        {name !== 'site' && (
          <nav aria-label="Records" className="lg:w-72 lg:shrink-0">
            <button type="button" className={`${button} mb-3 w-full bg-indigo-600 text-white hover:bg-indigo-500`} onClick={startNew}>
              New
            </button>
            <ul className="max-h-[70vh] overflow-auto rounded-lg border border-gray-800">
              {items.map((item) => (
                <li key={String(item.id)}>
                  <button
                    type="button"
                    aria-current={item.id === selected ? 'true' : undefined}
                    onClick={() => choose(String(item.id))}
                    className="w-full border-b border-gray-800 px-3 py-2 text-left text-sm hover:bg-gray-800 aria-[current=true]:bg-indigo-900/60"
                  >
                    {titleOf(name, item)}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <main className="min-w-0 flex-1">
          {loading && <p>Loading…</p>}
          {!loading && !ctx && <p className="text-gray-400">Choose a record, or make a new one.</p>}
          {ctx && (
            <Ctx.Provider value={ctx}>
              <form
                aria-label={`Edit ${titleOf(name, ctx.record)}`}
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                <div className="sticky top-0 z-10 -mx-2 mb-4 flex flex-wrap items-center gap-3 border-b border-gray-800 bg-gray-900/95 px-2 py-3">
                  <button type="submit" disabled={!changed || problemCount > 0} className={`${button} bg-emerald-600 text-white hover:bg-emerald-500`}>
                    Publish…
                  </button>
                  <button type="button" disabled={!changed} className={`${button} bg-gray-700 hover:bg-gray-600`} onClick={() => setDraft(original ? structuredClone(original) : null)}>
                    Discard changes
                  </button>
                  {!isNew && (
                    <a href={page} target="_blank" rel="noreferrer" className="text-sm text-indigo-300 underline">
                      View on the site ↗
                    </a>
                  )}
                  {name !== 'site' && !isNew && (
                    <button type="button" className={`${button} ml-auto bg-red-900/60 text-red-100 hover:bg-red-800`} onClick={remove}>
                      Delete…
                    </button>
                  )}
                  <p className="basis-full text-sm" aria-live="polite">
                    {problemCount > 0 ? (
                      <span className="text-red-300">
                        {problemCount} problem{problemCount === 1 ? '' : 's'} to fix before publishing (shown under the fields).
                      </span>
                    ) : changed ? (
                      <span className="text-amber-200">Changes not published yet.</span>
                    ) : (
                      <span className="text-gray-400">{notice || 'No changes.'}</span>
                    )}
                  </p>
                </div>

                {name === 'site' ? (
                  SITE_GROUPS.map((g) => (
                    <section key={g.title} className="mb-6">
                      <h2 className="mb-3 text-lg font-semibold text-white">{g.title}</h2>
                      <ObjectFields schema={schema} path={[]} keys={g.keys} />
                    </section>
                  ))
                ) : (
                  <ObjectFields schema={schema} path={[]} />
                )}
              </form>
            </Ctx.Provider>
          )}
        </main>
      </div>
    </div>
  );
};

export default RecordEditor;

// One field of the schema-driven editor, of any kind, and the fields inside it (an object's, a list's
// rows). What a field is comes from the record's schema (schemaForm.ts); its problems come from the
// same schema, shown under it as they appear.
import React, { useContext, useId, useRef, useState } from 'react';
import { Ctx, type EditorContext } from './context';
import { uploadPhoto, uploadResume, type PhotoKind } from '../api';
import { getErrorMessage } from '../hooks';
import {
  blankFor,
  fieldInfo,
  getAt,
  IMAGE_FIELDS,
  labelOf,
  OPTIONAL_HINT,
  pathKey,
  SKILL_LISTS,
  variantOf,
  type Json,
  type JsonSchema,
  type Obj,
  type Path,
} from './schemaForm';

const useEditor = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('SchemaField needs an editor context');
  return ctx;
};

const input =
  'w-full rounded-lg border border-gray-600 bg-gray-700 px-3 py-2 text-sm text-white placeholder-gray-400 focus:border-indigo-400 focus:outline-none aria-[invalid=true]:border-red-400';
const smallButton = 'rounded-md bg-gray-700 px-2.5 py-1 text-xs text-gray-100 hover:bg-gray-600 disabled:opacity-40';

const idOf = (path: Path) => `field-${pathKey(path).replace(/[^\w-]+/g, '-')}`;

const Problems: React.FC<{ path: Path; id?: string }> = ({ path, id }) => {
  const list = useEditor().problems.get(pathKey(path));
  if (!list?.length) return null;
  return (
    <p id={id} className="mt-1 text-sm text-red-300" role="alert">
      {list.join(' · ')}
    </p>
  );
};

const Shell: React.FC<{ path: Path; label: string; hint?: React.ReactNode; children: React.ReactNode; htmlFor?: string }> = ({ path, label, hint, children, htmlFor }) => (
  <div className="mb-4">
    <label htmlFor={htmlFor ?? idOf(path)} className="mb-1.5 block text-sm font-medium text-gray-100">
      {label}
    </label>
    {children}
    {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    <Problems path={path} id={`${idOf(path)}-problems`} />
  </div>
);

// A value left empty: absent when it was absent (or is optional), null when it was null or must be there.
const emptyValue = (ctx: EditorContext, path: Path, required: boolean, nullable: boolean): Json => {
  if (getAt(ctx.original, path) === null) return null;
  if (required) return nullable ? null : '';
  return undefined;
};

const Upload: React.FC<{ label: string; accept: string; onFile: (file: File) => Promise<void>; disabled?: boolean; note?: string }> = ({ label, accept, onFile, disabled, note }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = useId();
  return (
    <div className="mt-2">
      <input
        ref={ref}
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        aria-label={label}
        tabIndex={-1}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setBusy(true);
          setError('');
          try {
            await onFile(file);
          } catch (err) {
            setError(getErrorMessage(err, 'Upload failed'));
          } finally {
            setBusy(false);
          }
        }}
      />
      <button type="button" className={smallButton} disabled={disabled || busy} onClick={() => ref.current?.click()}>
        {busy ? 'Uploading…' : label}
      </button>
      {note && <span className="ml-3 text-xs text-gray-400">{note}</span>}
      {error && (
        <p className="mt-1 whitespace-pre-line text-sm text-red-300" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

const Thumb: React.FC<{ src: unknown }> = ({ src }) =>
  typeof src === 'string' && src ? <img src={src} alt="" className="mt-2 h-24 w-auto rounded border border-gray-600 object-cover" /> : null;

interface Props {
  schema: JsonSchema;
  path: Path;
  required: boolean;
}

export const SchemaField: React.FC<Props> = ({ schema, path, required }) => {
  const ctx = useEditor();
  const value = getAt(ctx.record, path);
  const key = path[path.length - 1];
  const label = labelOf(key);
  const { kind, nullable } = fieldInfo(schema);
  const id = idOf(path);
  const invalid = ctx.problems.has(pathKey(path));
  const aria = { id, 'aria-invalid': invalid, 'aria-describedby': invalid ? `${id}-problems` : undefined };

  switch (kind.kind) {
    case 'constant':
      return null;

    case 'text': {
      const text = typeof value === 'string' ? value : '';
      const onText = (v: string) => ctx.set(path, v === '' ? emptyValue(ctx, path, required, nullable) : v);
      const counter = kind.max ? `${text.length} / ${kind.max}` : undefined;
      // An optional field is saved empty (left out), and the site shows nothing for it: no "." needed.
      const optional = !required || nullable;
      const hint = [optional && OPTIONAL_HINT, counter].filter(Boolean).join(' · ') || undefined;
      // The résumé: a link, or the uploaded PDF at its fixed path.
      if (key === 'resumeUrl') {
        return (
          <Shell path={path} label={label} hint="A link to the file (Google Drive, …), or upload a PDF: it is saved without its metadata at /resume.pdf, so the link never changes.">
            <input {...aria} className={input} value={text} onChange={(e) => onText(e.target.value)} />
            <Upload
              label="Upload résumé PDF"
              accept="application/pdf"
              note="PDF, up to 3 MB. Its text is checked: no phone number."
              onFile={async (file) => ctx.set(path, (await uploadResume(file)).path)}
            />
          </Shell>
        );
      }
      // A picture of a project or an achievement: a /path or a URL, with an upload.
      if (IMAGE_FIELDS.has(String(key)) && !inHomePhoto(path)) {
        const folder = typeof ctx.record.slug === 'string' ? ctx.record.slug : '';
        const photoKind: PhotoKind = ctx.name === 'achievements' ? 'achievement' : 'case';
        const needsSlug = photoKind === 'case' && !folder;
        return (
          <Shell path={path} label={label} hint={optional ? OPTIONAL_HINT : undefined}>
            <input {...aria} className={input} value={text} onChange={(e) => onText(e.target.value)} placeholder="/project_images/… or https://…" />
            <Thumb src={text} />
            <Upload
              label="Upload picture"
              accept="image/png,image/jpeg,image/webp"
              disabled={needsSlug}
              note={needsSlug ? 'Set the slug first: pictures go in its folder.' : 'PNG, JPEG or WebP, up to 15 MB. Made into WebP, without metadata.'}
              onFile={async (file) => ctx.set(path, (await uploadPhoto(file, photoKind, folder || undefined)).src)}
            />
          </Shell>
        );
      }
      return (
        <Shell path={path} label={label} hint={hint}>
          {kind.long ? (
            <textarea {...aria} className={`${input} min-h-24`} rows={4} value={text} onChange={(e) => onText(e.target.value)} />
          ) : (
            <input {...aria} className={input} value={text} onChange={(e) => onText(e.target.value)} />
          )}
        </Shell>
      );
    }

    case 'month': {
      const text = typeof value === 'string' ? value : '';
      // A period's end that may be open: empty means "still going".
      return (
        <Shell path={path} label={label} hint={nullable ? 'Empty: still going.' : 'YYYY-MM'}>
          <input {...aria} type="month" className={`${input} max-w-xs`} value={text} onChange={(e) => ctx.set(path, e.target.value === '' ? emptyValue(ctx, path, required, nullable) : e.target.value)} />
        </Shell>
      );
    }

    case 'enum':
      return (
        <Shell path={path} label={label}>
          <select {...aria} className={`${input} max-w-xs`} value={value === undefined || value === null ? '' : String(value)} onChange={(e) => ctx.set(path, e.target.value === '' ? undefined : e.target.value)}>
            {!required && <option value="">(none)</option>}
            {kind.options.map((o) => (
              <option key={String(o)} value={String(o)}>
                {String(o)}
              </option>
            ))}
          </select>
        </Shell>
      );

    case 'number':
      return (
        <Shell path={path} label={label}>
          <input
            {...aria}
            type="number"
            className={`${input} max-w-[10rem]`}
            min={kind.min}
            max={kind.max}
            step={kind.integer ? 1 : 'any'}
            value={typeof value === 'number' ? value : ''}
            onChange={(e) => ctx.set(path, e.target.value === '' ? emptyValue(ctx, path, required, false) ?? undefined : Number(e.target.value))}
          />
        </Shell>
      );

    case 'boolean':
      return (
        <div className="mb-4">
          <label className="inline-flex items-center gap-2 text-sm text-gray-100">
            <input
              {...aria}
              type="checkbox"
              className="size-4 accent-indigo-500"
              checked={value === true}
              onChange={(e) => ctx.set(path, e.target.checked ? true : getAt(ctx.original, path) === false || required ? false : undefined)}
            />
            {label}
          </label>
          <Problems path={path} />
        </div>
      );

    case 'stringList':
      return <StringList path={path} label={label} max={kind.max} skills={SKILL_LISTS.has(String(key))} />;

    case 'objectList':
      return <ObjectList path={path} label={label} item={kind.item} max={kind.max} />;

    case 'object': {
      const present = value !== undefined && value !== null;
      if (!present && !required) {
        return (
          <div className="mb-4">
            <span className="mr-3 text-sm font-medium text-gray-100">{label}</span>
            <button type="button" className={smallButton} onClick={() => ctx.set(path, blankFor(kind.schema))}>
              Add {label.toLowerCase()}
            </button>
          </div>
        );
      }
      return (
        <fieldset className="mb-4 rounded-lg border border-gray-700 p-4">
          <legend className="px-1 text-sm font-semibold text-gray-100">
            {label}
            {!required && (
              <button type="button" className={`${smallButton} ml-3`} onClick={() => ctx.set(path, undefined)}>
                Remove
              </button>
            )}
          </legend>
          {isPhotoObject(kind.schema) && <PhotoUpload path={path} schema={kind.schema} />}
          <ObjectFields schema={kind.schema} path={path} />
          <Problems path={path} />
        </fieldset>
      );
    }

    case 'offOrObject': {
      const mode = value === false ? 'off' : value && typeof value === 'object' ? 'custom' : 'auto';
      return (
        <fieldset className="mb-4 rounded-lg border border-gray-700 p-4">
          <legend className="px-1 text-sm font-semibold text-gray-100">{label}</legend>
          <select
            className={`${input} mb-3 max-w-xs`}
            aria-label={`${label}: which`}
            value={mode}
            onChange={(e) => ctx.set(path, e.target.value === 'off' ? false : e.target.value === 'custom' ? blankFor(kind.schema) : undefined)}
          >
            <option value="auto">Automatic</option>
            <option value="off">None</option>
            <option value="custom">Set by hand</option>
          </select>
          {mode === 'custom' && <ObjectFields schema={kind.schema} path={path} />}
          <Problems path={path} />
        </fieldset>
      );
    }

    case 'variant': {
      const at = variantOf(kind.options, value);
      const chosen = kind.options[at];
      const names = kind.options.map((s, i) => String(Object.values(s.properties ?? {}).find((p) => p.const !== undefined)?.const ?? (i === 0 ? 'link' : `kind ${i + 1}`)));
      return (
        <div className="mb-2">
          <select className={`${input} mb-3 max-w-xs`} aria-label={`${label}: kind`} value={at} onChange={(e) => ctx.set(path, blankFor(kind.options[Number(e.target.value)]))}>
            {names.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
          <ObjectFields schema={chosen} path={path} />
        </div>
      );
    }

    default:
      return (
        <Shell path={path} label={label} hint="Edit this one as JSON.">
          <JsonInput path={path} />
        </Shell>
      );
  }
};

// A photo of the home page is an object with `src` and `small` (uploaded together by PhotoUpload).
const isPhotoObject = (schema: JsonSchema) => !!(schema.properties?.src && schema.properties?.small);
// Its `src` and `small` are plain paths in its form: the upload is the photo's own.
const inHomePhoto = (path: Path) => {
  const parent = path.slice(0, -1);
  return (parent[0] === 'photos' && parent.length === 2) || (parent[0] === 'terminus' && parent[1] === 'photo');
};

export const ObjectFields: React.FC<{ schema: JsonSchema; path: Path; keys?: string[] }> = ({ schema, path, keys }) => (
  <>
    {(keys ?? Object.keys(schema.properties ?? {})).map((k) =>
      k === 'id' && !path.length ? null : <SchemaField key={k} schema={schema.properties![k]} path={[...path, k]} required={(schema.required ?? []).includes(k)} />
    )}
  </>
);

// A photo of the home page (the hero's, the terminus's): uploaded, made into the site's sizes without
// its metadata; its size and bottom-edge colour come with it.
const PhotoUpload: React.FC<{ path: Path; schema: JsonSchema }> = ({ path, schema }) => {
  const ctx = useEditor();
  const value = (getAt(ctx.record, path) ?? {}) as Obj;
  const kind: PhotoKind = path[0] === 'terminus' ? 'terminus' : 'hero';
  return (
    <div className="mb-4">
      <Thumb src={value.small ?? value.src} />
      <Upload
        label={value.src ? 'Replace photo' : 'Upload photo'}
        accept="image/png,image/jpeg,image/webp"
        note={kind === 'hero' ? 'Cut to 15:16 around the face, 1200 and 600 wide. No metadata is kept.' : 'The whole picture, 1920 and 960 wide. No metadata is kept.'}
        onFile={async (file) => {
          const res = await uploadPhoto(file, kind);
          let next: Obj = { ...value, src: res.src, small: res.small ?? res.src };
          for (const k of ['width', 'height', 'edge'] as const) if (schema.properties?.[k] && res[k] !== undefined) next = { ...next, [k]: res[k] as Json };
          ctx.set(path, next);
        }}
      />
    </div>
  );
};

const Mover: React.FC<{ index: number; count: number; onMove: (to: number) => void; onRemove: () => void; what: string }> = ({ index, count, onMove, onRemove, what }) => (
  <span className="ml-auto inline-flex gap-1">
    <button type="button" className={smallButton} disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Move ${what} up`}>
      ↑
    </button>
    <button type="button" className={smallButton} disabled={index === count - 1} onClick={() => onMove(index + 1)} aria-label={`Move ${what} down`}>
      ↓
    </button>
    <button type="button" className={`${smallButton} text-red-200`} onClick={onRemove} aria-label={`Remove ${what}`}>
      Remove
    </button>
  </span>
);

const moved = <T,>(list: T[], from: number, to: number) => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

const StringList: React.FC<{ path: Path; label: string; max?: number; skills: boolean }> = ({ path, label, max, skills }) => {
  const ctx = useEditor();
  const list = (getAt(ctx.record, path) as string[] | undefined) ?? [];
  const listId = useId();
  const unknown = skills && ctx.skills.length ? list.filter((s) => s.trim() && !ctx.skills.includes(s.trim())) : [];
  return (
    <fieldset className="mb-4">
      <legend className="mb-1.5 text-sm font-medium text-gray-100">{label}</legend>
      {skills && (
        <datalist id={listId}>
          {ctx.skills.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
      {list.map((item, i) => (
        <div key={i} className="mb-1.5 flex items-center gap-2">
          <input
            className={input}
            aria-label={`${label} ${i + 1}`}
            list={skills ? listId : undefined}
            aria-invalid={ctx.problems.has(pathKey([...path, i]))}
            value={item}
            onChange={(e) => ctx.set([...path, i], e.target.value)}
          />
          <Mover index={i} count={list.length} what={`${label} ${i + 1}`} onMove={(to) => ctx.set(path, moved(list, i, to))} onRemove={() => ctx.set(path, list.filter((_, j) => j !== i))} />
        </div>
      ))}
      <button type="button" className={smallButton} disabled={max !== undefined && list.length >= max} onClick={() => ctx.set(path, [...list, ''])}>
        Add to {label.toLowerCase()}
      </button>
      {unknown.length > 0 && <p className="mt-1 text-xs text-amber-300">Not in the toolkit (so not tied to a skill): {unknown.join(', ')}</p>}
      {list.map((_, i) => (
        <Problems key={i} path={[...path, i]} />
      ))}
      <Problems path={path} />
    </fieldset>
  );
};

const ObjectList: React.FC<{ path: Path; label: string; item: JsonSchema; max?: number }> = ({ path, label, item, max }) => {
  const ctx = useEditor();
  const list = (getAt(ctx.record, path) as Json[] | undefined) ?? [];
  const singular = label.replace(/\s*\(.*\)$/, '').replace(/s$/, '');
  const itemObject = fieldInfo(item).kind.kind === 'object';
  return (
    <fieldset className="mb-4 rounded-lg border border-gray-700 p-4">
      <legend className="px-1 text-sm font-semibold text-gray-100">{label}</legend>
      {list.map((_, i) => (
        <div key={i} className="mb-3 rounded-md border border-gray-700/70 bg-gray-800/60 p-3">
          <div className="mb-2 flex items-center text-xs text-gray-300">
            <span>
              {singular} {i + 1}
            </span>
            <Mover index={i} count={list.length} what={`${singular} ${i + 1}`} onMove={(to) => ctx.set(path, moved(list, i, to))} onRemove={() => ctx.set(path, list.filter((_, j) => j !== i))} />
          </div>
          {itemObject ? (
            <>
              {isPhotoObject(item) && <PhotoUpload path={[...path, i]} schema={item} />}
              <ObjectFields schema={item} path={[...path, i]} />
              <Problems path={[...path, i]} />
            </>
          ) : (
            <SchemaField schema={item} path={[...path, i]} required />
          )}
        </div>
      ))}
      <button type="button" className={smallButton} disabled={max !== undefined && list.length >= max} onClick={() => ctx.set(path, [...list, blankFor(item)])}>
        Add to {singular.toLowerCase()}
      </button>
      <Problems path={path} />
    </fieldset>
  );
};

// The last resort, for a shape the form does not know: the value as JSON.
const JsonInput: React.FC<{ path: Path }> = ({ path }) => {
  const ctx = useEditor();
  const [text, setText] = useState(() => JSON.stringify(getAt(ctx.record, path) ?? null, null, 2));
  const [bad, setBad] = useState(false);
  return (
    <textarea
      id={idOf(path)}
      className={`${input} min-h-32 font-mono`}
      value={text}
      aria-invalid={bad}
      onChange={(e) => {
        setText(e.target.value);
        try {
          ctx.set(path, JSON.parse(e.target.value) as Json);
          setBad(false);
        } catch {
          setBad(true);
        }
      }}
    />
  );
};

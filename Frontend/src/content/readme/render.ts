// README markdown -> sanitised HTML. Runs at build time only (scripts/readmes.mjs and the tests);
// it must never be imported by code under src/ui, or the whole pipeline would ship to the
// browser (scripts/check-bundle-size.mjs and a test guard against that). Node loads this file
// directly via type stripping: keep it to erasable TypeScript, ".ts" on relative imports.
//
//   remark-parse, remark-gfm        markdown, tables, task lists, strikethrough, autolinks
//   remark-rehype + rehype-raw      to HTML, INCLUDING raw HTML written in the README
//   rewriteUrls (own)               relative links and images -> github.com / raw.githubusercontent.com
//   tidy (own)                      drop the leading title, demote headings under the page's h2
//   rehype-slug                     heading ids
//   rehype-sanitize                 allowlist; ids get the prefix "readme-" so they cannot take the
//                                   page's own ids (#features, #projects ...)
//   rehype-highlight                syntax highlighting as hljs-* classes (after sanitising, so
//                                   its own markup is not stripped; its input is already clean)
//   rehype-stringify                HTML string
import { unified, type Plugin } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSlug from 'rehype-slug';
import rehypeSanitize, { defaultSchema, type Options as SanitizeOptions } from 'rehype-sanitize';
import rehypeHighlight from 'rehype-highlight';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';
import type { Element, Root, RootContent } from 'hast';

// Limits: a README over 100 kB of markdown, or rendering to over 150 kB of HTML, is not shown
// (the page links to it on GitHub instead).
export const MAX_MARKDOWN_BYTES = 100_000;
export const MAX_HTML_BYTES = 150_000;

// Prefix for every id and anchor name in a README.
export const ID_PREFIX = 'readme-';

export interface RenderContext {
  owner: string;
  repo: string;
  // Branch, tag or commit the README was read from (used to build file URLs).
  ref: string;
  // Folder of the README inside the repository, '' for the root.
  dir: string;
  // Titles a README starts with that are not worth repeating: the repository and project names.
  names?: string[];
}

export interface Heading {
  id: string;
  text: string;
  depth: number;
}

export interface RenderResult {
  html: string;
  headings: Heading[];
  // Characters of visible text, after the leading title was removed.
  textLength: number;
}

// ---- helpers ---------------------------------------------------------------------------

const textOf = (node: Root | RootContent): string => {
  if (node.type === 'text') return node.value;
  if ('children' in node) return (node.children as RootContent[]).map(textOf).join('');
  return '';
};

const normalise = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

const encodePath = (p: string) => p.split('/').map(encodeURIComponent).join('/');

// ---- own plugin 1: URLs ----------------------------------------------------------------

type Classified =
  | { type: 'fragment'; value: string }
  | { type: 'absolute'; url: URL }
  | { type: 'mailto'; value: string }
  | { type: 'relative'; value: string }
  | { type: 'blocked' };

// Looks at a URL the way a browser would, to decide what it is. Characters a browser ignores
// inside a scheme (tabs, newlines, spaces, control characters) are removed before the scheme
// is read, so "java\tscript:" cannot sneak past as a relative link.
const classify = (raw: string, allowMailto: boolean): Classified => {
  const value = raw.trim();
  const sniffed = value.replace(/[\p{Cc}\s]/gu, '');
  if (sniffed === '') return { type: 'blocked' };
  if (sniffed.startsWith('#')) return { type: 'fragment', value };
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(sniffed)?.[1]?.toLowerCase();
  if (scheme) {
    if (scheme === 'http' || scheme === 'https') {
      try {
        return { type: 'absolute', url: new URL(sniffed) };
      } catch {
        return { type: 'blocked' };
      }
    }
    if (scheme === 'mailto' && allowMailto) return { type: 'mailto', value: sniffed };
    return { type: 'blocked' };
  }
  if (sniffed.startsWith('//') || sniffed.startsWith('\\\\')) {
    try {
      return { type: 'absolute', url: new URL(`https:${sniffed.replace(/\\/g, '/')}`) };
    } catch {
      return { type: 'blocked' };
    }
  }
  return { type: 'relative', value };
};

const rewriteUrls: Plugin<[RenderContext], Root> = (ctx) => {
  const slug = `${encodeURIComponent(ctx.owner)}/${encodeURIComponent(ctx.repo)}`;
  const ref = encodePath(ctx.ref);
  const dir = ctx.dir ? `${encodePath(ctx.dir)}/` : '';
  // Files of the repository are served from two places: pictures from raw.githubusercontent.com,
  // everything else from its github.com page. `dir` is the README's own folder.
  const raw = { root: new URL(`https://raw.githubusercontent.com/${slug}/${ref}/`), dir };
  const page = { root: new URL(`https://github.com/${slug}/blob/${ref}/`), dir };

  // Resolves a path written in the README (relative to its folder, or "/x" from the repository
  // root), refusing anything that climbs out of the repository ("../../../other/repo").
  const inRepo = (base: { root: URL; dir: string }, value: string): string | null => {
    const path = value.replace(/\\/g, '/');
    const url = path.startsWith('/') ? new URL(path.replace(/^\/+/, ''), base.root) : new URL(path, new URL(base.dir, base.root));
    return url.origin === base.root.origin && url.pathname.startsWith(base.root.pathname) ? url.href : null;
  };

  return (tree) => {
    visit(tree, 'element', (node: Element) => {
      const props = node.properties;
      if (node.tagName === 'a') {
        const href = props.href;
        if (typeof href !== 'string') {
          delete props.href;
          return;
        }
        const c = classify(href, true);
        delete props.target;
        delete props.rel;
        if (c.type === 'blocked') delete props.href;
        else if (c.type === 'fragment') props.href = `#${ID_PREFIX}${c.value.slice(1)}`;
        else if (c.type === 'mailto') props.href = c.value;
        else {
          let target: string | null = null;
          if (c.type === 'absolute') target = c.url.href;
          else {
            try {
              target = inRepo(page, c.value);
            } catch {
              target = null;
            }
          }
          if (target === null) delete props.href;
          else {
            props.href = target;
            props.target = '_blank';
            props.rel = ['noopener', 'noreferrer'];
          }
        }
      } else if (node.tagName === 'img') {
        const src = props.src;
        delete props.srcSet;
        delete props.sizes;
        if (typeof src !== 'string') {
          delete props.src;
          return;
        }
        const c = classify(src, false);
        let target: string | null = null;
        if (c.type === 'absolute') target = c.url.href;
        else if (c.type === 'relative') {
          try {
            target = inRepo(raw, c.value);
          } catch {
            target = null;
          }
        }
        if (target === null) delete props.src;
        else props.src = target;
        props.loading = 'lazy';
        props.decoding = 'async';
        props.referrerPolicy = 'no-referrer';
      }
    });
  };
};

// ---- own plugin 2: tidy ----------------------------------------------------------------

const tidy: Plugin<[{ names: string[] }], Root> = ({ names }) => {
  const wanted = new Set(names.map(normalise).filter(Boolean));
  return (tree) => {
    // A README usually starts with its own title, which the page already shows.
    const first = tree.children.find((n) => !(n.type === 'text' && n.value.trim() === '') && n.type !== 'comment');
    if (first && first.type === 'element' && first.tagName === 'h1' && wanted.has(normalise(textOf(first)))) {
      tree.children.splice(tree.children.indexOf(first), 1);
    }
    // The page's h2 is "From the repository", so README headings start one level below it: h1 -> h3.
    visit(tree, 'element', (node: Element) => {
      const m = /^h([1-6])$/.exec(node.tagName);
      if (m) node.tagName = `h${Math.min(6, Number(m[1]) + 2)}`;
    });
  };
};

// ---- own plugin 3: facts about the result ------------------------------------------------

const collect: Plugin<[{ headings: Heading[]; text: { length: number } }], Root> = (out) => (tree) => {
  visit(tree, 'element', (node: Element) => {
    const m = /^h([1-6])$/.exec(node.tagName);
    if (m) out.headings.push({ id: String(node.properties.id ?? ''), text: textOf(node).trim(), depth: Number(m[1]) });
  });
  out.text.length = textOf(tree).replace(/\s+/g, ' ').trim().length;
};

// ---- the sanitising schema ----------------------------------------------------------------

// GitHub's own allowlist (hast-util-sanitize's default) with these changes:
//  - ids and anchor names get the "readme-" prefix
//  - links may be http, https or mailto; images http or https; nothing else
//  - links may carry target=_blank and rel="noopener noreferrer" (set by rewriteUrls); images may
//    carry loading, decoding and referrerpolicy
//  - no picture/source (an <img> inside stays), no srcset, no longdesc, no form-related attributes
//  - script, style, iframe, object, embed, svg, math, form controls and their contents are dropped
export const sanitizeSchema: SanitizeOptions = {
  ...defaultSchema,
  clobberPrefix: ID_PREFIX,
  protocols: { href: ['http', 'https', 'mailto'], src: ['http', 'https'] },
  strip: ['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'form', 'textarea', 'select', 'button', 'title', 'head'],
  tagNames: (defaultSchema.tagNames ?? []).filter((t) => t !== 'picture' && t !== 'source'),
  attributes: {
    ...defaultSchema.attributes,
    a: [
      ...(defaultSchema.attributes?.a ?? []),
      ['target', '_blank'],
      ['rel', 'noopener', 'noreferrer'],
    ],
    img: [
      ...(defaultSchema.attributes?.img ?? []).filter((a) => a !== 'longDesc'),
      ['loading', 'lazy'],
      ['decoding', 'async'],
      ['referrerPolicy', 'no-referrer'],
    ],
    source: [],
    '*': [
      'abbr', 'align', 'alt', 'axis', 'border', 'cellPadding', 'cellSpacing', 'checked', 'colSpan', 'dateTime', 'dir', 'headers',
      'height', 'id', 'lang', 'name', 'open', 'rowSpan', 'scope', 'span', 'start', 'title', 'vAlign', 'width',
    ],
  },
};

// ---- the pipeline ---------------------------------------------------------------------------

export const renderReadme = async (markdown: string, ctx: RenderContext): Promise<RenderResult> => {
  const headings: Heading[] = [];
  const text = { length: 0 };
  try {
    return await run(markdown, ctx, headings, text);
  } catch (err) {
    // Thousands of nested elements overflow the stack of the recursive tree walkers. The build
    // script treats any error as "keep the previous copy", so say what happened.
    if (err instanceof RangeError) throw new Error('the README is nested too deeply to render');
    throw err;
  }
};

const run = async (markdown: string, ctx: RenderContext, headings: Heading[], text: { length: number }): Promise<RenderResult> => {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rewriteUrls, ctx)
    .use(tidy, { names: ctx.names ?? [ctx.repo] })
    .use(rehypeSlug)
    .use(rehypeSanitize, sanitizeSchema)
    .use(collect, { headings, text })
    .use(rehypeHighlight, { detect: false, ignoreMissing: true })
    .use(rehypeStringify)
    .process(markdown);
  return { html: String(file).trim(), headings, textLength: text.length };
};

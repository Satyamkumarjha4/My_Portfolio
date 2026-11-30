import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(dir, e.name))) : [path.join(dir, e.name)]));
const rel = (f) => path.relative(root, f);
const source = (dir) => walk(path.join(root, dir)).filter((f) => /\.(tsx?|jsx?)$/.test(f) && !/\.test\./.test(f));

// Code that ends up in the browser: everything under src/ except the build-only README modules
// (src/content/readme/render.ts, source.ts), the admin (dev server only) and tests.
const PIPELINE_PACKAGES = /from\s+['"](unified|remark[\w-]*|rehype[\w-]*|micromark[\w-]*|mdast[\w-]*|hast[\w-]*|unist[\w-]*|lowlight|highlight\.js|parse5|vfile[\w-]*|github-slugger|dompurify|sanitize-html|marked)['"]/;

describe('the README pipeline stays out of the browser', () => {
  const client = source('src').filter((f) => !f.includes(`${path.sep}admin${path.sep}`) && !/src\/content\/readme\/(render|source)\.ts$/.test(f.split(path.sep).join('/')));

  it('no client file imports a markdown, HTML-parsing or sanitising package', () => {
    const offenders = client.filter((f) => PIPELINE_PACKAGES.test(fs.readFileSync(f, 'utf8')));
    expect(offenders.map(rel)).toEqual([]);
  });

  it('no client file imports render.ts or source.ts (only the build script and tests do)', () => {
    const offenders = client.filter((f) => /from\s+['"][^'"]*readme\/(render|source)(\.ts)?['"]/.test(fs.readFileSync(f, 'utf8')));
    expect(offenders.map(rel)).toEqual([]);
  });

  it('the README modules only import each other, packages and type-only schema types', () => {
    for (const name of ['render.ts', 'source.ts']) {
      const code = fs.readFileSync(path.join(root, 'src/content/readme', name), 'utf8');
      const relative = [...code.matchAll(/from\s+['"](\.[^'"]+)['"]/g)].map((m) => m[1]);
      for (const r of relative) expect(['../schema.ts', './render.ts', './source.ts'], `${name} imports ${r}`).toContain(r);
      expect(code, `${name} must import schema types only`).not.toMatch(/import\s+(?!type)[^;]*from\s+['"]\.\.\/schema/);
    }
  });

  it('all the pipeline packages are devDependencies, so the production install has none of them', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    for (const name of ['unified', 'remark-parse', 'remark-gfm', 'remark-rehype', 'rehype-raw', 'rehype-sanitize', 'rehype-slug', 'rehype-highlight', 'rehype-stringify', 'unist-util-visit']) {
      expect(pkg.devDependencies, name).toHaveProperty(name);
      expect(pkg.dependencies, name).not.toHaveProperty(name);
    }
  });

  it('only the README section ever sets inner HTML: dangerouslySetInnerHTML appears in exactly one file', () => {
    const users = source('src').filter((f) => fs.readFileSync(f, 'utf8').includes('dangerouslySetInnerHTML'));
    expect(users.map((f) => rel(f).split(path.sep).join('/'))).toEqual(['src/ui/components/project/ReadmeSection.tsx']);
    const other = walk(path.join(root, 'src')).filter((f) => /\.(tsx?|jsx?)$/.test(f) && !/\.test\./.test(f) && /\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write\(/.test(fs.readFileSync(f, 'utf8')));
    expect(other.map(rel)).toEqual([]);
  });

  it('the cache is read only through a lazy import.meta.glob, so no README is in the main bundle', () => {
    const code = fs.readFileSync(path.join(root, 'src/ui/hooks/useReadme.ts'), 'utf8');
    expect(code).toMatch(/import\.meta\.glob<[^>]+>\(\s*"\.\.\/\.\.\/generated\/readmes\/\*\.json"\s*,\s*\{ import: "default" \}\s*\)/);
    expect(code).not.toContain('eager');
    const eager = source('src').filter((f) => /generated\/readmes\/[^'"]*\.json['"]/.test(fs.readFileSync(f, 'utf8')) && !f.endsWith('useReadme.ts') && !f.includes(`${path.sep}admin${path.sep}`));
    expect(eager.map(rel)).toEqual([]);
  });
});

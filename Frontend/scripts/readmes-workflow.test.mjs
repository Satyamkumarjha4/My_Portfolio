import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '../..');
const yml = fs.readFileSync(path.join(root, '.github/workflows/readmes.yml'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'Frontend/package.json'), 'utf8'));

describe('.github/workflows/readmes.yml', () => {
  it('runs weekly and by hand, and not on pushes or pull requests', () => {
    expect(yml).toMatch(/schedule:\s*\n\s*- cron: '17 3 \* \* 1'/);
    expect(yml).toMatch(/\n\s*workflow_dispatch:/);
    expect(yml).not.toMatch(/\n\s*(push|pull_request|pull_request_target):/);
  });

  it('may write contents and nothing else, and never overlaps itself', () => {
    expect(yml).toMatch(/permissions:\s*\n\s*contents: write\s*(#.*)?\n/);
    const perms = yml.match(/permissions:[\s\S]*?\n\n/)?.[0] ?? '';
    expect(perms.match(/^\s+\w[\w-]*:/gm)).toEqual(['  contents:']); // the only permission
    expect(yml).toMatch(/concurrency:\s*\n\s*group: readmes\s*\n\s*cancel-in-progress: false/);
  });

  it('works inside Frontend, installs from the lockfile, and passes the token only to the fetch step', () => {
    expect(yml).toContain('working-directory: Frontend');
    expect(yml).toContain('- run: npm ci');
    const withToken = yml.split('\n').filter((l) => l.includes('secrets.'));
    expect(withToken).toEqual(['          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}']);
    expect(yml.indexOf('GITHUB_TOKEN:')).toBeGreaterThan(yml.indexOf('npm run readmes'));
    expect(yml.indexOf('GITHUB_TOKEN:')).toBeLessThan(yml.indexOf('npm run validate-content'));
  });

  it('checks its own result before committing (a GITHUB_TOKEN push does not trigger CI): fetch, validate, tests, build, then commit', () => {
    const order = ['npm run readmes', 'npm run validate-content', 'npx vitest run', 'npm run build', 'git commit'].map((s) => yml.indexOf(s));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('names real npm scripts and test files', () => {
    expect(pkg.scripts.readmes).toBe('node scripts/readmes.mjs');
    expect(pkg.scripts['validate-content']).toBeTruthy();
    expect(pkg.scripts.build).toBeTruthy();
    for (const f of yml.match(/(?:src|scripts)\/[\w./-]+\.(?:test\.(?:mjs|tsx?)|\w+)/g) ?? []) {
      const target = path.join(root, 'Frontend', f);
      if (/\.(test\.)/.test(f) || f.endsWith('.ts') || f.endsWith('.mjs')) expect(fs.existsSync(target) || fs.existsSync(target.replace(/\/$/, '')), f).toBe(true);
    }
    expect(fs.existsSync(path.join(root, 'Frontend/src/content/readme'))).toBe(true);
  });

  it('commits only the cache folder, and only when it changed, only on main', () => {
    expect(yml).toContain("if: github.ref == 'refs/heads/main'");
    expect(yml).toContain('git add Frontend/src/generated/readmes');
    expect(yml).toContain('git diff --cached --quiet');
    expect(yml).not.toMatch(/git add (-A|\.|--all)/);
    expect(yml).toContain('git commit -m "chore(readmes): refresh cached READMEs"');
    expect(yml).toContain('github-actions[bot]');
  });

  it('uses only the official checkout and setup-node actions, pinned to a major version (Dependabot moves the number)', () => {
    const uses = [...yml.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]);
    expect(uses).toHaveLength(2);
    expect(uses[0]).toMatch(/^actions\/checkout@v\d+$/);
    expect(uses[1]).toMatch(/^actions\/setup-node@v\d+$/);
  });
});
});

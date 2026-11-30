// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { checkMessage, defaultMessage, diffItems, itemLabel } from './diff.ts';

const base = { id: 'p1', slug: 'car', title: 'Car', description: 'd', techStack: ['A', 'B'], tags: [], imageUrl: '/a.png', githubUrl: 'https://g.dev', demoUrl: 'https://d.dev', imageOnRight: false, sortOrder: 1, caseStudy: null };

describe('diffItems: nested values', () => {
  it('reports a changed list of objects as one field, and ignores an identical one', () => {
    const shots = [{ src: '/a.png', alt: 'a' }];
    expect(diffItems('projects', { ...base, screenshots: shots }, { ...base, screenshots: [{ src: '/a.png', alt: 'a' }] })).toEqual([]);
    expect(diffItems('projects', { ...base, screenshots: shots }, { ...base, screenshots: [{ src: '/a.png', alt: 'changed' }] })).toEqual([
      { field: 'screenshots', before: shots, after: [{ src: '/a.png', alt: 'changed' }] },
    ]);
  });
  it('shows a newly added optional field with a null before', () => {
    expect(diffItems('projects', base, { ...base, readme: false })).toEqual([{ field: 'readme', before: null, after: false }]);
  });
  it('orders new fields by the schema, not the object', () => {
    const changes = diffItems('projects', base, { ...base, learnings: 'l', summary: 's', role: 'r' });
    expect(changes.map((c) => c.field)).toEqual(['summary', 'role', 'learnings']);
  });
});

describe('diffItems', () => {
  it('lists only changed fields, in schema order', () => {
    const changes = diffItems('projects', base, { ...base, sortOrder: 5, title: 'Car 2', techStack: ['A'] });
    expect(changes.map((c) => c.field)).toEqual(['title', 'techStack', 'sortOrder']);
    expect(changes.find((c) => c.field === 'sortOrder')).toEqual({ field: 'sortOrder', before: 1, after: 5 });
  });
  it('treats undefined and null as equal', () => {
    expect(diffItems('projects', { ...base, caseStudy: null }, { ...base, caseStudy: undefined })).toEqual([]);
  });
  it('compares arrays by value', () => {
    expect(diffItems('projects', base, { ...base, techStack: ['A', 'B'] })).toEqual([]);
  });
  it('shows every set field for a create, and every field for a delete', () => {
    const created = diffItems('projects', null, base);
    expect(created.every((c) => c.before === null)).toBe(true);
    expect(created.map((c) => c.field)).toContain('title');
    expect(diffItems('projects', base, null).every((c) => c.after === null)).toBe(true);
  });
});

describe('messages', () => {
  it('builds the default commit message per action', () => {
    expect(defaultMessage('projects', 'update', base)).toBe("content(projects): update 'Car'");
    expect(defaultMessage('techStacks', 'create', { id: 'x', name: 'Rust' })).toBe("content(techStacks): add 'Rust'");
    expect(defaultMessage('timeline', 'delete', { id: 'x', title: 'B.Tech' })).toBe("content(timeline): remove 'B.Tech'");
  });
  it('truncates long labels and swaps embedded quotes', () => {
    expect(itemLabel({ id: 'x', title: 'x'.repeat(100) }).length).toBe(60);
    expect(defaultMessage('projects', 'update', { id: 'x', title: "Bob's app" })).toBe("content(projects): update 'Bob’s app'");
  });
  it('validates user-supplied commit messages', () => {
    expect(checkMessage('ok')).toBeNull();
    expect(checkMessage('   ')).toMatch(/required/);
    expect(checkMessage(undefined)).toMatch(/required/);
    expect(checkMessage('a\0b')).toMatch(/NUL/);
    expect(checkMessage('x'.repeat(2001))).toMatch(/too long/);
  });
});

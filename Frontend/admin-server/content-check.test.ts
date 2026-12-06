// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { termSet } from '../scripts/content-guard.mjs';
import { FORBIDDEN_MESSAGE, guardProblems, PHONE_MESSAGE } from './content-check.ts';

// A made-up list: the real one is not named outside the guard's own files.
const terms = termSet(['Bad Corp', 'secretword']);

describe('guardProblems (the content guard on one change)', () => {
  it('passes clean text, numbers and booleans', () => {
    expect(guardProblems({ title: 'A clean title', count: 3, on: true, list: ['ok'] }, '', terms)).toEqual([]);
  });

  it('names the field of a forbidden term, at any depth, in any case and with any separators', () => {
    expect(guardProblems({ title: 'Worked at bad-corp' }, '', terms)).toEqual([`title: ${FORBIDDEN_MESSAGE}`]);
    expect(guardProblems({ terminus: { workOn: ['fine', 'SECRETWORD here'] } }, '', terms)).toEqual([`terminus.workOn[1]: ${FORBIDDEN_MESSAGE}`]);
  });

  it('refuses a phone number in free text, however it is written', () => {
    for (const phone of ['+91 98765 43210', '(987) 654-3210', '9876543210']) {
      expect(guardProblems({ bio: `Call ${phone}` }, '', terms)).toEqual([`bio: ${PHONE_MESSAGE}`]);
    }
    // Dates, months and record ids are not phone numbers.
    expect(guardProblems({ startDate: '2022-01-01T00:00:00.000Z', start: '2024-08', id: '0b7f6c1e-1234-4abc-9def-0123456789ab' }, '', terms)).toEqual([]);
  });

  it('never repeats the term or the number in its message', () => {
    const [problem] = guardProblems({ a: 'secretword' }, '', terms);
    expect(problem).not.toMatch(/secretword/i);
    const [phone] = guardProblems({ a: '9876543210' }, '', terms);
    expect(phone).not.toMatch(/9876543210/);
  });

  it('uses the real list by default', () => {
    expect(guardProblems({ title: 'A clean title' })).toEqual([]);
  });
});

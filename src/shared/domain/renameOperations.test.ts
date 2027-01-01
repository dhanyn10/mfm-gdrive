import { describe, expect, it } from 'vitest';
import type { RenameParams } from '../contracts/ipc';
import {
  getRenamedFileName,
  padText,
  replaceText,
  sliceText,
} from './renameOperations';

describe('renameOperations (characterization of existing behavior)', () => {
  describe('replaceText', () => {
    it('replaces every occurrence of the search text', () => {
      expect(replaceText('a-a-a.txt', 'a', 'b')).toBe('b-b-b.txt');
    });

    it('removes the search text when replacement is omitted or empty', () => {
      expect(replaceText('invoice-2024.pdf', 'invoice-')).toBe('2024.pdf');
      expect(replaceText('invoice-2024.pdf', 'invoice-', '')).toBe('2024.pdf');
      expect(replaceText('invoice-2024.pdf', 'invoice-', null)).toBe('2024.pdf');
    });

    it('leaves the name unchanged for empty or missing search (preview guard adopted as canonical)', () => {
      expect(replaceText('report.pdf', '')).toBe('report.pdf');
      expect(replaceText('report.pdf', undefined)).toBe('report.pdf');
      expect(replaceText('report.pdf', null)).toBe('report.pdf');
    });
  });

  describe('sliceText', () => {
    it('removes characters between start and end', () => {
      expect(sliceText('abcdef', 1, 3)).toBe('adef');
    });

    it('keeps only the prefix when end is omitted or null', () => {
      expect(sliceText('abcdef', 3)).toBe('abc');
      expect(sliceText('abcdef', 3, null)).toBe('abc');
    });

    it('leaves the name unchanged when start is omitted or null', () => {
      expect(sliceText('abcdef')).toBe('abcdef');
      expect(sliceText('abcdef', null, 3)).toBe('abcdef');
    });

    it('leaves the name unchanged when start equals end', () => {
      expect(sliceText('abcdef', 2, 2)).toBe('abcdef');
    });
  });

  describe('padText', () => {
    it('pads every number group to the target length with leading zeros by default', () => {
      expect(padText('file5a12.txt', 3, '0')).toBe('file005a012.txt');
    });

    it('pads trailing when position is end', () => {
      expect(padText('file5.txt', 3, '0', 'end')).toBe('file500.txt');
    });

    it('skips numbers that are already long enough', () => {
      expect(padText('file123.txt', 3, '0')).toBe('file123.txt');
    });

    it('leaves the name unchanged when count or char is missing', () => {
      expect(padText('file5.txt', 0, '0')).toBe('file5.txt');
      expect(padText('file5.txt', undefined, '0')).toBe('file5.txt');
      expect(padText('file5.txt', 3, '')).toBe('file5.txt');
    });
  });

  describe('getRenamedFileName', () => {
    it('dispatches replace, slice and pad', () => {
      expect(getRenamedFileName('a-a.txt', 'replace', { search: 'a', replace: 'b' })).toBe('b-b.txt');
      expect(getRenamedFileName('abcdef.txt', 'slice', { start: 0, end: 2 })).toBe('cdef.txt');
      expect(getRenamedFileName('img5.png', 'pad', { count: 3, char: '0', position: 'start' })).toBe('img005.png');
    });

    it('returns the original name for unknown operations or missing params', () => {
      expect(getRenamedFileName('a.txt', 'unknown', {})).toBe('a.txt');
      expect(
        getRenamedFileName('a.txt', undefined as unknown as string, undefined)
      ).toBe('a.txt');
      expect(getRenamedFileName('a.txt', 'pad', null as unknown as RenameParams)).toBe('a.txt');
    });
  });
});

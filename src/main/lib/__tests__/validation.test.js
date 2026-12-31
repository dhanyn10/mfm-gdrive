// @vitest-environment node
import { describe, expect, it } from 'vitest';
import validationModule from '../validation.js';

const {
  IpcValidationError,
  assertDriveListRequest,
  assertSearchFoldersRequest,
  assertExecuteOperationRequest,
  assertUndoRenameRequest,
  assertShowSubmenuRequest,
} = validationModule;

function expectInvalid(fn) {
  let caught;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(IpcValidationError);
  expect(caught.code).toBe('INVALID_PAYLOAD');
}

const validFiles = [{ id: 'file-1', name: 'report.pdf' }];

describe('IPC payload validation', () => {
  describe('assertDriveListRequest', () => {
    it('accepts valid args', () => {
      expect(() => assertDriveListRequest({ parentId: 'root', pageToken: null, customTimeout: null })).not.toThrow();
      expect(() => assertDriveListRequest({ parentId: 'folder-1', pageToken: 'next', customTimeout: 5000 })).not.toThrow();
    });

    it('rejects invalid args', () => {
      expectInvalid(() => assertDriveListRequest({ parentId: '', pageToken: null, customTimeout: null }));
      expectInvalid(() => assertDriveListRequest({ parentId: null, pageToken: null, customTimeout: null }));
      expectInvalid(() => assertDriveListRequest({ parentId: 123, pageToken: null, customTimeout: null }));
      expectInvalid(() => assertDriveListRequest({ parentId: 'root', pageToken: 123, customTimeout: null }));
      expectInvalid(() => assertDriveListRequest({ parentId: 'root', pageToken: null, customTimeout: 'fast' }));
      expectInvalid(() => assertDriveListRequest({ parentId: 'root', pageToken: null, customTimeout: Number.NaN }));
    });
  });

  describe('assertSearchFoldersRequest', () => {
    it('accepts valid args', () => {
      expect(() => assertSearchFoldersRequest({ query: 'name', pageToken: null })).not.toThrow();
      expect(() => assertSearchFoldersRequest({ query: '', pageToken: 'next' })).not.toThrow();
    });

    it('rejects invalid args', () => {
      expectInvalid(() => assertSearchFoldersRequest({ query: undefined, pageToken: null }));
      expectInvalid(() => assertSearchFoldersRequest({ query: 123, pageToken: null }));
      expectInvalid(() => assertSearchFoldersRequest({ query: 'name', pageToken: 123 }));
    });
  });

  describe('assertExecuteOperationRequest', () => {
    it('accepts valid replace, slice and pad payloads', () => {
      expect(() =>
        assertExecuteOperationRequest('replace', { search: 'a', replace: 'b' }, validFiles)
      ).not.toThrow();
      expect(() =>
        assertExecuteOperationRequest('replace', { search: 'a' }, validFiles)
      ).not.toThrow();
      expect(() =>
        assertExecuteOperationRequest('slice', { start: 0, end: undefined }, validFiles)
      ).not.toThrow();
      expect(() =>
        assertExecuteOperationRequest('slice', { start: 1, end: 3 }, validFiles)
      ).not.toThrow();
      expect(() =>
        assertExecuteOperationRequest('pad', { count: 3, char: '0', position: 'start' }, validFiles)
      ).not.toThrow();
      expect(() =>
        assertExecuteOperationRequest('pad', { count: 3, char: '0' }, validFiles)
      ).not.toThrow();
    });

    it('rejects invalid operations and params', () => {
      expectInvalid(() => assertExecuteOperationRequest('unknown', {}, validFiles));
      expectInvalid(() => assertExecuteOperationRequest(undefined, {}, validFiles));
      expectInvalid(() => assertExecuteOperationRequest('replace', null, validFiles));
      expectInvalid(() => assertExecuteOperationRequest('replace', [], validFiles));
      expectInvalid(() => assertExecuteOperationRequest('replace', { search: 42 }, validFiles));
      expectInvalid(() => assertExecuteOperationRequest('replace', { search: 'a', replace: 42 }, validFiles));
      expectInvalid(() => assertExecuteOperationRequest('slice', { start: '0' }, validFiles));
      expectInvalid(() => assertExecuteOperationRequest('slice', { start: 0, end: Infinity }, validFiles));
      expectInvalid(() => assertExecuteOperationRequest('pad', { count: '3', char: '0' }, validFiles));
      expectInvalid(() => assertExecuteOperationRequest('pad', { count: 3, char: 0 }, validFiles));
      expectInvalid(() =>
        assertExecuteOperationRequest('pad', { count: 3, char: '0', position: 'middle' }, validFiles)
      );
    });

    it('rejects invalid files arrays and entries', () => {
      expectInvalid(() => assertExecuteOperationRequest('replace', { search: 'a' }, null));
      expectInvalid(() => assertExecuteOperationRequest('replace', { search: 'a' }, 'files'));
      expectInvalid(() =>
        assertExecuteOperationRequest('replace', { search: 'a' }, [{ id: '', name: 'a.txt' }])
      );
      expectInvalid(() =>
        assertExecuteOperationRequest('replace', { search: 'a' }, [{ id: 'file-1', name: 42 }])
      );
      expectInvalid(() =>
        assertExecuteOperationRequest('replace', { search: 'a' }, [null])
      );
    });
  });

  describe('assertUndoRenameRequest', () => {
    it('accepts valid args', () => {
      expect(() => assertUndoRenameRequest('file-1', 'old.txt')).not.toThrow();
    });

    it('rejects invalid args', () => {
      expectInvalid(() => assertUndoRenameRequest('', 'old.txt'));
      expectInvalid(() => assertUndoRenameRequest(null, 'old.txt'));
      expectInvalid(() => assertUndoRenameRequest('file-1', ''));
      expectInvalid(() => assertUndoRenameRequest('file-1', 42));
    });
  });

  describe('assertShowSubmenuRequest', () => {
    it('accepts valid args', () => {
      expect(() => assertShowSubmenuRequest('File', 10, 20)).not.toThrow();
    });

    it('rejects invalid args', () => {
      expectInvalid(() => assertShowSubmenuRequest(123, 10, 20));
      expectInvalid(() => assertShowSubmenuRequest('File', '10', 20));
      expectInvalid(() => assertShowSubmenuRequest('File', 10, Number.NaN));
      expectInvalid(() => assertShowSubmenuRequest('File', 10, Infinity));
    });
  });
});

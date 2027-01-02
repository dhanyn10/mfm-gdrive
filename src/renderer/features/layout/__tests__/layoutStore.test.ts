import { beforeEach, describe, expect, it } from 'vitest';
import { createAppStore, type AppStore } from '@/app/store';
import {
  toggleFolders,
  toggleExecute,
  setExecuteSidebarOpen,
  selectIsFoldersOpen,
  selectIsExecuteSidebarOpen,
} from '@/features/layout';
import { setOperationPreview, setSlicePreview, selectOperationPreview, selectSlicePreview } from '@/features/rename';

const activatePreviews = (store: AppStore) => {
  store.dispatch(setOperationPreview({ active: true, type: 'replace', params: { search: 'a', replace: 'b' } }));
  store.dispatch(setSlicePreview({ active: true, start: 1, end: 2 }));
};

describe('layout feature + preview reset reaction', () => {
  let store: AppStore;

  beforeEach(() => {
    store = createAppStore();
  });

  it('keeps folders and execute sidebar mutually exclusive', () => {
    expect(selectIsFoldersOpen(store.getState())).toBe(true);
    expect(selectIsExecuteSidebarOpen(store.getState())).toBe(false);

    store.dispatch(toggleExecute());
    expect(selectIsExecuteSidebarOpen(store.getState())).toBe(true);
    expect(selectIsFoldersOpen(store.getState())).toBe(false);

    store.dispatch(toggleFolders());
    expect(selectIsFoldersOpen(store.getState())).toBe(true);
    expect(selectIsExecuteSidebarOpen(store.getState())).toBe(false);

    store.dispatch(setExecuteSidebarOpen(true));
    expect(selectIsExecuteSidebarOpen(store.getState())).toBe(true);
    expect(selectIsFoldersOpen(store.getState())).toBe(false);
  });

  it('resets rename previews when the execute sidebar is closed (toggle)', () => {
    store.dispatch(toggleExecute());
    activatePreviews(store);
    expect(selectOperationPreview(store.getState()).active).toBe(true);

    store.dispatch(toggleExecute());

    expect(selectOperationPreview(store.getState())).toEqual({ active: false, type: '', params: {} });
    expect(selectSlicePreview(store.getState())).toEqual({ active: false, start: 0, end: 0 });
  });

  it('resets previews when setExecuteSidebarOpen(false) is dispatched', () => {
    store.dispatch(setExecuteSidebarOpen(true));
    activatePreviews(store);

    store.dispatch(setExecuteSidebarOpen(false));

    expect(selectOperationPreview(store.getState()).active).toBe(false);
  });

  it('keeps previews when opening folders closes the execute sidebar (legacy behavior)', () => {
    store.dispatch(toggleExecute());
    activatePreviews(store);

    store.dispatch(toggleFolders());

    expect(selectIsExecuteSidebarOpen(store.getState())).toBe(false);
    expect(selectOperationPreview(store.getState()).active).toBe(true);
  });
});

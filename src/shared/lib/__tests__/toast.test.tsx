import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Options as ToastifyOptions } from 'toastify-js';

vi.mock('toastify-js', () => ({
  default: vi.fn((options: ToastifyOptions) => ({
    showToast: vi.fn(),
    hideToast: vi.fn(),
    toastElement: { remove: vi.fn() },
    options,
  })),
}));

vi.mock('react-dom/client', () => ({
  createRoot: vi.fn(() => ({
    render: vi.fn(),
    unmount: vi.fn(),
  })),
}));

import Toastify from 'toastify-js';
import { createRoot } from 'react-dom/client';
import { showToast } from '../toast';

const ToastifyMock = vi.mocked(Toastify);
const createRootMock = vi.mocked(createRoot);

describe('showToast', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a text toast and invokes the user callback on close', () => {
    const callback = vi.fn();
    const instance = showToast({ text: 'Hello', duration: 3000, callback });

    expect(ToastifyMock).toHaveBeenCalledTimes(1);
    expect(instance.showToast).toHaveBeenCalledTimes(1);
    const options = ToastifyMock.mock.calls[0][0];
    expect(options.text).toBe('Hello');

    options.callback!();
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('renders React component toasts and unmounts the root after close', () => {
    vi.useFakeTimers();
    const callback = vi.fn();

    showToast({ component: <span>Boom</span>, callback });

    expect(createRootMock).toHaveBeenCalledTimes(1);
    const root = createRootMock.mock.results[0].value;
    expect(root.render).toHaveBeenCalledTimes(1);

    const options = ToastifyMock.mock.calls[0][0];
    expect(options.node).toBeInstanceOf(HTMLElement);

    options.callback!();
    expect(callback).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(300);
    expect(root.unmount).toHaveBeenCalledTimes(1);
  });

  it('removes the oldest toast once MAX_TOASTS is exceeded', () => {
    for (let index = 0; index < 5; index += 1) {
      showToast({ text: `Toast ${index}` });
    }

    const oldest = ToastifyMock.mock.results[0].value;
    expect(oldest.hideToast).toHaveBeenCalledTimes(1);
  });
});

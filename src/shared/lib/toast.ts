import type { ReactElement } from 'react';
import Toastify, { type Options as ToastifyOptions, type ToastifyInstance } from 'toastify-js';
import { createRoot, type Root } from 'react-dom/client';

const MAX_TOASTS = 4;
let activeToasts: ToastifyInstance[] = [];

export interface ShowToastOptions extends ToastifyOptions {
  component?: ReactElement;
  callback?: () => void;
}

/**
 * Enhanced Toastify utility that supports React components.
 */
export function showToast(options: ShowToastOptions): ToastifyInstance {
  const { component, ...rest } = options;
  let reactRoot: Root | null = null;

  if (component) {
    const toastNode = document.createElement('div');
    reactRoot = createRoot(toastNode);
    reactRoot.render(component);
    // Toastify-js 'node' option will override 'text'
    rest.node = toastNode;
  }

  const toastInstance = Toastify({
    ...rest,
    callback: function () {
      // Clean up React root when toast is dismissed
      if (reactRoot) {
        // Short timeout to allow any CSS transitions to finish before unmounting
        setTimeout(() => {
          reactRoot?.unmount();
        }, 300);
      }
      // Remove from active array when it closes naturally
      activeToasts = activeToasts.filter((t) => t !== toastInstance);
      if (options.callback) options.callback();
    },
  });

  toastInstance.showToast();
  activeToasts.push(toastInstance);

  // If we exceed MAX_TOASTS, remove the oldest one
  if (activeToasts.length > MAX_TOASTS) {
    const oldestToast = activeToasts.shift();
    if (oldestToast && typeof oldestToast.hideToast === 'function') {
      oldestToast.hideToast();
    } else if (oldestToast?.toastElement) {
      oldestToast.toastElement.remove();
    }
  }

  return toastInstance;
}

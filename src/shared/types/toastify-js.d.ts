declare module 'toastify-js' {
  export interface Options {
    text?: string;
    node?: HTMLElement;
    duration?: number;
    close?: boolean;
    gravity?: 'top' | 'bottom';
    position?: 'left' | 'center' | 'right';
    className?: string;
    callback?: () => void;
  }

  export interface ToastifyInstance {
    showToast(): void;
    hideToast(): void;
    toastElement?: HTMLElement | null;
  }

  const Toastify: (options: Options) => ToastifyInstance;
  export default Toastify;
}

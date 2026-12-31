import { useState, useCallback, useEffect, useRef } from 'react';
import type {
  Dispatch,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  SetStateAction,
} from 'react';

interface SidebarResizerProps {
  readonly sidebarWidth: number;
  readonly setSidebarWidth: Dispatch<SetStateAction<number>>;
}

const MIN_WIDTH_RATIO = 0.3;
const MAX_WIDTH_RATIO = 0.5;
const KEYBOARD_RESIZE_STEP = 16;

const clampWidth = (width: number): number => {
  // Constraints: min width 30% of viewport, max width 50% of viewport
  const minWidth = globalThis.innerWidth * MIN_WIDTH_RATIO;
  const maxWidth = globalThis.innerWidth * MAX_WIDTH_RATIO;
  return Math.min(maxWidth, Math.max(minWidth, width));
};

const SidebarResizer = ({ sidebarWidth, setSidebarWidth }: Readonly<SidebarResizerProps>) => {
  const [isResizing, setIsResizing] = useState(false);
  const resizeRef = useRef({ startX: 0, startWidth: 0 });

  const startResizing = useCallback((e: ReactMouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsResizing(true);
    resizeRef.current = { startX: e.clientX, startWidth: sidebarWidth };
  }, [sidebarWidth]);

  const stopResizing = useCallback(() => {
    setIsResizing(false);
  }, []);

  const resize = useCallback((e: MouseEvent) => {
    if (isResizing) {
      // Dragging left (negative delta) increases width, dragging right decreases width.
      const delta = resizeRef.current.startX - e.clientX;
      setSidebarWidth(clampWidth(resizeRef.current.startWidth + delta));
    }
  }, [isResizing, setSidebarWidth]);

  const handleKeyDown = useCallback((e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSidebarWidth((width) => clampWidth(width + KEYBOARD_RESIZE_STEP));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSidebarWidth((width) => clampWidth(width - KEYBOARD_RESIZE_STEP));
    }
  }, [setSidebarWidth]);

  useEffect(() => {
    if (isResizing) {
      globalThis.addEventListener('mousemove', resize);
      globalThis.addEventListener('mouseup', stopResizing);
    } else {
      globalThis.removeEventListener('mousemove', resize);
      globalThis.removeEventListener('mouseup', stopResizing);
    }
    return () => {
      globalThis.removeEventListener('mousemove', resize);
      globalThis.removeEventListener('mouseup', stopResizing);
    };
  }, [isResizing, resize, stopResizing]);

  const widthPercent = Math.round((sidebarWidth / globalThis.innerWidth) * 100);

  return (
    <button
      type="button"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize execute sidebar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={widthPercent}
      className="w-2 p-0 border-0 bg-transparent cursor-col-resize group transition-colors mx-2 flex justify-center focus:outline-none focus-visible:bg-blue-500 rounded"
      onMouseDown={startResizing}
      onKeyDown={handleKeyDown}
    >
      <span className="w-px h-full bg-gray-300 group-hover:bg-blue-500 pointer-events-none"></span>
    </button>
  );
};

export default SidebarResizer;

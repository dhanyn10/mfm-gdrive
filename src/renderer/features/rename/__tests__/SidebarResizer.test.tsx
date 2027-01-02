import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Dispatch, SetStateAction } from 'react';
import SidebarResizer from '../SidebarResizer';

describe('SidebarResizer', () => {
  it('exposes an accessible resize handle with keyboard resize support', () => {
    const setSidebarWidth = vi.fn<Dispatch<SetStateAction<number>>>();
    render(<SidebarResizer sidebarWidth={400} setSidebarWidth={setSidebarWidth} />);

    const handle = screen.getByRole('button', { name: 'Resize execute sidebar' });

    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    const increase = setSidebarWidth.mock.calls[0][0] as (width: number) => number;
    expect(increase).toBeTypeOf('function');
    expect(increase(400)).toBe(416);

    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    const decrease = setSidebarWidth.mock.calls[1][0] as (width: number) => number;
    expect(decrease(400)).toBe(384);

    setSidebarWidth.mockClear();
    fireEvent.keyDown(handle, { key: 'Tab' });
    expect(setSidebarWidth).not.toHaveBeenCalled();
  });

  it('resizes on mouse drag and clamps to viewport bounds', () => {
    const setSidebarWidth = vi.fn<Dispatch<SetStateAction<number>>>();
    render(<SidebarResizer sidebarWidth={400} setSidebarWidth={setSidebarWidth} />);

    const handle = screen.getByRole('button', { name: 'Resize execute sidebar' });
    fireEvent.mouseDown(handle, { clientX: 200 });
    fireEvent.mouseMove(window, { clientX: 180 });
    expect(setSidebarWidth).toHaveBeenCalledWith(420);

    setSidebarWidth.mockClear();
    fireEvent.mouseMove(window, { clientX: -1000 });
    // Viewport width in jsdom is 1024 -> max 50% = 512
    expect(setSidebarWidth).toHaveBeenCalledWith(512);

    fireEvent.mouseUp(window);
  });
});

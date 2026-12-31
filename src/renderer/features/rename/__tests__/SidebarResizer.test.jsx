import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SidebarResizer from '../SidebarResizer';

describe('SidebarResizer', () => {
  it('exposes an accessible separator with keyboard resize support', () => {
    const setSidebarWidth = vi.fn();
    render(<SidebarResizer sidebarWidth={400} setSidebarWidth={setSidebarWidth} />);

    const separator = screen.getByRole('separator', { name: 'Resize execute sidebar' });
    expect(separator).toHaveAttribute('aria-valuenow');

    fireEvent.keyDown(separator, { key: 'ArrowLeft' });
    const increase = setSidebarWidth.mock.calls[0][0];
    expect(increase).toBeTypeOf('function');
    expect(increase(400)).toBe(416);

    fireEvent.keyDown(separator, { key: 'ArrowRight' });
    const decrease = setSidebarWidth.mock.calls[1][0];
    expect(decrease(400)).toBe(384);

    setSidebarWidth.mockClear();
    fireEvent.keyDown(separator, { key: 'Tab' });
    expect(setSidebarWidth).not.toHaveBeenCalled();
  });

  it('resizes on mouse drag and clamps to viewport bounds', () => {
    const setSidebarWidth = vi.fn();
    render(<SidebarResizer sidebarWidth={400} setSidebarWidth={setSidebarWidth} />);

    const separator = screen.getByRole('separator');
    fireEvent.mouseDown(separator, { clientX: 200 });
    fireEvent.mouseMove(globalThis, { clientX: 180 });
    expect(setSidebarWidth).toHaveBeenCalledWith(420);

    setSidebarWidth.mockClear();
    fireEvent.mouseMove(globalThis, { clientX: -1000 });
    // Viewport width in jsdom is 1024 -> max 50% = 512
    expect(setSidebarWidth).toHaveBeenCalledWith(512);

    fireEvent.mouseUp(globalThis);
  });
});

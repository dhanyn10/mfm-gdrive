import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TitleBar from '../TitleBar';

describe('TitleBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls window controls through the Electron bridge', () => {
    render(<TitleBar />);

    fireEvent.click(screen.getByRole('button', { name: 'Minimize' }));
    fireEvent.click(screen.getByRole('button', { name: 'Maximize' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(globalThis.electronAPI.minimizeWindow).toHaveBeenCalledTimes(1);
    expect(globalThis.electronAPI.maximizeWindow).toHaveBeenCalledTimes(1);
    expect(globalThis.electronAPI.closeWindow).toHaveBeenCalledTimes(1);
  });

  it('opens native submenus for File, View and Help', () => {
    render(<TitleBar />);

    fireEvent.click(screen.getByRole('button', { name: 'File' }));
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));

    expect(globalThis.electronAPI.showSubmenu).toHaveBeenNthCalledWith(1, 'File', 0, 0);
    expect(globalThis.electronAPI.showSubmenu).toHaveBeenNthCalledWith(2, 'View', 0, 0);
    expect(globalThis.electronAPI.showSubmenu).toHaveBeenNthCalledWith(3, 'Help', 0, 0);
  });
});

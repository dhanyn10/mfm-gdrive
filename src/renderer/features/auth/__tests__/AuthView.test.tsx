import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AuthView from '../AuthView';

const electronAPI = vi.mocked(globalThis.electronAPI!);

describe('AuthView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the authorization prompt and triggers authorize on click', () => {
    render(<AuthView />);

    const button = screen.getByTestId('auth-button');
    expect(button).toHaveTextContent('Authorize with Google');

    fireEvent.click(button);
    expect(electronAPI.authorize).toHaveBeenCalledTimes(1);
  });
});

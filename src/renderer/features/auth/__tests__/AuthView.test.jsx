import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AuthView from '../AuthView';

describe('AuthView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the authorization prompt and triggers authorize on click', () => {
    render(<AuthView />);

    const button = screen.getByTestId('auth-button');
    expect(button).toHaveTextContent('Authorize with Google');

    fireEvent.click(button);
    expect(globalThis.electronAPI.authorize).toHaveBeenCalledTimes(1);
  });
});

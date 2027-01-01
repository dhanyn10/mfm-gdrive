import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ErrorToastContent from '../ErrorToastContent';

describe('ErrorToastContent', () => {
  it('renders the network error summary and details', () => {
    render(<ErrorToastContent error="Connection failed" />);

    expect(screen.getByText('Network Error')).toBeInTheDocument();
    expect(screen.getByText('Connection failed')).toBeInTheDocument();
  });
});

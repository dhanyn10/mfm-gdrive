import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Pagination from '../Pagination';
import { Spinner } from '../Spinner';

describe('Pagination', () => {
  it('renders navigation buttons and reports page changes', () => {
    const onPageChange = vi.fn();
    render(<Pagination currentPage={2} totalPages={3} onPageChange={onPageChange} />);

    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    fireEvent.click(screen.getByRole('button', { name: '1' }));

    expect(onPageChange).toHaveBeenNthCalledWith(1, 3);
    expect(onPageChange).toHaveBeenNthCalledWith(2, 1);
    expect(onPageChange).toHaveBeenNthCalledWith(3, 1);
  });

  it('disables Previous on the first page and Next on the last page', () => {
    const { rerender } = render(<Pagination currentPage={1} totalPages={1} onPageChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    rerender(<Pagination currentPage={1} totalPages={1} onPageChange={vi.fn()} />);
  });

  it('renders ellipses for large page ranges', () => {
    render(<Pagination currentPage={5} totalPages={10} onPageChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: '1' })).toBeVisible();
    expect(screen.getByRole('button', { name: '10' })).toBeVisible();
    expect(screen.getAllByRole('button', { name: '...' })).toHaveLength(2);
  });

  it('shows leading pages with a trailing ellipsis near the start', () => {
    const onPageChange = vi.fn();
    render(<Pagination currentPage={2} totalPages={10} onPageChange={onPageChange} />);

    expect(screen.getByRole('button', { name: '1' })).toBeVisible();
    expect(screen.getByRole('button', { name: '5' })).toBeVisible();
    expect(screen.getByRole('button', { name: '10' })).toBeVisible();
    expect(screen.getAllByRole('button', { name: '...' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: '4' }));
    expect(onPageChange).toHaveBeenCalledWith(4);
  });

  it('shows trailing pages with a leading ellipsis near the end', () => {
    const onPageChange = vi.fn();
    render(<Pagination currentPage={9} totalPages={10} onPageChange={onPageChange} />);

    expect(screen.getByRole('button', { name: '1' })).toBeVisible();
    expect(screen.getByRole('button', { name: '6' })).toBeVisible();
    expect(screen.getByRole('button', { name: '10' })).toBeVisible();
    expect(screen.getAllByRole('button', { name: '...' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: '7' }));
    expect(onPageChange).toHaveBeenCalledWith(7);
  });
});

describe('Spinner', () => {
  it('renders an animated svg with custom classes', () => {
    render(<Spinner className="custom-spinner" />);
    const spinner = screen.getByRole('img', { name: 'Loading' });
    expect(spinner).toHaveClass('animate-spin', 'custom-spinner');
  });
});

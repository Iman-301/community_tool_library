import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import StarRating from '../components/StarRating';
import ErrorMessage from '../components/ErrorMessage';
import Spinner from '../components/Spinner';

describe('StatusBadge', () => {
  it('renders the correct label for each status', () => {
    const statuses = [
      { status: 'pending' as const, label: 'Pending' },
      { status: 'approved' as const, label: 'Approved' },
      { status: 'rejected' as const, label: 'Rejected' },
      { status: 'returned' as const, label: 'Returned' },
      { status: 'cancelled' as const, label: 'Cancelled' },
    ];
    for (const { status, label } of statuses) {
      const { unmount } = render(<StatusBadge status={status} />);
      expect(screen.getByText(label)).toBeInTheDocument();
      unmount();
    }
  });

  it('shows Overdue for an approved request past due', () => {
    render(<StatusBadge status="approved" isOverdue />);
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });
});

describe('StarRating', () => {
  it('displays the numeric rating value', () => {
    render(<StarRating value={4.5} count={12} />);
    expect(screen.getByText('4.5')).toBeInTheDocument();
    expect(screen.getByText('(12)')).toBeInTheDocument();
  });

  it('shows fallback text when value is null', () => {
    render(<StarRating value={null} />);
    expect(screen.getByText('No ratings yet')).toBeInTheDocument();
  });
});

describe('ErrorMessage', () => {
  it('renders the error text', () => {
    render(<ErrorMessage message="Something went wrong" />);
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  });

  it('renders nothing when message is null', () => {
    const { container } = render(<ErrorMessage message={null} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('Spinner', () => {
  it('renders with default label', () => {
    render(<Spinner />);
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('renders with custom label', () => {
    render(<Spinner label="Saving…" />);
    expect(screen.getByText('Saving…')).toBeInTheDocument();
  });
});

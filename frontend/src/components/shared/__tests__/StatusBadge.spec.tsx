import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusBadge } from '../StatusBadge';

describe('StatusBadge', () => {
  it.each([
    ['ACTIVE', 'Activo'],
    ['INACTIVE', 'Inactivo'],
    ['BLOCKED', 'Bloqueado'],
    ['SUSPENDED', 'Suspendido'],
    ['FROZEN', 'Congelada'],
    ['CLOSED', 'Cerrada'],
    ['OPEN', 'Abierta'],
  ])('renders localized Spanish label for %s -> %s', (status, expectedLabel) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(expectedLabel)).toBeInTheDocument();
  });
});

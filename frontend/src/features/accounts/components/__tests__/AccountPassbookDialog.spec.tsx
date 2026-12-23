import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { AccountPassbookDialog } from '../AccountPassbookDialog';
import api from '@/lib/axios';
import type { AccountPassbook } from '@/types';

vi.mock('@/lib/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('AccountPassbookDialog', () => {
  const mockPassbook: AccountPassbook = {
    account: {
      id: 'acc-1',
      accountNumber: '2026122220',
      productName: 'Ahorro Capital de Trabajo',
      agency: 'Matriz',
      status: 'ACTIVE',
    },
    client: {
      id: 'client-1',
      fullName: 'ROCHINA CHILENO LUIS ENRIQUE',
      identificationNumber: '0202398087',
      memberCode: 'SOC-000001',
    },
    passbookNumber: null,
    issuedAt: null,
    pageSize: 30,
    totalMovements: 1,
    totalPages: 1,
    pages: [
      {
        pageNumber: 1,
        rows: Array.from({ length: 30 }, (_, idx) => ({
          lineNumber: idx + 1,
          globalIndex: idx + 1,
          date: idx === 0 ? '2026-12-22' : '',
          value: idx === 0 ? '+150.00' : '',
          balance: idx === 0 ? '150.00' : '',
          transCode: idx === 0 ? 'DEP' : '',
          reference: idx === 0 ? 'A1B2C3' : '',
          isCredit: true,
        })),
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders 30-row passbook layout and shows Emitir Libreta button when not issued', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: mockPassbook });

    render(
      <AccountPassbookDialog
        open={true}
        onOpenChange={vi.fn()}
        accountId="acc-1"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('LIBRETA DE AHORROS')).toBeInTheDocument();
    });

    expect(screen.getByText('2026122220')).toBeInTheDocument();
    expect(screen.getByText('0202398087')).toBeInTheDocument();
    expect(screen.getByText('ROCHINA CHILENO LUIS ENRIQUE')).toBeInTheDocument();
    expect(screen.getByText('SIN EMITIR')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Emitir Libreta/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('+150.00')).toBeInTheDocument();
    expect(screen.getByText('30.')).toBeInTheDocument();
  });
});

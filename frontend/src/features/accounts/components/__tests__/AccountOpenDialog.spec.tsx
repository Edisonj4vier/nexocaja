import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AccountOpenDialog } from '../AccountOpenDialog';
import api from '@/lib/axios';
import type { Client } from '@/types';

vi.mock('@/lib/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('@/features/accounts/hooks/useFinancialProducts', () => ({
  useFinancialProducts: () => ({
    products: [
      {
        id: 'p-1',
        code: 'AH-BASICA',
        name: 'Ahorro Básico',
        interestRate: 2.5,
        minOpeningAmount: 10,
        minBalance: 5,
        status: 'ACTIVE',
      },
      {
        id: 'p-2',
        code: 'AH-INACTIVO',
        name: 'Producto Descontinuado',
        interestRate: 1.0,
        minOpeningAmount: 10,
        minBalance: 5,
        status: 'INACTIVE',
      },
    ],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

describe('AccountOpenDialog component', () => {
  const activeClient = {
    id: 'client-1',
    memberCode: 'SOC-000001',
    firstName: 'Edison',
    lastName: 'Pérez',
    identificationType: 'CEDULA',
    identificationNumber: '1752466951',
    status: 'ACTIVE',
  } as unknown as Client;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders step 1 safely without throwing products.find error', () => {
    render(
      <MemoryRouter>
        <AccountOpenDialog open={true} onOpenChange={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Apertura de Cuenta Financiera/i)).toBeInTheDocument();
    expect(screen.getByText(/Paso 1 de 3/i)).toBeInTheDocument();
    expect(screen.getByText(/Buscar Socio por Cédula/i)).toBeInTheDocument();
  });

  it('preselects ACTIVE client and hides INACTIVE financial products', () => {
    render(
      <MemoryRouter>
        <AccountOpenDialog
          open={true}
          onOpenChange={vi.fn()}
          preselectedClient={activeClient}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Pérez Edison')).toBeInTheDocument();
    expect(screen.getByText('SOC-000001')).toBeInTheDocument();
    expect(screen.getByText('Ahorro Básico')).toBeInTheDocument();
    expect(screen.queryByText('Producto Descontinuado')).not.toBeInTheDocument();
  });

  it('does NOT preselect a BLOCKED client', () => {
    render(
      <MemoryRouter>
        <AccountOpenDialog
          open={true}
          onOpenChange={vi.fn()}
          preselectedClient={{ ...activeClient, status: 'BLOCKED' }}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Paso 1 de 3/i)).toBeInTheDocument();
  });

  it('navigates to step 3, enforces $0.00 opening notice, manages beneficiaries accurately, and omits openingAmount from POST payload', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({
      data: { id: 'acc-new', accountNumber: '210100000099' },
    });
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();

    render(
      <MemoryRouter>
        <AccountOpenDialog
          open={true}
          onOpenChange={onOpenChange}
          preselectedClient={activeClient}
          onSuccess={onSuccess}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText('Ahorro Básico'));
    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }));

    await waitFor(() => {
      expect(screen.getByText(/Beneficiarios de la Cuenta/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Apertura Dual \(Requiere caja abierta\)/i)).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText(/Ej. Carmen Rodríguez/i);
    const relInput = screen.getByPlaceholderText(/Ej. Cónyuge, Hijo\/a/i);
    const percInput = screen.getByPlaceholderText(/Ej. 50/i);
    const addBtn = screen.getByRole('button', { name: /agregar/i });

    fireEvent.change(nameInput, { target: { value: 'María López' } });
    fireEvent.change(relInput, { target: { value: 'Cónyuge' } });
    fireEvent.change(percInput, { target: { value: '60' } });
    fireEvent.click(addBtn);

    expect(screen.getByText(/María López/i)).toBeInTheDocument();
    expect(screen.getByText(/Falta 40%/i)).toBeInTheDocument();
    expect(percInput).toHaveValue(40);

    // Add second beneficiary for remaining 40%
    fireEvent.change(nameInput, { target: { value: 'Luis Pérez' } });
    fireEvent.change(relInput, { target: { value: 'Hijo' } });
    fireEvent.click(addBtn);

    expect(screen.getByText(/100% Asignado/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Aperturar Cuenta/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/accounts',
        expect.objectContaining({
          clientId: 'client-1',
          productId: 'p-1',
          agency: 'Matriz',
        }),
      );
    });

    const sentPayload = vi.mocked(api.post).mock.calls[0][1] as { beneficiaries?: unknown[] };
    expect(sentPayload).not.toHaveProperty('openingAmount');
    expect(sentPayload.beneficiaries).toHaveLength(2);
    expect(onSuccess).toHaveBeenCalled();
  });
});

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AccountOpenDialog } from '../AccountOpenDialog';

vi.mock('@/features/accounts/hooks/useFinancialProducts', () => ({
  useFinancialProducts: () => ({
    products: [
      {
        id: 'p-1',
        code: 'AH-BASICA',
        name: 'Ahorro Básico',
        interestRate: 2.5,
        minOpeningAmount: 10,
        status: 'ACTIVE',
      },
    ],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

describe('AccountOpenDialog component', () => {
  it('renders step 1 safely without throwing products.find error', () => {
    render(
      <MemoryRouter>
        <AccountOpenDialog
          open={true}
          onOpenChange={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Apertura de Cuenta Financiera/i)).toBeInTheDocument();
    expect(screen.getByText(/Paso 1 de 3/i)).toBeInTheDocument();
    expect(screen.getByText(/Buscar Socio por Cédula/i)).toBeInTheDocument();
  });

  it('preselects client when preselectedClient prop is provided', () => {
    const mockClient = {
      id: 'client-1',
      memberCode: 'SOC-000001',
      firstName: 'Edison',
      lastName: 'Pérez',
      identificationNumber: '1712345678',
    } as any;

    render(
      <MemoryRouter>
        <AccountOpenDialog
          open={true}
          onOpenChange={vi.fn()}
          preselectedClient={mockClient}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Pérez Edison')).toBeInTheDocument();
    expect(screen.getByText('SOC-000001')).toBeInTheDocument();
  });

  it('navigates to step 3 and manages beneficiaries with percentage calculations', () => {
    const mockClient = {
      id: 'client-1',
      memberCode: 'SOC-000001',
      firstName: 'Edison',
      lastName: 'Pérez',
      identificationNumber: '1712345678',
    } as any;

    render(
      <MemoryRouter>
        <AccountOpenDialog
          open={true}
          onOpenChange={vi.fn()}
          preselectedClient={mockClient}
        />
      </MemoryRouter>
    );

    // Step 2: Click product card
    const productCard = screen.getByText('Ahorro Básico');
    fireEvent.click(productCard);

    // Click next
    const nextBtn = screen.getByRole('button', { name: /siguiente/i });
    fireEvent.click(nextBtn);

    // Now in Step 3
    expect(screen.getByText(/Beneficiarios de la Cuenta/i)).toBeInTheDocument();
    expect(screen.getByText('0% (Opcional)')).toBeInTheDocument();

    // Fill beneficiary form
    const nameInput = screen.getByPlaceholderText(/Ej. Carmen Rodríguez/i);
    const relInput = screen.getByPlaceholderText(/Ej. Cónyuge, Hijo\/a/i);
    const percInput = screen.getByPlaceholderText(/Ej. 50/i);
    const addBtn = screen.getByRole('button', { name: /agregar/i });

    fireEvent.change(nameInput, { target: { value: 'María López' } });
    fireEvent.change(relInput, { target: { value: 'Cónyuge' } });
    fireEvent.change(percInput, { target: { value: '60' } });
    fireEvent.click(addBtn);

    // Verify beneficiary is listed and remainder is calculated
    expect(screen.getByText(/María López/i)).toBeInTheDocument();
    expect(screen.getByText(/Parentesco:/i)).toBeInTheDocument();
    expect(screen.getByText(/Falta 40%/i)).toBeInTheDocument();

    // The percentage input should automatically show the remaining 40%
    expect(percInput).toHaveValue(40);
  });
});


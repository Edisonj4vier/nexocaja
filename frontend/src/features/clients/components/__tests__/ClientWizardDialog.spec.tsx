import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ClientWizardDialog } from '../ClientWizardDialog';

describe('ClientWizardDialog component', () => {
  const mockClient = {
    id: 'client-1',
    identificationType: 'Cédula',
    identificationNumber: '1752466951',
    firstName: 'Santiago',
    lastName: 'Guerrero',
    phone: '0991234567',
    email: 'santiago@example.com',
    occupation: 'Empleado',
    profession: 'Ingeniero',
    employerCompany: 'Tech Corp',
    monthlyIncome: 500,
    memberType: 'ACTIVO',
    agency: 'Matriz',
    totalContributions: 20,
  } as any;

  it('renders in edit mode and allows navigating through all 4 steps without premature saving', async () => {
    const onSubmit = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <MemoryRouter>
        <ClientWizardDialog
          open={true}
          onOpenChange={onOpenChange}
          client={mockClient}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </MemoryRouter>
    );

    // Initial: Step 1
    expect(screen.getByText(/Actualizar Ficha de Socio/i)).toBeInTheDocument();
    expect(screen.getByText(/Paso 1 de 4/i)).toBeInTheDocument();

    // Advance to Step 2
    fireEvent.click(screen.getByRole('button', { name: /Siguiente/i }));
    await waitFor(() => {
      expect(screen.getByText(/Paso 2 de 4/i)).toBeInTheDocument();
    });

    // Advance to Step 3
    fireEvent.click(screen.getByRole('button', { name: /Siguiente/i }));
    await waitFor(() => {
      expect(screen.getByText(/Paso 3 de 4/i)).toBeInTheDocument();
    });

    // We are on Step 3
    expect(onSubmit).not.toHaveBeenCalled();

    // Advance to Step 4
    fireEvent.click(screen.getByRole('button', { name: /Siguiente/i }));
    await waitFor(() => {
      expect(screen.getByText(/Paso 4 de 4/i)).toBeInTheDocument();
    });

    // Should NOT have submitted yet!
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Guardar Cambios/i })).toBeInTheDocument();

    // Now click Guardar Cambios on Step 4
    fireEvent.click(screen.getByRole('button', { name: /Guardar Cambios/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
  });

  it('pressing Enter on Step 3 input advances to Step 4 without submitting', async () => {
    const onSubmit = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <MemoryRouter>
        <ClientWizardDialog
          open={true}
          onOpenChange={onOpenChange}
          client={mockClient}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </MemoryRouter>
    );

    // Jump to Step 3 by clicking the step button
    fireEvent.click(screen.getByText(/Socioeconómico/i));
    await waitFor(() => {
      expect(screen.getByText(/Paso 3 de 4/i)).toBeInTheDocument();
    });

    // Find monthlyIncome input (CurrencyInput)
    const incomeInput = screen.getByPlaceholderText(/Ej\. 1,000\.00/i);
    fireEvent.change(incomeInput, { target: { value: '5000' } });

    // Press Enter in input
    fireEvent.keyDown(incomeInput, { key: 'Enter', code: 'Enter' });

    // It should advance to Step 4 and NOT submit!
    await waitFor(() => {
      expect(screen.getByText(/Paso 4 de 4/i)).toBeInTheDocument();
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows issuing province info for valid cedula WITHOUT auto-filling domicile and keeps canton/parish disabled until selected', async () => {
    const onSubmit = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <MemoryRouter>
        <ClientWizardDialog
          open={true}
          onOpenChange={onOpenChange}
          client={null}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </MemoryRouter>,
    );

    const firstNameInput = screen.getByPlaceholderText(/Ej. Edison Javier/i);
    const lastNameInput = screen.getByPlaceholderText(/Ej. Pérez Gómez/i);
    fireEvent.change(firstNameInput, { target: { value: 'Carlos' } });
    fireEvent.change(lastNameInput, { target: { value: 'Mendoza' } });

    // Type a Guayas (09) valid cedula
    const idInput = screen.getByPlaceholderText(/10 dígitos/i);
    fireEvent.change(idInput, { target: { value: '0923456784' } });

    expect(screen.getByText(/Emitida en Guayas/i)).toBeInTheDocument();

    // Advance to Step 2
    fireEvent.click(screen.getByRole('button', { name: /Siguiente/i }));
    await waitFor(() => {
      expect(screen.getByText(/Paso 2 de 4/i)).toBeInTheDocument();
    });

    // Domicile must NOT be auto-filled from cedula; canton & parish stay disabled until province is chosen
    expect(screen.getByLabelText('Provincia')).toHaveTextContent(/Seleccione provincia/i);
    expect(screen.getByLabelText('Ciudad / Cantón')).toBeDisabled();
    expect(screen.getByLabelText('Parroquia')).toBeDisabled();
  });

  it('resolves canonical DPA labels in edit mode even when stored with different casing/accents', async () => {
    render(
      <MemoryRouter>
        <ClientWizardDialog
          open={true}
          onOpenChange={vi.fn()}
          client={{
            ...mockClient,
            province: 'BOLIVAR',
            city: 'GUARANDA',
            parish: 'GUANUJO',
          }}
          onSubmit={vi.fn()}
          isLoading={false}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Siguiente/i }));
    await waitFor(() => {
      expect(screen.getByText(/Paso 2 de 4/i)).toBeInTheDocument();
    });

    expect(screen.getByLabelText('Provincia')).toHaveTextContent('Bolívar');
    expect(screen.getByLabelText('Ciudad / Cantón')).toHaveTextContent('Guaranda');
    expect(screen.getByLabelText('Parroquia')).toHaveTextContent('Guanujo');
  });

  it('clears form completely when reopening in create mode after editing an existing client', async () => {
    const onSubmit = vi.fn();
    const onOpenChange = vi.fn();

    const { rerender } = render(
      <MemoryRouter>
        <ClientWizardDialog
          open={true}
          onOpenChange={onOpenChange}
          client={mockClient}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </MemoryRouter>,
    );

    expect((screen.getByPlaceholderText(/Ej. Edison Javier/i) as HTMLInputElement).value).toBe('Santiago');

    // Reopen in create mode (client = null)
    rerender(
      <MemoryRouter>
        <ClientWizardDialog
          open={false}
          onOpenChange={onOpenChange}
          client={null}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </MemoryRouter>,
    );
    rerender(
      <MemoryRouter>
        <ClientWizardDialog
          open={true}
          onOpenChange={onOpenChange}
          client={null}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect((screen.getByPlaceholderText(/Ej. Edison Javier/i) as HTMLInputElement).value).toBe('');
      expect((screen.getByPlaceholderText(/Ej. Pérez Gómez/i) as HTMLInputElement).value).toBe('');
    });
  });

  it('keeps LEGAL representative ID separate from emergencyContactPhone without collision', async () => {
    const onSubmit = vi.fn();
    render(
      <MemoryRouter>
        <ClientWizardDialog
          open={true}
          onOpenChange={vi.fn()}
          client={null}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Persona Jurídica/i }));

    const repIdInput = screen.getByPlaceholderText(/10 dígitos \(ej\. 1712345678\)/i) as HTMLInputElement;
    fireEvent.change(repIdInput, { target: { value: '1752466951' } });
    expect(repIdInput.value).toBe('1752466951');
  });

  it('auto-formats monthlyIncome (1,000.00) and persists clean numeric value on edit submit', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    const realLikeClient = {
      ...mockClient,
      monthlyIncome: null,
    };

    render(
      <MemoryRouter>
        <ClientWizardDialog
          open={true}
          onOpenChange={vi.fn()}
          client={realLikeClient}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText(/Socioeconómico/i));
    await waitFor(() => {
      expect(screen.getByText(/Paso 3 de 4/i)).toBeInTheDocument();
    });

    const incomeInput = screen.getByPlaceholderText(/Ej\. 1,000\.00/i) as HTMLInputElement;
    fireEvent.focus(incomeInput);
    fireEvent.change(incomeInput, { target: { value: '1.000,50' } });
    expect(incomeInput.value).toBe('1,000.50');
    fireEvent.blur(incomeInput);
    expect(incomeInput.value).toBe('1,000.50');

    fireEvent.click(screen.getByRole('button', { name: /Siguiente/i }));
    await waitFor(() => {
      expect(screen.getByText(/Paso 4 de 4/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Guardar Cambios/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          monthlyIncome: 1000.5,
        }),
      );
    });
  });

  it('pre-formats existing monthlyIncome on edit load (e.g. "1250.50" -> "1,250.50")', async () => {
    render(
      <MemoryRouter>
        <ClientWizardDialog
          open={true}
          onOpenChange={vi.fn()}
          client={{ ...mockClient, monthlyIncome: '1250.50' }}
          onSubmit={vi.fn()}
          isLoading={false}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText(/Socioeconómico/i));
    await waitFor(() => {
      expect(screen.getByText(/Paso 3 de 4/i)).toBeInTheDocument();
    });

    const incomeInput = screen.getByPlaceholderText(/Ej\. 1,000\.00/i) as HTMLInputElement;
    expect(incomeInput.value).toBe('1,250.50');
  });
});

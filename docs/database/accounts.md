# Entidad: Account (Cuentas)

Representa la cuenta de ahorro, ahorro programado, plazo fijo o aportaciones sociales de un socio.

## Campos Principales
- `id`: UUID único.
- `accountNumber`: Número autogenerado único.
- `clientId`: Referencia al socio titular (`Client`).
- `productId`: Referencia al producto financiero (`FinancialProduct`).
- `balance`: Saldo actual de la cuenta. Tipo `Decimal(12, 2)`.
- `interestRate`: Tasa de interés anual (%) heredada del producto.
- `status`: Enum (`ACTIVE`, `BLOCKED`, `INACTIVE`, `CLOSED`, `FROZEN`).

## Relaciones
- Pertenece a un `Client` y a un `FinancialProduct`.
- Tiene muchos `Movement` (depósitos, retiros, desembolsos y débitos de cuotas).
- Tiene muchos `Beneficiary` (beneficiarios designados).
- Tiene muchos `Loan` (`disbursedLoans` — préstamos desembolsados hacia esta cuenta).

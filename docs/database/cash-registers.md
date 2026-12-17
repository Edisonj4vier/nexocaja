# Entidad: CashRegister (Caja)

Representa un "turno de caja" iniciado por un empleado.

## Campos Principales
- `id`: UUID único.
- `userId`: Referencia al cajero responsable.
- `openingBalance`: Efectivo inicial con el que empezó a trabajar. Tipo `Decimal(12, 2)`.
- `closingBalance`: Efectivo final calculado al cerrar (`openingBalance + depósitos + cobros de préstamos en efectivo - retiros`). Tipo `Decimal(12, 2)`.
- `status`: Enum (`OPEN`, `CLOSED`). Un usuario solo puede tener un registro abierto.
- `openedAt`, `closedAt`: Tiempos exactos de apertura y cierre.

## Relaciones
- Pertenece a un `User` (el cajero).
- Tiene muchos `Movement` (depósitos y retiros en efectivo operados en ese turno).
- Tiene muchos `LoanPayment` (cobros de cuotas de préstamos recibidos en efectivo en ese turno).
- Tiene muchos `Loan` (`disbursedLoans` — reservado para desembolsos en efectivo).

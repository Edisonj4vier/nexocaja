# Entidad: Client (Clientes / Socios)

Personas naturales o jurídicas registradas como socias de la caja comunitaria.

## Campos Principales
- `id`: UUID único.
- `personType`: Enum (`NATURAL`, `LEGAL`).
- `memberCode`: Código único de socio (`SOC-000001`).
- `firstName`, `lastName`, `tradeName`: Nombres completos / razón social.
- `identificationType`: Enum (`CEDULA`, `RUC`, `PASAPORTE`).
- `identificationNumber`: Número de documento (único).
- `monthlyIncome`: Ingreso mensual declarado (`Decimal(12, 2)`).
- `totalContributions`: Total acumulado en aportaciones sociales (`Decimal(12, 2)`).
- `status`: Enum (`ACTIVE`, `INACTIVE`, `BLOCKED`, `SUSPENDED`).

## Relaciones
- Tiene muchas `Account` (cuentas de ahorro y aportaciones a su nombre).
- Tiene muchos `Loan` (créditos solicitados u otorgados).
- Tiene muchos `LoanGuarantor` (`guarantees` — préstamos que respalda como garante).

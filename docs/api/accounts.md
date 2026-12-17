# API: Cuentas (`/accounts`)

## Resumen
Gestión de cuentas de ahorro, ahorro programado, depósitos a plazo y aportaciones sociales vinculadas a los socios.

## Endpoints

- **`POST /api/accounts`**: Apertura una cuenta asociada a un `FinancialProduct` y genera un número único. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`GET /api/accounts`**: Lista paginada con filtros por estado, número de cuenta, cliente o fechas. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`GET /api/accounts/:id`**: Detalles de la cuenta, socio, producto financiero, beneficiarios y movimientos recientes. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`PATCH /api/accounts/:id/status`**: Cambia el estado (`ACTIVE`, `BLOCKED`, `INACTIVE`, `FROZEN`, `CLOSED`). (Rol: `ADMIN`)
- **`PUT /api/accounts/:id/beneficiaries`**: Actualiza la lista de beneficiarios (suma de porcentajes = 100%). (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`GET /api/accounts/:id/statement`**: Obtiene el estado de cuenta filtrable por fechas (JSON o exportación PDF). (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`GET /api/accounts/export/excel`**: Exporta el listado de cuentas a Excel. (Rol: `ADMIN`)

# API: Movimientos (`/movements`)

## Resumen
Transacciones financieras de ventanilla sobre cuentas de ahorro. *Los depósitos y retiros requieren que el cajero tenga una caja abierta.*

## Endpoints

- **`POST /api/movements/deposit`**: Registra depósito en una cuenta. Aumenta el saldo (y `totalContributions` si es cuenta `CONTRIBUTION`). (Roles: `ADMIN`, `CASHIER`)
- **`POST /api/movements/withdrawal`**: Registra retiro (valida saldo suficiente y bloquea retiros en `CONTRIBUTION` y `TERM_DEPOSIT`). Reduce el saldo. (Roles: `ADMIN`, `CASHIER`)
- **`GET /api/movements`**: Historial paginado de movimientos filtrable (por tipo, cuenta, caja o fechas). (Roles: `ADMIN`, `CASHIER`)
- **`GET /api/movements/:id/voucher`**: Devuelve los datos del comprobante de la operación. (Roles: `ADMIN`, `CASHIER`)
- **`GET /api/movements/:id/voucher/pdf`**: Genera el comprobante imprimible en PDF (80 mm). (Roles: `ADMIN`, `CASHIER`)
- **`GET /api/movements/export/excel`** y **`GET /api/movements/export/pdf`**: Exportación de movimientos en Excel y PDF. (Rol: `ADMIN`)

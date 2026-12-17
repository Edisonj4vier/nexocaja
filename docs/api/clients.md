# API: Clientes / Socios (`/clients`)

## Resumen
Gestión integral de socios/clientes (personas naturales y jurídicas) de la caja comunitaria.

## Endpoints

- **`POST /api/clients`**: Registra un socio con generación de `memberCode` (`SOC-000001`). (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`GET /api/clients`**: Lista paginada con búsqueda por nombre, cédula/RUC o código de socio. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`GET /api/clients/:id`**: Ficha 360° del socio con sus cuentas, movimientos, aportaciones y préstamos. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`PATCH /api/clients/:id`**: Actualización de datos del socio. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`PATCH /api/clients/:id/status`**: Cambio de estado (`ACTIVE`, `INACTIVE`, `BLOCKED`, `SUSPENDED`) con motivo. (Rol: `ADMIN`)
- **`GET /api/clients/export/excel`**: Exportación del padrón de socios a Excel. (Rol: `ADMIN`)

# Guía de Despliegue a Producción — NexoCaja

> Checklist y pasos operativos para llevar cambios nuevos de **NexoCaja** a producción usando **Render** (Backend + PostgreSQL) y **Vercel** (Frontend), o mediante **Docker Compose**.

---

## 1. Arquitectura de Producción Actual

- **Frontend (`frontend/`):** React 19 + Vite alojado en **Vercel** (`https://nexocaja.vercel.app`), con soporte de rutas SPA en [vercel.json](../../frontend/vercel.json).
- **Backend (`backend/`):** NestJS 11 + Prisma ORM alojado en **Render** (`https://nexocaja-api.onrender.com`).
- **Base de Datos:** PostgreSQL 17.

---

## 2. Preparar el Código en GitHub

1. Verifica que todas las pruebas y builds pasen localmente antes de subir:
   ```powershell
   # Backend
   cd backend
   pnpm test
   pnpm build

   # Frontend
   cd ../frontend
   pnpm test
   pnpm build
   ```
2. Haz *commit* y *merge* de tu rama o Pull Request hacia **`main`**.

---

## 3. Desplegar el Backend en Render (`nexocaja-api`)

### 3.1. Variables de Entorno en Render
En **Render → `nexocaja-api` → Environment**, confirma las siguientes variables (sin comillas ni espacios extra):

| Variable | Ejemplo / Descripción |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `PORT` | `3000` (o el puerto asignado por Render) |
| `DATABASE_URL` | URL de conexión PostgreSQL (`postgresql://...`) |
| `JWT_SECRET` | Clave secreta robusta (mínimo **32 caracteres**, según `validation.ts`) |
| `JWT_EXPIRES_IN` | `24h` |
| `CORS_ORIGINS` | Orígenes permitidos separados por coma, **en plural** y **sin `/` al final**:<br>`https://nexocaja.vercel.app,http://localhost:5173` |
| `TZ` | `America/Guayaquil` |

> **Importante:** la variable debe llamarse exactamente **`CORS_ORIGINS`** (con `S` al final). Si se escribe `CORS_ORIGIN`, el backend usará solo `localhost` y el navegador bloqueará las peticiones desde Vercel.

### 3.2. Migraciones y Arranque
1. Asegúrate de aplicar las migraciones pendientes de Prisma en la base de datos de producción:
   ```bash
   pnpm prisma migrate deploy
   ```
2. **Solo si es la primera vez** (o si agregaste nuevos catálogos iniciales como productos de crédito):
   ```bash
   pnpm prisma db seed
   ```
3. Si `Auto-Deploy` está desactivado en Render, haz clic en **Manual Deploy → Deploy latest commit** y espera a que el estado muestre **`Live`**.

> **Nota sobre Render Free:** Las instancias gratuitas entran en reposo tras ~15 minutos sin tráfico; la primera petición puede tardar **50 segundos o más** en despertar.

---

## 4. Desplegar el Frontend en Vercel (`nexocaja`)

### 4.1. Configuración del Proyecto
- **Root Directory:** `frontend`
- **Build Command:** `pnpm build`
- **Output Directory:** `dist`

### 4.2. Variable `VITE_API_URL`
En **Vercel → `nexocaja` → Settings → Environment Variables**:

- **Type:** **`Config`** *(no `Secret`, ya que las variables `VITE_*` son públicas en el navegador)*
- **Key:** `VITE_API_URL`
- **Value:** URL del backend terminando en **`/api`** (sin `/` al final):
  ```text
  https://nexocaja-api.onrender.com/api
  ```
- **Environments:** `Production` y `Preview`

> **Obligatorio:** cada vez que cambies `VITE_API_URL` en Vercel debes ir a **Deployments → Redeploy**, porque Vite incrusta la variable en tiempo de compilación.

---

## 5. Verificación Post-Despliegue

1. **Verificar CORS desde terminal (opcional):**
   ```powershell
   curl.exe -i -X OPTIONS "https://nexocaja-api.onrender.com/api/auth/login" `
     -H "Origin: https://nexocaja.vercel.app" `
     -H "Access-Control-Request-Method: POST" `
     -H "Access-Control-Request-Headers: content-type,authorization"
   ```
   Debe responder `HTTP/1.1 204 No Content` incluyendo la cabecera:
   `access-control-allow-origin: https://nexocaja.vercel.app`

2. **Probar inicio de sesión en `https://nexocaja.vercel.app/login`:**
   - Verifica en *DevTools → Network* que la petición vaya a `https://nexocaja-api.onrender.com/api/auth/login` (con `/api`).
   - Credenciales iniciales creadas por `seed.ts`: `admin@nexocaja.local` / `Admin123*`.

3. **Seguridad y usuario para pruebas de cliente:**
   - Cambia la contraseña del administrador por defecto si el entorno tendrá datos reales.
   - Crea un usuario dedicado para el cliente desde **Administración → Usuarios** (`/app/users`) con el rol adecuado (`ADMIN` para probar todo incluido aprobaciones de crédito, o `CASHIER` para ventanilla).
   - Antes de entregar el enlace al cliente, abre `https://nexocaja.vercel.app` 1 minuto antes si Render está en plan gratuito para despertar la API.

---

## 6. Alternativa: Despliegue Completo con Docker Compose (VPS)

Si decides migrar todo a un servidor único (VPS / EC2) usando [docker-compose.yml](../../docker-compose.yml):

```bash
docker compose up --build -d
docker compose exec backend pnpm prisma migrate deploy
# Opcional primera vez:
docker compose exec backend pnpm prisma db seed
```

Servicios expuestos por defecto:
- **Frontend (Nginx):** puerto `5173` (mapeado al `80` del contenedor)
- **Backend (NestJS):** puerto `3000`
- **PostgreSQL 17:** puerto `5435`

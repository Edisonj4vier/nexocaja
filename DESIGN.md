# NexoCaja — Sistema de Caja Comunitaria: Guía de Diseño Institucional

> Documento de Dirección de Diseño (Design System Direction) conforme al estándar antislop (R-37, R-31).

---

## 1. Identidad y Contexto Institucional

**NexoCaja** es una plataforma core financiero para Cajas de Ahorro y Crédito Comunitarias en Ecuador. Su propósito es garantizar precisión, auditabilidad, soberanía de datos y confianza para socios, cajeros y administradores.

- **Audiencia principal:** Cajeros en ventanilla, oficiales de crédito, administradores de cooperativas y socios comunitarios.
- **Tono y Personalidad:** Institucional, sobrio, confiable, eficiente y rigurosamente estructurado.
- **Enfoque de Experiencia:** Alta densidad de información legible, respuesta inmediata en ventanilla de caja, prevención de errores humanos y validación estricta de documentos oficiales ecuatorianos (Cédula de Identidad, RUC, cuentas bancarias).

---

## 2. Declaración de Diales (Liveliness Dials)

| Dial | Nivel | Justificación de Diseño |
| :--- | :---: | :--- |
| **ENERGY** | **1 (Calm)** | Interfaz financiera donde prima la claridad de saldos, débitos, créditos y arqueos. No compite con el cajero ni genera fatiga visual. |
| **RHYTHM** | **2 (Balanced)** | Estructura predecible con cuadrículas de balances, tablas densas y diálogos modulares para operaciones críticas (apertura/cierre de caja, wizard de socios). |
| **MOTION** | **1 (Subtle)** | Transiciones funcionales de 150-200ms para estados interactivos (hover, modales, alertas). Cero distracciones o paralajes innecesarios. |

**Lectura de Diseño (Design Read):**
> *Sistema web transaccional financiero para cajas de ahorro comunitarias, con lenguaje visual sobrio y corporativo, dial ENERGY 1 / RHYTHM 2 / MOTION 1.*

---

## 3. Paleta de Colores (R-29)

Se mantiene una paleta estricta de 3 colores base institucionales + acentos funcionales semánticos:

### Colores Base
1. **Verde Esmeralda Comunitario (Brand Primary):**
   - `#059669` (`emerald-600`) / Hover `#047857` (`emerald-700`)
   - *Razón:* Identidad cooperativa, crecimiento sostenible y confianza comunitaria.
2. **Azul Pizarra Oscuro / Zinc (Brand Dark):**
   - `#0F172A` (`slate-900`) / `#18181B` (`zinc-900`)
   - *Razón:* Estabilidad institucional, encabezados ejecutivos y tipografía principal de alto contraste.
3. **Fondos Neutros y Superficies:**
   - Modo Claro: `#F8FAFC` (`slate-50`) / `#FFFFFF` (superficies de tarjetas y tablas)
   - Modo Oscuro: `#09090B` (`zinc-950`) / `#18181B` (`zinc-900`)

### Acentos Funcionales Semánticos
- **Depósitos / Liquidez Positiva:** `#10B981` (`emerald-500`) / Badge `bg-emerald-50 text-emerald-700`
- **Retiros / Salidas de Efectivo:** `#F43F5E` (`rose-500`) / Badge `bg-rose-50 text-rose-700`
- **Estados de Alerta / Cajas Cerradas:** `#F59E0B` (`amber-500`) / Badge `bg-amber-50 text-amber-700`
- **Reportes y Auditoría:** `#2563EB` (`blue-600`) / Badge `bg-blue-50 text-blue-700`

---

## 4. Tipografía y Jerarquía

- **Tipografía de Interfaz (Sans-serif):** `Inter, system-ui, -apple-system, sans-serif`
  - Uso: Navegación, títulos, formularios, etiquetas y contenido general.
  - Pesos: Regular (400) para lectura; Medium (500) para labels de formulario; SemiBold (600) para encabezados de tabla; Bold (700) para títulos y balances principales.
- **Tipografía Numérica y Transaccional (Monospace):** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
  - Uso exclusivo: Números de cuenta, cédulas/RUC, importes monetarios (`$1,250.00`), hashes de seguridad y códigos de transacción.
  - *Razón:* Alineación tabular perfecta para auditoría contable y verificación visual sin ambigüedades.

---

## 5. Elevación, Contorno y Capas (R-10, R-11, R-12)

- **Capas y Transparencias:** Glassmorphism limitado estrictamente a la barra superior (`header: backdrop-blur-md`). Las tarjetas y tablas emplean fondos sólidos para máxima nitidez y rendimiento de renderizado.
- **Bordes:** `border border-zinc-200 dark:border-zinc-800`.
- **Radios de Borde:**
  - `rounded-lg` (8px) para botones, inputs y selects.
  - `rounded-xl` (12px) para contenedores y tarjetas.
  - `rounded-2xl` (16px) para diálogos modulares y popovers.
  - *Prohibición:* Evitar componentes completamente en píldora (`rounded-full`) salvo badges de estado e iconos de avatar/acción unitaria.
- **Sombras:** Sombras mínimas funcionales (`shadow-xs` en reposo, `shadow-sm` en hover). Cero sombras flotantes gigantes sin propósito de elevación.

---

## 6. Accesibilidad y Estándares de Usabilidad (R-21, R-25, R-32)

- **Contraste de Texto:** Ratio mínimo de **4.5:1** (WCAG AA) para texto estándar sobre fondos claros y oscuros. No se permite `text-slate-400` para texto de lectura en fondo blanco (`text-slate-500` / `text-zinc-500` mínimo).
- **Modo Oscuro Accesible:** Soporte completo de modo Claro y Oscuro con selector accesible (`Sun`/`Moon`) en barra principal y persistencia en `localStorage`.
- **Navegabilidad por Teclado:** Foco visible en todos los controles mediante `focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2`. Diálogos cerrables con `Escape`.
- **Estandarización de Datos:** Nombres de personas, razones sociales y tipos de documento normalizados en mayúsculas sostenidas para evitar discrepancias de búsqueda y ordenamiento.


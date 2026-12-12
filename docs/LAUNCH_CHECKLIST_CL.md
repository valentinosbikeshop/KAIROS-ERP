# Checklist de Lanzamiento Comercial en Chile — FIGURA ERP

**Estado actual del software:** Maqueta productiva 100% operativa en modo Demo Sandbox (`/demo`), rutas públicas (`/welcome`, `/terms`, `/privacy`, `/reset-password`), motor financiero SII en vivo (`/api/fx`) y respaldos determinísticos sin credenciales externas (`fallbackMode: true`).  
**Propósito de este documento:** Secuencia accionable paso a paso para completar los trámites legales, tributarios, comerciales y de infraestructura externos necesarios antes de abrir tráfico y cobros reales en Chile.

---

## 0. RECORDATORIO PENDIENTE AL CONSTITUIR LA EMPRESA (SpA)

> **Estado actual:** Constitución societaria **pendiente** por decisión del fundador. Cuando constituya la empresa y lo indique en el chat, ejecute estos 5 hitos para abrir operación comercial 100% pública:
>
> 1. **Constitución & SII:** Constituir SpA (*Tu Empresa en un Día* o notaría), obtener RUT empresarial, realizar Inicio de Actividades ante el SII (`620100` / `631100`), acreditar domicilio tributario y abrir cuenta corriente bancaria empresa.
> 2. **Identidad Legal y Dominio Turn-Key en Código (`src/lib/constants.ts`):** Actualizar en un único archivo `CANONICAL_FALLBACK_DOMAIN` / `CANONICAL_FALLBACK_SITE_URL` y `LEGAL_ENTITY_CONFIG` (`isConstituted: true`, `legalName`, `rut`, `address`, `privacyEmail`, `legalEmail`, `supportEmail`, `alertFromEmail`, `inboundInvoicesEmail`); `/terms`, `/privacy`, `robots.ts`, `sitemap.ts`, `layout.tsx` y correos transaccionales consumirán esos datos automáticamente.
> 3. **Khipu Productivo:** Habilitar cuenta comercio Khipu con la SpA, cargar `KHIPU_API_KEY` y `KHIPU_WEBHOOK_SECRET` en Vercel Production y ejecutar prueba real de \$1.000 CLP.
> 4. **Dominio `.cl`, Correo Anti-Spam & Ley 21.719:** Registrar dominio en NIC Chile, apuntar DNS en Vercel (`NEXT_PUBLIC_SITE_URL`), configurar subdominio transaccional `notificaciones.<dominio>.cl` en Resend (`SPF` + `DKIM 2048-bit` + `DMARC p=quarantine`), cargar `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `SAAS_ALERT_FROM_EMAIL`, `SAAS_REPLY_TO_EMAIL`, `SUPPORT_ACTION_SECRET` y activar casilla oficial `privacidad@` para solicitudes ARCO+.
> 5. **Facturación Electrónica SII de Suscripciones FIGURA HQ (DTE 33 / 39 / 46):** Habilitar cuenta en **SimpleAPI** o **Haulmer / OpenFactura**, cargar folios CAF del SII (33 Factura, 39 Boleta, 46 Compra Extranjera) y configurar `DTE_PROVIDER` (`simpleapi` o `haulmer`) + su API key en Vercel para documentar exclusivamente los cobros SaaS de FIGURA HQ (los módulos ERP de empresas clientes continúan operando como proyección referencial sin timbraje DTE). Los recibos previos (`receipt_only`) se promoverán automáticamente en la cola cloud.

---

## 1. Constitución Empresarial y Tributaria (SII)

- [ ] **Constituir sociedad comercial en Chile** (recomendado **SpA** — Sociedad por Acciones — vía *Tu Empresa en un Día* o escritura pública ante notario), definiendo objeto social orientado a desarrollo y licenciamiento de software SaaS, tecnología y asesoría empresarial.
- [ ] **Obtener RUT de la empresa** y habilitar clave tributaria en el portal del **Servicio de Impuestos Internos (SII)**.
- [ ] **Realizar Inicio de Actividades ante el SII** seleccionando el giro comercial de software/SaaS (por ejemplo, código `620100` — Actividades de programación informática / `631100` — Procesamiento de datos, hospedaje y actividades conexas, verificando la vigencia con su contador).
- [ ] **Acreditar domicilio tributario** y verificar actividades en el SII para evitar restricciones en la emisión de documentos tributarios.
- [ ] **Habilitar emisión de Boletas y Facturas Electrónicas de suscripción** (en el portal gratuito del SII o mediante software emisor externo conectado al SII) para documentar los cobros mensuales en CLP (IVA 19% incluido) a los clientes suscritos a **Operación Esencial ($39.990)**, **Crecimiento Inteligente IA ($79.990)**, **Corporativo & Escala ($139.990)** o **A tu Medida (desde $16.990)**.
- [ ] **Abrir cuenta corriente bancaria empresa** a nombre de la razón social (requerida para recaudación comercial en Khipu y conciliación tributaria).

---

## 2. Nota Explícita de Alcance Tributario (ERP Tenants sin DTE vs. Facturación SaaS de FIGURA HQ)

> **Aclaración contractual y técnica obligatoria para el equipo comercial y clientes:**
>
> - **Lo que FIGURA ERP hace para empresas clientes (alcance referencial sin timbraje DTE):** calcula automáticamente Neto / IVA 19% (`/ 1,19`), partidas exentas (Art. 12 E N°8 Sociedades de Profesionales y Art. 12 E N°17 Exportación Turística), gastos reembolsables (Art. 16 DL 825), retenciones de Boletas de Honorarios (15,25% Ley N° 21.133 año 2026), conciliación de cartola bancaria / Registro de Compras y Ventas (RCV) importado en CSV/Excel, y proyección mensual referencial de gestión del **Formulario 29 (F29)** con exportación contable en Excel.
> - **Lo que FIGURA ERP NO hace en representación de las ventas de los tenants:** FIGURA **no actúa como emisor autorizado ni timbrador directo de Documentos Tributarios Electrónicos (DTE)** ante el SII para las operaciones comerciales de sus empresas clientes. Cada empresa cliente emite sus propias facturas/boletas ante el SII mediante el portal SII o su emisor DTE externo.
> - **Lo que FIGURA HQ sí emitirá al constituirse la SpA (facturación propia del SaaS):** una vez constituida la SpA y habilitado `DTE_PROVIDER` (`simpleapi` o `haulmer`) en `/saas-hq`, FIGURA HQ emitirá los DTE oficiales (33 / 39 / 46) exclusivamente para documentar las **suscripciones SaaS contratadas directamente con FIGURA**, promoviendo los recibos internos (`receipt_only`) en la cola cloud.
> - **Acción recomendada:** mantener visible esta distinción entre *gestión referencial del tenant* y *facturación SaaS propia de FIGURA HQ* en la comunicación comercial, en `/terms` (Sección 4) y en el onboarding de clientes.

---

## 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`)

- [ ] **Adquirir dominio oficial en Chile** (`.cl` en [NIC Chile](https://www.nic.cl/) y opcionalmente `.com` para protección de marca).
- [ ] **Asociar el dominio en Vercel** (*Project Settings → Domains*) y configurar los registros DNS (`A` / `CNAME`) indicados por Vercel en el panel de NIC Chile o su proveedor DNS.
- [ ] **Verificar emisión automática de certificado SSL/TLS** (HTTPS forzado, HSTS activo desde `next.config.mjs`).
- [ ] **Configurar `NEXT_PUBLIC_SITE_URL`** en Vercel con la URL pública exacta sin barra final (ejemplo: `https://app.tudominio.cl`). Esta variable construye las URLs de retorno y notificación (`return_url`, `cancel_url`, `notify_url`) en `/api/billing/checkout`.
- [ ] **Configurar subdominio transaccional Anti-Spam en Resend y DNS (`notificaciones.tudominio.cl`):**
  - **SPF (`TXT` en `send.notificaciones.tudominio.cl` o `notificaciones`):** `v=spf1 include:amazonses.com ~all` (según registro entregado por Resend).
  - **DKIM 2048-bit (`TXT` en `resend._domainkey.notificaciones.tudominio.cl`):** clave pública RSA 2048-bit provista por Resend.
  - **DMARC (`TXT` en `_dmarc.tudominio.cl`):** `v=DMARC1; p=quarantine; adkim=r; aspf=r; rua=mailto:dmarc@tudominio.cl`.
  - **Webhook de rebotes Resend:** apuntar `https://app.tudominio.cl/api/webhooks/resend` para eventos `email.bounced` y `email.complained` y guardar el signing secret en `RESEND_WEBHOOK_SECRET`.
  - Validar en `/saas-hq` con el botón **"Verificar DNS en vivo"**.
- [ ] **Configurar correo corporativo en el dominio** (Google Workspace o Zoho Mail) para soporte (`SAAS_REPLY_TO_EMAIL=soporte@tudominio.cl`) y canal de privacidad oficial (`privacidad@tudominio.cl`).

---

## 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`)

- [ ] **Crear cuenta de comercio en Khipu** con los datos de la empresa constituida (RUT empresa, escritura/estatuto, representante legal y cuenta corriente empresa para liquidación de abonos).
- [ ] **Obtener credenciales productivas de Khipu API v3** desde el panel de desarrollador de Khipu:
  - `KHIPU_API_KEY` (usada en header `x-api-key` contra `https://payment-api.khipu.com/v3/payments`).
  - `KHIPU_WEBHOOK_SECRET` (usada para verificar la firma HMAC-SHA256 `X-Khipu-Signature: t=...,s=...` con ventana anti-replay de 10 minutos en `src/lib/khipu.ts`).
- [ ] **Configurar el endpoint de webhook en Khipu**:
  - URL pública: `https://app.tudominio.cl/api/webhooks/khipu` (versión de notificación `3.0`, método `POST`).
  - Verificar que `/api/webhooks/khipu` esté accesible públicamente (ya incluido en la lista pública de `src/middleware.ts`).
- [ ] **Cargar `KHIPU_API_KEY` y `KHIPU_WEBHOOK_SECRET` en Vercel** (entorno *Production*).
- [ ] **Validar activación en `/api/plans`**: confirmar que el endpoint retorna `"khipuReady": true` y `"khipuWebhookReady": true`.
- [ ] **Ejecutar prueba real End-to-End de `$1.000 CLP` antes de abrir tráfico**:
  1. Crear una orden o suscripción de prueba controlada por `$1.000 CLP` desde una cuenta de validación.
  2. Completar la transferencia bancaria real en Khipu.
  3. Confirmar recepción HTTP `200` del webhook `/api/webhooks/khipu`, registro `paid` en `billing_payments`, activación automática de `subscription_tier` / `subscription_status = 'active'` y registro del ciclo anual (`subscription_annual_anchor_at`, `subscription_uf_baseline`, `subscription_locked_price_clp`).
  4. Verificar la liquidación en la cuenta bancaria empresa.

---

## 5. Infraestructura Vercel Pro

- [ ] **Actualizar plan de Vercel a Pro** (requerido para operación comercial, mayor límite de ejecución en funciones serverless de OCR/IA y crons confiables).
- [ ] **Configurar todas las variables de entorno** en *Vercel → Project → Settings → Environment Variables* (referencia exacta en `.env.example`):
  - `NEXT_PUBLIC_SITE_URL`
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `GEMINI_API_KEY`
  - `KHIPU_API_KEY`
  - `KHIPU_WEBHOOK_SECRET`
  - `CRON_SECRET`
  - `MFA_EMAIL_COOKIE_SECRET`
  - `INBOUND_INVOICE_SECRET` (si usa conciliación por webhook de facturas)
- [ ] **Configurar `CRON_SECRET`** (token aleatorio seguro, mínimo 32–64 caracteres hex). En producción (`NODE_ENV=production`), `src/app/api/cron/keep-alive/route.ts` exige `Authorization: Bearer <CRON_SECRET>` para ejecutar el mantenimiento diario.
- [ ] **Verificar Cron Schedule en `vercel.json`**:
  - Confirmar que la tarea `0 10 * * *` apuntando a `/api/cron/keep-alive` aparece activa en *Vercel → Cron Jobs*, ejecutando limpieza de datos demo antiguos (`>24h`) y transición *Soft-Lock* (`past_due`, sin borrado de datos) para suscripciones vencidas.
- [ ] **Validar headers de seguridad HTTP** (`next.config.mjs`):
  - Confirmar en respuestas productivas la presencia de `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Content-Security-Policy` (`connect-src 'self' https://*.supabase.co wss://*.supabase.co`, `img-src 'self' data: blob: https://*.supabase.co`).

---

## 6. Base de Datos y Auth Supabase Pro

- [ ] **Actualizar proyecto Supabase a Plan Pro**:
  - Habilitar respaldos diarios automáticos y **PITR (Point-in-Time Recovery)** para protección ante incidentes.
  - Eliminar el riesgo de pausa por inactividad de la capa gratuita.
- [ ] **Aplicar todas las migraciones SQL de `supabase/migrations/` en estricto orden cronológico** en la base productiva, asegurando especialmente:
  - `supabase/migrations/20261127_security_rls_hardening.sql` (RLS y triggers de integridad)
  - `supabase/migrations/20261128_pricing_and_packaging_v3.sql`
  - `supabase/migrations/20261129_launch_readiness.sql` (columnas `subscription_annual_anchor_at`, `subscription_uf_baseline`, `subscription_locked_price_clp`, `include_company_bank_details`, `quote_metadata`, trigger `guard_organizations_update` y catálogo definitivo `v4` en CLP).
  - `supabase/migrations/20261130_rbac_rls_and_branding_hardening.sql` (alineación RLS multi-rol Scale en `master_costs`/`events`/`event_items`/`profiles`, eliminación de política legada `organizations_update` y plan-gating directo de `logo_url`/`bank_info`/Marca Blanca en `guard_organizations_update()`).
  - `supabase/migrations/20261206_figura_hq_and_autonomous_saas_ops.sql` (tablas `saas_revenues`, `saas_expenses`, `saas_dte_queue`, `saas_f29_periods`, `saas_ai_usage_ledger`).
  - `supabase/migrations/20261207_zero_trust_security_and_rls_aal2.sql` (rate limiting distribuido `security_rate_limits`, `vertical_workspaces` + RLS, políticas `AS RESTRICTIVE` para AAL2, `is_super_admin()` estricto, bucket privado `facturas` y triggers endurecidos).
  - `supabase/migrations/20261208_autonomous_dte_antispam_and_support_ai.sql` (perfil tributario `billing_*`, cola DTE con backoff y `saas_dte_caf`, `saas_email_suppressions`, `saas_email_outbox`, cuota soporte `consume_support_quota`, `saas_support_events`, `saas_support_tickets` y bucket privado `billing_documents`).
- [ ] **Configurar Authentication URLs en Supabase** (*Authentication → URL Configuration*):
  - **Site URL:** `https://app.tudominio.cl`
  - **Redirect URLs permitidas:**
    - `https://app.tudominio.cl/api/auth/callback`
    - `https://app.tudominio.cl/reset-password`
    - `https://app.tudominio.cl/dashboard`
- [ ] **Configurar SMTP propio en Supabase Auth** (Resend / Postmark / Google Workspace) para evitar límites de envío de correos de confirmación y recuperación de contraseña (`/reset-password`).
- [ ] **Verificar Storage Buckets y Policies**:
  - Confirmar existencia y políticas RLS del bucket `facturas` (usado para respaldo documental en `src/components/events/event-items-table.tsx`), restringiendo acceso por organización (`organization_id`) y límites de tamaño.
  - Confirmar que los logotipos corporativos subidos vía `/account` (normalizados en `data:image/png` o alojados en `https://*.supabase.co/...`) y los ejemplos de cotización en `bank_info.__saas_config.quote_examples` persisten correctamente y pasan `guard_organizations_update()`.
- [ ] **Auditar Row-Level Security (RLS)** en Supabase:
  - Verificar que todas las tablas operativas (`organizations`, `profiles`, `events`, `event_items`, `master_costs`, `billing_payments`, `audit_logs`) tienen `RLS ENABLED` y no exponen datos entre distintos `organization_id`.
  - Confirmar que la organización fundadora **DUO Producciones** conserva su estado exento intacto (`is_exempt = true`).

---

## 7. Google Gemini API (Facturación y Cuotas)

- [ ] **Activar Billing (Facturación) en Google Cloud / Google AI Studio** para el proyecto asociado a la aplicación.
- [ ] **Generar `GEMINI_API_KEY` productiva** con restricciones adecuadas y cargarla en Vercel (*Production* / *Preview*).
- [ ] **Configurar presupuestos y alertas de gasto** en Google Cloud Billing (alertas al 50%, 80% y 100% del presupuesto mensual proyectado según el modelo de costos unitarios en `docs/PRICING_AUDIT_CL.md`).
- [ ] **Verificar comportamiento de respaldo**:
  - Con `GEMINI_API_KEY` activa, `/api/ai/draft-assistant`, `/api/ai/suggest-costs`, `/api/ai/financial-advisor`, `/api/parse-file` y `/api/admin/quote-examples` ejecutan inferencia real y OCR sobre PDF/Excel/imágenes.
  - Mientras la facturación no esté activa o ante caídas transitorias de cuota, el sistema opera sin errores `500/503` mediante el modo respaldo determinístico (`fallbackMode: true`).

---

## 8. Cumplimiento Legal y Comercial (Chile)

- [ ] **Adecuación formal a Ley N° 19.628 y Ley N° 21.719 (Protección de Datos Personales)**:
  - Designar responsable de datos / delegado de privacidad y habilitar casilla oficial operativa (`privacidad@tudominio.cl`) para recibir solicitudes ARCO+ (Acceso, Rectificación, Cancelación, Oposición y Portabilidad).
- [ ] **Actualizar identificación legal oficial en `src/lib/constants.ts` (`LEGAL_ENTITY_CONFIG` y `CANONICAL_FALLBACK_DOMAIN`):**
  - Reemplazar los valores iniciales (`isConstituted: false`, `legalName`, `rut`, `address`, `privacyEmail`, `legalEmail`, `supportEmail`, `alertFromEmail`, `inboundInvoicesEmail`) con la **Razón Social definitiva**, **RUT de la empresa**, **domicilio comercial en Chile** y correos oficiales del dominio definitivo, los cuales se propagan automáticamente a `/terms` (`src/app/terms/page.tsx`) y `/privacy` (`src/app/privacy/page.tsx`).
- [ ] **Verificar visibilidad de la cláusula comercial CLP + UF observada**:
  - Confirmar en `/welcome`, modal de detalle de planes (`PlanDetailModal`), `/billing`, `/register` y `/terms` (Sección 2) la regla `CLP_FIXED_ANNUAL_UF_OBSERVADA`: precio fijo en CLP (IVA 19% incluido) durante los 12 meses de cada ciclo anual y renovación anual ajustada según la variación de la **UF observada** publicada por el Banco Central de Chile.
- [ ] **Validar flujo de aceptación digital `/q/[token]`**:
  - Confirmar que la aceptación de cotizaciones por parte de clientes finales registra nombre, correo, timestamp y validación de RUT Módulo 11, manteniendo desmarcada por defecto la casilla de datos bancarios (`include_company_bank_details = false`).

---

## 9. Verificación Pre-Apertura (Smoke Go-Live Secuencial)

Ejecutar en orden estricto inmediatamente después de cargar todas las credenciales reales en Producción:

1. [ ] **Build y verificación técnica previa al deploy:**
   - `npx tsc --noEmit` → 0 errores.
   - `npm run lint` → 0 errores.
   - `node --test tests/unit/*.mjs` → 100% PASS.
   - `npm run build` → 0 errores.
2. [ ] **Salud pública y endpoints críticos en dominio productivo:**
   - `GET https://app.tudominio.cl/welcome` → HTTP `200`, 9 rubros y 4 planes CLP (`$0 / $39.990 / $79.990 / $139.990`).
   - `GET https://app.tudominio.cl/terms` y `/privacy` y `/reset-password` → HTTP `200`.
   - `GET https://app.tudominio.cl/api/fx?refresh=1` → HTTP `200` con `ufClp` y `usdClp` actualizados (`source: "mindicador"`).
   - `GET https://app.tudominio.cl/api/plans` → HTTP `200` con `"usingDatabaseTables": true`, `"khipuReady": true`, `"khipuWebhookReady": true`.
3. [ ] **Auth y Recuperación de Contraseña:**
   - Registrar cuenta de prueba nueva → completar onboarding → validar aislamiento multi-tenant.
   - Probar flujo completo de `/reset-password` con correo real recibido.
4. [ ] **Cuenta, Logo, Cotización, PDF y Portal `/q`:**
   - En `/account`, subir logotipo propio, configurar datos bancarios y cargar ejemplos de cotización (PDF/Excel/imagen/texto).
   - Crear proyecto en `CLP`, `UF` y `USD`; confirmar que la casilla de datos bancarios parte desmarcada; exportar PDF y validar logo con proporción intacta.
   - Compartir `/q/[token]` y aprobar con RUT Módulo 11 válido.
5. [ ] **IA y OCR Productivo:**
   - Probar `/api/parse-file` y asistente IA en borrador confirmando consumo real de Gemini API (sin `fallbackMode` inesperado cuando la cuota está activa).
6. [ ] **Pago Real Khipu `$1.000 CLP` y Cron Keep-Alive:**
   - Completar transacción de `$1.000 CLP` vía Khipu y verificar activación por webhook.
   - Ejecutar llamada autenticada a `/api/cron/keep-alive` con `Authorization: Bearer <CRON_SECRET>` → HTTP `200` (`"status": "active"`).
7. [ ] **Demo Sandbox aislada:**
   - Abrir `/demo` en ventana incógnito y confirmar que opera 100% en caché local sin llamadas a `*.supabase.co`, con selector de Plan + Rubro en el Paso 1 del guía y resumen de brechas al final de cada sección.

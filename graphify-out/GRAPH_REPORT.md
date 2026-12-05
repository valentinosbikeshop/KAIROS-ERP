# Graph Report - resilient-volta  (2026-12-05)

## Corpus Check
- 233 files · ~309,639 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 1589 nodes · 6895 edges · 56 communities (51 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 17 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `75a3ad7a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- FiguraGuideBot.tsx
- package.json
- m5-tier5-hardening.test.mjs
- ai-optimizer.ts
- IndustryType
- Button
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- industry-demo-datasets.ts
- admin.ts
- .eslintrc.json
- m2-pricing-entitlements.test.mjs
- useWorkspaceConfig
- vercel.json
- cost-metadata.ts
- createAdminClient
- devDependencies
- governance/page.tsx
- tier4-scenarios.spec.mjs
- allowScripts
- scripts
- public-site-shell.tsx
- client-quote-pdf-dialog.tsx
- Button
- getSantiagoDateString
- rubros-page-client.tsx
- constants.ts
- LocalQueryBuilder
- company-branding-dialog.tsx
- Event
- demo/page.tsx
- local-demo-client.ts
- fixtures.mjs
- m3-account-ai-pdf.test.mjs
- harness.mjs
- Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile
- tailwind.config.ts
- audit.ts
- client-quote-pdf-dialog.tsx
- app/layout.tsx
- planes-page-client.tsx
- treasury/page.tsx
- Checklist de Lanzamiento Comercial en Chile — FIGURA ERP
- src/middleware.ts
- m6-santiago-date.test.mjs
- plataforma-page-client.tsx
- database.ts
- 2. Análisis Profundo por Vertical y Especificación de Fórmulas
- use-user.ts
- utils.ts
- createClient
- vertical-modules.ts

## God Nodes (most connected - your core abstractions)
1. `Button` - 140 edges
2. `cn()` - 127 edges
3. `Badge()` - 93 edges
4. `react` - 92 edges
5. `next` - 84 edges
6. `useWorkspaceConfig()` - 84 edges
7. `formatCLP()` - 83 edges
8. `lucide-react` - 81 edges
9. `CardContent` - 79 edges
10. `Card` - 77 edges

## Surprising Connections (you probably didn't know these)
- `8. Cumplimiento Legal y Comercial (Chile)` --references--> `PlanDetailModal()`  [INFERRED]
  docs/LAUNCH_CHECKLIST_CL.md → src/components/billing/plan-detail-modal.tsx
- `Matriz Comparativa Consolidada (9 Verticales)` --references--> `IndustryType`  [INFERRED]
  docs/COMPETITOR_VERTICAL_BENCHMARK.md → src/types/database.ts
- `Direct Autonomous Execution Directive` --references--> `main()`  [INFERRED]
  .agents/rules/autonomous_execution.md → tests/e2e/run-all.mjs
- `CompanyRow` --inherits--> `Organization`  [EXTRACTED]
  src/app/(dashboard)/governance/page.tsx → src/types/database.ts
- `CompanyBrandingDialogProps` --references--> `Organization`  [EXTRACTED]
  src/components/governance/company-branding-dialog.tsx → src/types/database.ts

## Import Cycles
- 3-file cycle: `src/lib/cost-metadata.ts -> src/lib/utils.ts -> src/lib/finance-core.ts -> src/lib/cost-metadata.ts`

## Communities (56 total, 5 thin omitted)

### Community 0 - "FiguraGuideBot.tsx"
Cohesion: 0.06
Nodes (51): framer-motion, DashboardLayout(), FiguraGuideBot, FeatureLockCardProps, TierWorkspaceBanner(), DemoPlanGapFeature, getSectionPlanGapSummary(), NEXT_TIER_MAP (+43 more)

### Community 1 - "package.json"
Cohesion: 0.12
Nodes (16): name, private, version, autoprefixer, canvas-confetti, clsx, eslint, eslint-config-next (+8 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.12
Nodes (9): dynamic, runtime, collectNodes(), __dirname, extractText(), __filename, repoRoot, resolve() (+1 more)

### Community 3 - "ai-optimizer.ts"
Cohesion: 0.07
Nodes (59): @google/genai, buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), hasUsableStyleProfile(), POST(), resolveStyleProfileForRequest() (+51 more)

### Community 4 - "IndustryType"
Cohesion: 0.29
Nodes (10): PlanDetailModalProps, PlansMatrixProps, PlanesPageClientProps, RubrosPageClientProps, IndustryBlueprint, VerticalModuleMeta, IndustryType, OperationMode (+2 more)

### Community 5 - "Button"
Cohesion: 0.19
Nodes (33): CostsPage(), CostFormDialog(), CostFormDialogProps, CostsTableProps, buildDuoPresetOverride(), buildProposalRow(), currIsBoleta(), ProposalItem (+25 more)

### Community 6 - "01 · Estrategia de Marca & Posicionamiento — FIGURA"
Cohesion: 0.04
Nodes (41): 01 · Estrategia de Marca & Posicionamiento — FIGURA, 1. Génesis del Nombre (Identidad del Fundador), 2. Declaración de Posicionamiento, 3. Territorio de Marca & Arquetipo, 4. Los 9 Verticales Oficiales de FIGURA, 5. Tono de Voz & Reglas Editoriales (Cero "AI Slop"), Lista Negra de Clichés ("AI Slop" Prohibido), Principios de Redacción (+33 more)

### Community 7 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, forceConsistentCasingInFileNames, incremental, isolatedModules, jsx, lib (+11 more)

### Community 8 - "dependencies"
Cohesion: 0.10
Nodes (21): dependencies, canvas-confetti, class-variance-authority, clsx, framer-motion, @google/genai, html2canvas, jspdf (+13 more)

### Community 9 - "industry-demo-datasets.ts"
Cohesion: 0.13
Nodes (20): CostResourceType, StaffModality, DemoCostSeed, INDUSTRY_LIST, IndustryCapabilityHighlight, IndustryExpressTemplate, IndustryExpressTemplateItem, IndustryIconName (+12 more)

### Community 10 - "admin.ts"
Cohesion: 0.10
Nodes (24): zod, dynamic, generateInviteCode(), POST(), RegisterOwnerSchema, runtime, slugify(), dynamic (+16 more)

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.07
Nodes (21): nextConfig, typescript, ../../src/app/welcome/_components/industry-data.ts, __dirname, __filename, repoRoot, resolve(), tryResolveFile() (+13 more)

### Community 13 - "useWorkspaceConfig"
Cohesion: 0.18
Nodes (33): EventDetailPage(), ReportPage(), AiSuggestionsGrid(), emptySuggestion, GridAction, ConsolidateDialog(), DemoAiChatbotUpsell(), EventItemsTable() (+25 more)

### Community 18 - "cost-metadata.ts"
Cohesion: 0.10
Nodes (24): @tanstack/react-table, PublicQuoteData, CostColumnOptions, getColumns(), RESOURCE_BADGE_STYLES, ResourceIcon(), AiSuggestionsGridProps, EventItemsTableProps (+16 more)

### Community 19 - "createAdminClient"
Cohesion: 0.08
Nodes (56): BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, generateInviteCode(), GET(), isAuthorizedSuperAdmin(), PATCH() (+48 more)

### Community 20 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+5 more)

### Community 21 - "governance/page.tsx"
Cohesion: 0.13
Nodes (42): CompanyRow, GovernancePage(), SeatSummary, UserRow, UsersManagementSection(), UsersManagementSectionProps, CostsTable(), ACTION_OPTIONS (+34 more)

### Community 22 - "tier4-scenarios.spec.mjs"
Cohesion: 0.13
Nodes (38): assertChileanFormat(), assertPdfContains(), assertPdfHasBankDetails(), assertPdfHasLogo(), assertPdfOmitsBankDetails(), assertPdfOmitsLogo(), downloadToBuffer(), extractDrawnImagesFromPdf() (+30 more)

### Community 23 - "allowScripts"
Cohesion: 0.33
Nodes (6): allowScripts, core-js, @google/genai, protobufjs, unrs-resolver, wnrs-resolver

### Community 24 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test:e2e

### Community 25 - "public-site-shell.tsx"
Cohesion: 0.16
Nodes (14): FOOTER_COLUMNS, PUBLIC_NAV, PublicSiteShell(), SiteFooter(), SiteThemeContext, SiteThemeValue, ThemeMode, ThemeToggle() (+6 more)

### Community 26 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.11
Nodes (35): pdf-parse, ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), classifyFileType(), DELETE(), dynamic, extractTextFromUploadedFile() (+27 more)

### Community 27 - "Button"
Cohesion: 0.06
Nodes (148): class-variance-authority, lucide-react, react, recharts, LoginPage(), MfaChallengePage(), PendingPage(), RegisterPage() (+140 more)

### Community 28 - "getSantiagoDateString"
Cohesion: 0.14
Nodes (23): dynamic, GET(), runtime, fetchFxEndpoint(), isValidRatesPayload(), listeners, notifyListeners(), readStoredFx() (+15 more)

### Community 29 - "rubros-page-client.tsx"
Cohesion: 0.31
Nodes (9): metadata, RubrosPage(), RubrosPageProps, INDUSTRY_ICONS, RubrosContent(), RubrosPageClient(), INDUSTRY_BLUEPRINTS, getVerticalModuleIcon() (+1 more)

### Community 30 - "constants.ts"
Cohesion: 0.07
Nodes (38): next, @supabase/supabase-js, dynamic, runtime, SwitchCompanySchema, dynamic, GET(), runtime (+30 more)

### Community 31 - "LocalQueryBuilder"
Cohesion: 0.10
Nodes (4): evaluateSingleCondition(), getColumnValue(), LocalQueryBuilder, matchLikePattern()

### Community 32 - "company-branding-dialog.tsx"
Cohesion: 0.36
Nodes (6): CompanyBrandingDialogProps, LogoUploadField(), LogoUploadFieldProps, SecondaryAccount, CompanyLogoMark(), fileToNormalizedPngDataUrl()

### Community 33 - "Event"
Cohesion: 0.16
Nodes (18): react-dom, EventTreasurySummary, BankReconcilerProps, ConsolidateDialogProps, DistributeInsumoDialogProps, EditEventDialogProps, EventCardProps, FloatingDraftAssistantProps (+10 more)

### Community 35 - "demo/page.tsx"
Cohesion: 0.50
Nodes (4): DemoEntryContent(), DemoEntryRedirectPage(), SAFE_DEMO_DESTINATIONS, VALID_DEMO_PLANS

### Community 36 - "local-demo-client.ts"
Cohesion: 0.19
Nodes (27): buildIndustryDemoDataset(), buildInitialDemoDatabase(), enableLocalDemoMode(), getDemoPlanModules(), getLocalDemoConfig(), getLocalDemoStats(), INDUSTRY_DEMO_COMPANIES, loadDb() (+19 more)

### Community 37 - "fixtures.mjs"
Cohesion: 0.12
Nodes (25): crc32(), CRC_TABLE, duoColegio2DiasText(), duoGenderRevealText(), duoMatrimonioCyberText(), { jsPDF }, makeCorruptPdfBuffer(), makeCorruptPngBuffer() (+17 more)

### Community 38 - "m3-account-ai-pdf.test.mjs"
Cohesion: 0.15
Nodes (6): jspdf, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 39 - "harness.mjs"
Cohesion: 0.11
Nodes (25): Direct Autonomous Execution Directive, buildChildEnv(), computeRutDv(), DEFAULT_PORT, DEMO_CONSENT_KEY, DEMO_STORAGE_KEY, DEMO_TOUR_COMPLETED_KEY, ensurePrimaryServer() (+17 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "tailwind.config.ts"
Cohesion: 0.50
Nodes (3): tailwindcss, tailwindcss-animate, config

### Community 43 - "audit.ts"
Cohesion: 0.13
Nodes (16): appendLocalDemoAuditLog(), AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, AuditAction, AuditActorContext, AuditEntityRef, AuditEntityType, AuditLogQueryFilters (+8 more)

### Community 44 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.06
Nodes (56): load(), BASE_QTY_BY_INDUSTRY, BaseQuantityConfig, GENERIC_VIATICO_ZONES, ParsedPaymentTerms, parsePaymentTerms(), PAYMENT_TERM_PRESETS, PaymentTermPreset (+48 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.33
Nodes (3): instrumentSerif, metadata, plusJakarta

### Community 46 - "planes-page-client.tsx"
Cohesion: 0.18
Nodes (13): dynamic, metadata, PlanesPage(), PlanesPageProps, FaqSection(), FaqSectionProps, FaqItem, PUBLIC_FAQS (+5 more)

### Community 47 - "treasury/page.tsx"
Cohesion: 0.09
Nodes (53): xlsx, AnalyticsPage(), CashflowChart, TreasuryPage(), TreasuryTab, detectScheduleConflicts(), CashflowBucket, readLocalDemoAuditLogs() (+45 more)

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.18
Nodes (10): 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (F29/RCV vs. Timbraje DTE), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas), 8. Cumplimiento Legal y Comercial (Chile) (+2 more)

### Community 49 - "src/middleware.ts"
Cohesion: 0.13
Nodes (20): @supabase/ssr, GET(), dynamic, runtime, EMAIL_MFA_COOKIE_NAME, EMAIL_MFA_TTL_SECONDS, fromBase64Url(), getSigningSecret() (+12 more)

### Community 50 - "m6-santiago-date.test.mjs"
Cohesion: 0.13
Nodes (13): playwright-core, assert(), findBrowserExecutable(), runAudit(), waitForServer(), __dirname, __filename, repoRoot (+5 more)

### Community 51 - "plataforma-page-client.tsx"
Cohesion: 0.18
Nodes (14): EmpresaPage(), metadata, metadata, PlataformaPage(), EmpresaContent(), EmpresaPageClient(), SECURITY_PILLARS, SII_ENGINEERING_SPECS (+6 more)

### Community 52 - "database.ts"
Cohesion: 0.07
Nodes (54): dynamic, isAuthorizedSuperAdmin(), PatchBodySchema, runtime, UpdateAddonSchema, UpdateOrgSubscriptionSchema, UpdatePlanSchema, CheckoutSchema (+46 more)

### Community 53 - "2. Análisis Profundo por Vertical y Especificación de Fórmulas"
Cohesion: 0.13
Nodes (14): 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm, 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`), 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`), 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`), 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`), 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`), 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`), 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`) (+6 more)

### Community 55 - "use-user.ts"
Cohesion: 0.17
Nodes (20): AUTH_ISOLATED_PREFIXES, BUS_EVENTS, canUseFastLocalDemoSync(), emit(), ensureAuthSubscription(), getServerSnapshot(), getSnapshot(), handleBusEvent() (+12 more)

### Community 58 - "utils.ts"
Cohesion: 0.20
Nodes (11): HomePage(), metadata, ArchitecturalFlowCanvas(), NODES, PATHS, SPRING, AI_COPILOTS, HomeContent() (+3 more)

### Community 60 - "createClient"
Cohesion: 0.14
Nodes (33): NewEventPage(), EventsPage(), TrashPage(), FeatureLockCard(), inferRequiredDemoTier(), TIER_VISUAL_META, EventForm(), onSubmit() (+25 more)

### Community 61 - "vertical-modules.ts"
Cohesion: 0.09
Nodes (30): useVerticalWorkspace(), UseVerticalWorkspaceOptions, WorkspaceSyncStatus, CateringIngredientRow, ConstruccionEdpPartida, ConsultoriaRoleRow, ConsultoriaSuplidoRow, EventosMinuteroCue (+22 more)

## Knowledge Gaps
- **15 isolated node(s):** `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti`, `@types/node`, `@types/pdf-parse` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 510 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `constants.ts` to `FiguraGuideBot.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `ai-optimizer.ts`, `Button`, `admin.ts`, `useWorkspaceConfig`, `createAdminClient`, `governance/page.tsx`, `public-site-shell.tsx`, `client-quote-pdf-dialog.tsx`, `Button`, `getSantiagoDateString`, `rubros-page-client.tsx`, `company-branding-dialog.tsx`, `demo/page.tsx`, `app/layout.tsx`, `planes-page-client.tsx`, `treasury/page.tsx`, `src/middleware.ts`, `plataforma-page-client.tsx`, `database.ts`, `utils.ts`, `createClient`?**
  _High betweenness centrality (0.121) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `FiguraGuideBot.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06398730830248546 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `FiguraGuideBot.tsx`, `package.json`, `Button`, `useWorkspaceConfig`, `governance/page.tsx`, `public-site-shell.tsx`, `getSantiagoDateString`, `rubros-page-client.tsx`, `company-branding-dialog.tsx`, `Event`, `demo/page.tsx`, `client-quote-pdf-dialog.tsx`, `planes-page-client.tsx`, `treasury/page.tsx`, `plataforma-page-client.tsx`, `database.ts`, `use-user.ts`, `utils.ts`, `createClient`, `vertical-modules.ts`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `FiguraGuideBot.tsx`, `package.json`, `Button`, `useWorkspaceConfig`, `cost-metadata.ts`, `governance/page.tsx`, `public-site-shell.tsx`, `rubros-page-client.tsx`, `company-branding-dialog.tsx`, `Event`, `demo/page.tsx`, `client-quote-pdf-dialog.tsx`, `planes-page-client.tsx`, `treasury/page.tsx`, `plataforma-page-client.tsx`, `database.ts`, `utils.ts`, `createClient`, `vertical-modules.ts`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
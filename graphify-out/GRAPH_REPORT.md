# Graph Report - resilient-volta  (2026-12-05)

## Corpus Check
- 236 files · ~317,648 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 1609 nodes · 7019 edges · 61 communities (56 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 19 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b16bfe2a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- FiguraGuideBot.tsx
- package.json
- m5-tier5-hardening.test.mjs
- ai-optimizer.ts
- plans-matrix.tsx
- treasury/page.tsx
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- database.ts
- admin.ts
- .eslintrc.json
- m2-pricing-entitlements.test.mjs
- santiago-date.ts
- vercel.json
- pdf-logo.ts
- createAdminClient
- devDependencies
- useWorkspaceConfig
- tier4-scenarios.spec.mjs
- allowScripts
- scripts
- public-site-shell.tsx
- quote-examples/route.ts
- Button
- getSantiagoDateString
- account-admin-client.tsx
- constants.ts
- LocalQueryBuilder
- [token]/route.ts
- Event
- chilean-number-input.tsx
- companies/route.ts
- local-demo-client.ts
- fixtures.mjs
- m3-account-ai-pdf.test.mjs
- harness.mjs
- draft-assistant/route.ts
- Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile
- tailwind.config.ts
- audit.ts
- client-quote-pdf-dialog.tsx
- app/layout.tsx
- planes-page-client.tsx
- finance-core.ts
- Checklist de Lanzamiento Comercial en Chile — FIGURA ERP
- src/middleware.ts
- adversarial-playwright-audit.mjs
- empresa/page.tsx
- database.ts
- 2. Análisis Profundo por Vertical y Especificación de Fórmulas
- industry-demo-datasets.ts
- use-user.ts
- file-validation.ts
- planes/page.tsx
- utils.ts
- plan-guards.ts
- use-vertical-workspace.ts

## God Nodes (most connected - your core abstractions)
1. `Button` - 142 edges
2. `cn()` - 129 edges
3. `react` - 94 edges
4. `Badge()` - 93 edges
5. `useWorkspaceConfig()` - 88 edges
6. `formatCLP()` - 85 edges
7. `next` - 84 edges
8. `lucide-react` - 83 edges
9. `CardContent` - 79 edges
10. `Card` - 77 edges

## Surprising Connections (you probably didn't know these)
- `8. Cumplimiento Legal y Comercial (Chile)` --references--> `PlanDetailModal()`  [INFERRED]
  docs/LAUNCH_CHECKLIST_CL.md → src/components/billing/plan-detail-modal.tsx
- `Matriz Comparativa Consolidada (9 Verticales)` --references--> `IndustryType`  [INFERRED]
  docs/COMPETITOR_VERTICAL_BENCHMARK.md → src/types/database.ts
- `Direct Autonomous Execution Directive` --references--> `main()`  [INFERRED]
  .agents/rules/autonomous_execution.md → tests/e2e/run-all.mjs
- `AnimatedProgressBar()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/motion-primitives.tsx → src/lib/utils.ts
- `TableCaption` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/table.tsx → src/lib/utils.ts

## Import Cycles
- 3-file cycle: `src/lib/cost-metadata.ts -> src/lib/utils.ts -> src/lib/finance-core.ts -> src/lib/cost-metadata.ts`

## Communities (61 total, 5 thin omitted)

### Community 0 - "FiguraGuideBot.tsx"
Cohesion: 0.07
Nodes (46): framer-motion, DashboardLayout(), FiguraGuideBot, FeatureLockCardProps, inferRequiredDemoTier(), TIER_VISUAL_META, TierWorkspaceBanner(), DemoPlanGapFeature (+38 more)

### Community 1 - "package.json"
Cohesion: 0.11
Nodes (17): name, private, version, autoprefixer, canvas-confetti, clsx, eslint, eslint-config-next (+9 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.08
Nodes (17): typescript, dynamic, runtime, collectNodes(), __dirname, extractText(), __filename, repoRoot (+9 more)

### Community 3 - "ai-optimizer.ts"
Cohesion: 0.10
Nodes (41): @google/genai, POST(), buildDeterministicAdvisorFallback(), POST(), runtime, buildDeterministicOptimizeFallback(), buildDeterministicSuggestFallback(), extractLinesFromTextFallback() (+33 more)

### Community 4 - "plans-matrix.tsx"
Cohesion: 0.17
Nodes (26): ALL_MODULES_ORDER, buildPersuasivePitch(), MODULE_DESCRIPTIONS, PlanDetailModal(), PlanDetailModalProps, getMissingHighlights(), getPlanRoiNudge(), INDUSTRY_ROI_BENCHMARKS (+18 more)

### Community 5 - "treasury/page.tsx"
Cohesion: 0.16
Nodes (24): xlsx, CashflowChart, TreasuryPage(), TreasuryTab, BankReconciler(), ExpenseDocMode, normalizeChileanDate(), normalizeChileanNumber() (+16 more)

### Community 6 - "01 · Estrategia de Marca & Posicionamiento — FIGURA"
Cohesion: 0.04
Nodes (41): 01 · Estrategia de Marca & Posicionamiento — FIGURA, 1. Génesis del Nombre (Identidad del Fundador), 2. Declaración de Posicionamiento, 3. Territorio de Marca & Arquetipo, 4. Los 9 Verticales Oficiales de FIGURA, 5. Tono de Voz & Reglas Editoriales (Cero "AI Slop"), Lista Negra de Clichés ("AI Slop" Prohibido), Principios de Redacción (+33 more)

### Community 7 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, forceConsistentCasingInFileNames, incremental, isolatedModules, jsx, lib (+11 more)

### Community 8 - "dependencies"
Cohesion: 0.10
Nodes (21): dependencies, canvas-confetti, class-variance-authority, clsx, framer-motion, @google/genai, html2canvas, jspdf (+13 more)

### Community 9 - "database.ts"
Cohesion: 0.09
Nodes (26): DemoEntryContent(), DemoEntryRedirectPage(), SAFE_DEMO_DESTINATIONS, VALID_DEMO_PLANS, PublicQuoteData, metadata, RubrosPage(), RubrosPageProps (+18 more)

### Community 10 - "admin.ts"
Cohesion: 0.09
Nodes (26): @supabase/supabase-js, dynamic, generateInviteCode(), POST(), RegisterOwnerSchema, runtime, slugify(), dynamic (+18 more)

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.07
Nodes (20): nextConfig, __dirname, __filename, repoRoot, resolve(), tryResolveFile(), browserEnv, __dirname (+12 more)

### Community 13 - "santiago-date.ts"
Cohesion: 0.21
Nodes (16): DATE_PARTS_FORMATTER, DATETIME_PARTS_FORMATTER, diffSantiagoDays(), DISPLAY_DATE_LONG_FORMATTER, DISPLAY_DATE_SHORT_FORMATTER, extractParts(), formatIsoDate(), formatSantiagoLocaleDate() (+8 more)

### Community 18 - "pdf-logo.ts"
Cohesion: 0.18
Nodes (22): SidebarProps, IndustryTerminology, blobToDataUrl(), computeContainedLogoBox(), decodeBase64Bytes(), detectDataUrlFormat(), DrawnPdfLogoResult, drawOrgLogoInPdf() (+14 more)

### Community 19 - "createAdminClient"
Cohesion: 0.09
Nodes (51): GET(), isAuthorizedSuperAdmin(), PATCH(), dynamic, isAuthorizedSuperAdmin(), PATCH(), PatchBodySchema, runtime (+43 more)

### Community 20 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+5 more)

### Community 21 - "useWorkspaceConfig"
Cohesion: 0.06
Nodes (146): @tanstack/react-table, CostsPage(), EventDetailPage(), ReportPage(), EventsPage(), GovernancePage(), SeatSummary, UsersManagementSection() (+138 more)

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
Cohesion: 0.19
Nodes (12): metadata, PlataformaPage(), PlataformaPageClient(), FOOTER_COLUMNS, PUBLIC_NAV, PublicSiteShell(), SiteFooter(), SiteThemeContext (+4 more)

### Community 26 - "quote-examples/route.ts"
Cohesion: 0.23
Nodes (17): ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), classifyFileType(), DELETE(), dynamic, extractTextFromUploadedFile(), GET() (+9 more)

### Community 27 - "Button"
Cohesion: 0.06
Nodes (148): class-variance-authority, lucide-react, react, react-dom, recharts, LoginPage(), MfaChallengePage(), PendingPage() (+140 more)

### Community 28 - "getSantiagoDateString"
Cohesion: 0.14
Nodes (23): dynamic, GET(), runtime, fetchFxEndpoint(), isValidRatesPayload(), listeners, notifyListeners(), readStoredFx() (+15 more)

### Community 29 - "account-admin-client.tsx"
Cohesion: 0.20
Nodes (19): AccountPage(), AccountAdminClient(), fileTypeIcon(), PRICING_MODE_LABELS, addDemoQuoteExamplesLocal(), capQuoteExamplesList(), deleteDemoQuoteExampleLocal(), DEMO_QUOTE_STYLE_COOKIE (+11 more)

### Community 30 - "constants.ts"
Cohesion: 0.08
Nodes (39): dynamic, runtime, SwitchCompanySchema, POST(), runtime, POST(), runtime, dynamic (+31 more)

### Community 31 - "LocalQueryBuilder"
Cohesion: 0.09
Nodes (5): createLocalDemoSupabaseClient(), evaluateSingleCondition(), getColumnValue(), LocalQueryBuilder, matchLikePattern()

### Community 32 - "[token]/route.ts"
Cohesion: 0.13
Nodes (16): zod, dynamic, maskEmail(), POST(), runtime, AcceptQuoteSchema, dynamic, POST() (+8 more)

### Community 33 - "Event"
Cohesion: 0.20
Nodes (15): EventTreasurySummary, BankReconcilerProps, ConsolidateDialogProps, DistributeInsumoDialogProps, EditEventDialogProps, EventCardProps, FloatingDraftAssistantProps, FloatingFinancialAdvisorProps (+7 more)

### Community 34 - "chilean-number-input.tsx"
Cohesion: 0.31
Nodes (14): ChileanNumberInputProps, formatForDisplay(), toNumericOrNull(), InputProps, ChileanInputOptions, ChileanInputResolution, clampAndRoundChilean(), formatChileanNumber() (+6 more)

### Community 35 - "companies/route.ts"
Cohesion: 0.18
Nodes (12): BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, generateInviteCode(), POST(), runtime, SafeLogoUrlSchema (+4 more)

### Community 36 - "local-demo-client.ts"
Cohesion: 0.19
Nodes (25): buildInitialDemoDatabase(), enableLocalDemoMode(), getDemoPlanModules(), getLocalDemoConfig(), getLocalDemoStats(), INDUSTRY_DEMO_COMPANIES, loadDb(), LOCAL_DEMO_CONSENT_KEY (+17 more)

### Community 37 - "fixtures.mjs"
Cohesion: 0.12
Nodes (25): crc32(), CRC_TABLE, duoColegio2DiasText(), duoGenderRevealText(), duoMatrimonioCyberText(), { jsPDF }, makeCorruptPdfBuffer(), makeCorruptPngBuffer() (+17 more)

### Community 38 - "m3-account-ai-pdf.test.mjs"
Cohesion: 0.15
Nodes (6): jspdf, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 39 - "harness.mjs"
Cohesion: 0.11
Nodes (25): Direct Autonomous Execution Directive, buildChildEnv(), computeRutDv(), DEFAULT_PORT, DEMO_CONSENT_KEY, DEMO_STORAGE_KEY, DEMO_TOUR_COMPLETED_KEY, ensurePrimaryServer() (+17 more)

### Community 40 - "draft-assistant/route.ts"
Cohesion: 0.29
Nodes (12): buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), hasUsableStyleProfile(), resolveStyleProfileForRequest(), runtime, sanitizeStyleProfileInput() (+4 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "tailwind.config.ts"
Cohesion: 0.50
Nodes (3): tailwindcss, tailwindcss-animate, config

### Community 43 - "audit.ts"
Cohesion: 0.13
Nodes (18): appendLocalDemoAuditLog(), AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, AuditAction, AuditActorContext, AuditEntityRef, AuditEntityType, AuditLogQueryFilters (+10 more)

### Community 44 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.09
Nodes (27): BASE_QTY_BY_INDUSTRY, BaseQuantityConfig, GENERIC_VIATICO_ZONES, ParsedPaymentTerms, PAYMENT_TERM_PRESETS, PaymentTermPreset, PROJECT_TYPES_BY_INDUSTRY, serializePaymentTerms() (+19 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.33
Nodes (3): instrumentSerif, metadata, plusJakarta

### Community 46 - "planes-page-client.tsx"
Cohesion: 0.15
Nodes (21): EmpresaContent(), SECURITY_PILLARS, SII_ENGINEERING_SPECS, FaqSection(), FaqSectionProps, HomeContent(), FaqItem, PUBLIC_FAQS (+13 more)

### Community 47 - "finance-core.ts"
Cohesion: 0.13
Nodes (31): AnalyticsPage(), DashboardData, ExistingProjectSummary, applyRetentionPolicy(), computeF29Projection(), computeItemFinancials(), computePortfolioFinancials(), computeProjectFinancials() (+23 more)

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.18
Nodes (10): 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (F29/RCV vs. Timbraje DTE), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas), 8. Cumplimiento Legal y Comercial (Chile) (+2 more)

### Community 49 - "src/middleware.ts"
Cohesion: 0.11
Nodes (23): next, @supabase/ssr, GET(), dynamic, POST(), runtime, EMAIL_MFA_COOKIE_NAME, EMAIL_MFA_TTL_SECONDS (+15 more)

### Community 50 - "adversarial-playwright-audit.mjs"
Cohesion: 0.31
Nodes (7): playwright-core, assert(), assertZeroHorizontalOverflow(), findBrowserExecutable(), PUBLIC_ROUTES, runAudit(), waitForServer()

### Community 51 - "empresa/page.tsx"
Cohesion: 0.67
Nodes (3): EmpresaPage(), metadata, EmpresaPageClient()

### Community 52 - "database.ts"
Cohesion: 0.10
Nodes (37): CheckoutSchema, dynamic, runtime, dynamic, POST(), runtime, VerifyBillingSchema, dynamic (+29 more)

### Community 53 - "2. Análisis Profundo por Vertical y Especificación de Fórmulas"
Cohesion: 0.13
Nodes (14): 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm, 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`), 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`), 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`), 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`), 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`), 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`), 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`) (+6 more)

### Community 54 - "industry-demo-datasets.ts"
Cohesion: 0.22
Nodes (8): buildIndustryDemoDataset(), INDUSTRY_DATASETS, IndustrySeedBlueprint, RawItemSpec, RawProjectSpec, SHOWCASE_COMPLETED_ID, SHOWCASE_CONSOLIDATED_ID, SHOWCASE_PLANNING_ID

### Community 55 - "use-user.ts"
Cohesion: 0.19
Nodes (21): AUTH_ISOLATED_PREFIXES, BUS_EVENTS, canUseFastLocalDemoSync(), emit(), ensureAuthSubscription(), ensureOrgRealtimeSubscription(), getServerSnapshot(), getSnapshot() (+13 more)

### Community 56 - "file-validation.ts"
Cohesion: 0.43
Nodes (6): hasOle2MagicBytes(), hasSpreadsheetXmlOrHtmlSignature(), hasZipMagicBytes(), SpreadsheetKind, SpreadsheetValidationResult, validateSpreadsheetMagicBytes()

### Community 57 - "planes/page.tsx"
Cohesion: 0.40
Nodes (5): dynamic, metadata, PlanesPage(), PlanesPageProps, PlanesPageClient()

### Community 58 - "utils.ts"
Cohesion: 0.18
Nodes (11): HomePage(), metadata, ArchitecturalFlowCanvas(), NODES, PATHS, SPRING, AI_COPILOTS, HomePageClient() (+3 more)

### Community 60 - "plan-guards.ts"
Cohesion: 0.30
Nodes (11): NewEventPage(), EventForm(), onSubmit(), EventFormProps, ClientCommercialProfile, FrequentClientsBar(), FrequentClientsBarProps, getProjectTypeOptions() (+3 more)

### Community 61 - "use-vertical-workspace.ts"
Cohesion: 0.31
Nodes (10): useVerticalWorkspace(), UseVerticalWorkspaceOptions, WorkspaceSyncStatus, extractOrgVerticalState(), getDefaultVerticalWorkspaceState(), getDemoVerticalStorageKey(), getOrgVerticalStorageKey(), mergeWithDefaultVerticalState() (+2 more)

## Knowledge Gaps
- **14 isolated node(s):** `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti`, `@types/node`, `@types/pdf-parse` (+9 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 515 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `src/middleware.ts` to `FiguraGuideBot.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `ai-optimizer.ts`, `plans-matrix.tsx`, `treasury/page.tsx`, `database.ts`, `admin.ts`, `createAdminClient`, `useWorkspaceConfig`, `public-site-shell.tsx`, `quote-examples/route.ts`, `Button`, `getSantiagoDateString`, `account-admin-client.tsx`, `constants.ts`, `[token]/route.ts`, `companies/route.ts`, `draft-assistant/route.ts`, `app/layout.tsx`, `planes-page-client.tsx`, `empresa/page.tsx`, `database.ts`, `planes/page.tsx`, `utils.ts`, `plan-guards.ts`?**
  _High betweenness centrality (0.111) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti` to the rest of the system?**
  _14 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `FiguraGuideBot.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06948051948051948 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `FiguraGuideBot.tsx`, `package.json`, `chilean-number-input.tsx`, `plans-matrix.tsx`, `treasury/page.tsx`, `database.ts`, `client-quote-pdf-dialog.tsx`, `getSantiagoDateString`, `planes-page-client.tsx`, `finance-core.ts`, `use-vertical-workspace.ts`, `useWorkspaceConfig`, `use-user.ts`, `public-site-shell.tsx`, `utils.ts`, `plan-guards.ts`, `account-admin-client.tsx`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `FiguraGuideBot.tsx`, `package.json`, `plans-matrix.tsx`, `treasury/page.tsx`, `database.ts`, `client-quote-pdf-dialog.tsx`, `planes-page-client.tsx`, `finance-core.ts`, `useWorkspaceConfig`, `public-site-shell.tsx`, `utils.ts`, `plan-guards.ts`, `account-admin-client.tsx`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.07936507936507936 - nodes in this community are weakly interconnected._
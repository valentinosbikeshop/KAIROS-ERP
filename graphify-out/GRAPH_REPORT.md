# Graph Report - resilient-volta  (2026-12-05)

## Corpus Check
- 228 files · ~304,386 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 1557 nodes · 6773 edges · 66 communities (61 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 15 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `91636393`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- FiguraGuideBot.tsx
- package.json
- m5-tier5-hardening.test.mjs
- financial-advisor/route.ts
- database.ts
- getAuthenticatedContext
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- industry-demo-datasets.ts
- ai-optimizer.ts
- .eslintrc.json
- m2-pricing-entitlements.test.mjs
- client-quote-pdf-dialog.tsx
- vercel.json
- Button
- createAdminClient
- devDependencies
- bank-reconciler.tsx
- tier4-scenarios.spec.mjs
- allowScripts
- scripts
- finance-core.ts
- quote-examples/route.ts
- cn
- getSantiagoDateString
- header.tsx
- constants.ts
- LocalQueryBuilder
- entitlements.ts
- Event
- treasury/page.tsx
- rubros-page-client.tsx
- local-demo-client.ts
- fixtures.mjs
- m3-account-ai-pdf.test.mjs
- harness.mjs
- ChileanNumberInput
- Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile
- tailwind.config.ts
- audit.ts
- pdf-logo.ts
- app/layout.tsx
- planes-page-client.tsx
- santiago-date.ts
- Checklist de Lanzamiento Comercial en Chile — FIGURA ERP
- next
- m6-santiago-date.test.mjs
- public-site-shell.tsx
- draft-assistant/route.ts
- 2. Análisis Profundo por Vertical y Especificación de Fórmulas
- companies/route.ts
- use-user.ts
- sidebar.tsx
- admin/plans/route.ts
- suggest-costs/route.ts
- (dashboard)/layout.tsx
- createClient
- use-vertical-workspace.ts
- event-form.tsx
- FiguraTourProvider.tsx
- file-validation.ts
- terms/page.tsx

## God Nodes (most connected - your core abstractions)
1. `Button` - 136 edges
2. `cn()` - 125 edges
3. `Badge()` - 91 edges
4. `react` - 90 edges
5. `formatCLP()` - 83 edges
6. `useWorkspaceConfig()` - 82 edges
7. `next` - 81 edges
8. `lucide-react` - 79 edges
9. `CardContent` - 77 edges
10. `Card` - 75 edges

## Surprising Connections (you probably didn't know these)
- `8. Cumplimiento Legal y Comercial (Chile)` --references--> `PlanDetailModal()`  [INFERRED]
  docs/LAUNCH_CHECKLIST_CL.md → src/components/billing/plan-detail-modal.tsx
- `Matriz Comparativa Consolidada (9 Verticales)` --references--> `IndustryType`  [INFERRED]
  docs/COMPETITOR_VERTICAL_BENCHMARK.md → src/types/database.ts
- `Direct Autonomous Execution Directive` --references--> `main()`  [INFERRED]
  .agents/rules/autonomous_execution.md → tests/e2e/run-all.mjs
- `TermsPage()` --calls--> `FiguraLogo()`  [EXTRACTED]
  src/app/terms/page.tsx → src/components/ui/figura-logo.tsx
- `FeatureLockCardProps` --references--> `DemoPlanTier`  [EXTRACTED]
  src/components/billing/feature-gate.tsx → src/lib/supabase/local-demo-client.ts

## Import Cycles
- 3-file cycle: `src/lib/cost-metadata.ts -> src/lib/utils.ts -> src/lib/finance-core.ts -> src/lib/cost-metadata.ts`

## Communities (66 total, 5 thin omitted)

### Community 0 - "FiguraGuideBot.tsx"
Cohesion: 0.19
Nodes (17): DemoPlanGapFeature, getSectionPlanGapSummary(), NEXT_TIER_MAP, normalizeTier(), resolveSectionKey(), SectionPlanGapSummary, computePopoverPosition(), FiguraGuideBot() (+9 more)

### Community 1 - "package.json"
Cohesion: 0.11
Nodes (17): name, private, version, autoprefixer, canvas-confetti, clsx, eslint, eslint-config-next (+9 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.10
Nodes (12): dynamic, GET(), runtime, dynamic, runtime, collectNodes(), __dirname, extractText() (+4 more)

### Community 3 - "financial-advisor/route.ts"
Cohesion: 0.14
Nodes (17): @google/genai, buildDeterministicAdvisorFallback(), POST(), runtime, ALLOWED_EXTENSIONS, ALLOWED_TYPES, POST(), runtime (+9 more)

### Community 4 - "database.ts"
Cohesion: 0.12
Nodes (32): ALL_MODULES_ORDER, buildPersuasivePitch(), MODULE_DESCRIPTIONS, PlanDetailModal(), PlanDetailModalProps, getMissingHighlights(), getPlanRoiNudge(), PlansMatrix() (+24 more)

### Community 5 - "getAuthenticatedContext"
Cohesion: 0.19
Nodes (20): CreateUserSchema, DELETE(), dynamic, GET(), getAuthFlags(), GRANULAR_ONLY_ROLES, PATCH(), POST() (+12 more)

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
Cohesion: 0.19
Nodes (13): CostResourceType, StaffModality, DemoCostSeed, IndustryStarterCost, buildIndustryDemoDataset(), INDUSTRY_DATASETS, IndustrySeedBlueprint, RawCostSpec (+5 more)

### Community 10 - "ai-optimizer.ts"
Cohesion: 0.09
Nodes (26): @supabase/supabase-js, dynamic, runtime, dynamic, runtime, ShareQuoteSchema, CompanyRow, CompanyBrandingDialogProps (+18 more)

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.07
Nodes (21): nextConfig, typescript, ../../src/app/welcome/_components/industry-data.ts, __dirname, __filename, repoRoot, resolve(), tryResolveFile() (+13 more)

### Community 13 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.09
Nodes (32): load(), BASE_QTY_BY_INDUSTRY, BaseQuantityConfig, GENERIC_VIATICO_ZONES, ParsedPaymentTerms, parsePaymentTerms(), PAYMENT_TERM_PRESETS, PaymentTermPreset (+24 more)

### Community 18 - "Button"
Cohesion: 0.06
Nodes (140): react-dom, @tanstack/react-table, CostsPage(), EventDetailPage(), ReportPage(), EventsPage(), GovernancePage(), SeatSummary (+132 more)

### Community 19 - "createAdminClient"
Cohesion: 0.14
Nodes (33): PATCH(), PATCH(), GET(), dynamic, generateInviteCode(), POST(), RegisterOwnerSchema, runtime (+25 more)

### Community 20 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+5 more)

### Community 21 - "bank-reconciler.tsx"
Cohesion: 0.24
Nodes (9): xlsx, BankReconciler(), ExpenseDocMode, normalizeChileanDate(), normalizeChileanNumber(), ParsedMovementRow, ReconcileKind, scoreEventMatch() (+1 more)

### Community 22 - "tier4-scenarios.spec.mjs"
Cohesion: 0.13
Nodes (40): assertChileanFormat(), assertPdfContains(), assertPdfHasBankDetails(), assertPdfHasLogo(), assertPdfOmitsBankDetails(), assertPdfOmitsLogo(), downloadToBuffer(), extractDrawnImagesFromPdf() (+32 more)

### Community 23 - "allowScripts"
Cohesion: 0.33
Nodes (6): allowScripts, core-js, @google/genai, protobufjs, unrs-resolver, wnrs-resolver

### Community 24 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test:e2e

### Community 25 - "finance-core.ts"
Cohesion: 0.18
Nodes (14): convertCurrency(), convertToClp(), ExecutedCashSummary, F29Projection, FinanceItemLike, ItemFinancials, ivaCreditForItem(), ivaCreditForUnit() (+6 more)

### Community 26 - "quote-examples/route.ts"
Cohesion: 0.15
Nodes (29): ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), classifyFileType(), DELETE(), dynamic, extractTextFromUploadedFile(), GET() (+21 more)

### Community 27 - "cn"
Cohesion: 0.07
Nodes (135): class-variance-authority, lucide-react, react, recharts, LoginPage(), MfaChallengePage(), PendingPage(), RegisterPage() (+127 more)

### Community 28 - "getSantiagoDateString"
Cohesion: 0.14
Nodes (23): dynamic, GET(), runtime, fetchFxEndpoint(), isValidRatesPayload(), listeners, notifyListeners(), readStoredFx() (+15 more)

### Community 29 - "header.tsx"
Cohesion: 0.27
Nodes (11): Header(), HeaderProps, DropdownMenu(), DropdownMenuContent(), DropdownMenuContext, DropdownMenuContextType, DropdownMenuItem(), DropdownMenuLabel() (+3 more)

### Community 30 - "constants.ts"
Cohesion: 0.08
Nodes (36): @supabase/ssr, dynamic, POST(), runtime, SwitchCompanySchema, GET(), POST(), runtime (+28 more)

### Community 31 - "LocalQueryBuilder"
Cohesion: 0.10
Nodes (4): evaluateSingleCondition(), getColumnValue(), LocalQueryBuilder, matchLikePattern()

### Community 32 - "entitlements.ts"
Cohesion: 0.10
Nodes (35): CheckoutSchema, dynamic, runtime, dynamic, POST(), runtime, VerifyBillingSchema, dynamic (+27 more)

### Community 33 - "Event"
Cohesion: 0.21
Nodes (14): EventTreasurySummary, BankReconcilerProps, ConsolidateDialogProps, DistributeInsumoDialogProps, EditEventDialogProps, EventCardProps, FloatingDraftAssistantProps, FloatingFinancialAdvisorProps (+6 more)

### Community 34 - "treasury/page.tsx"
Cohesion: 0.20
Nodes (24): AnalyticsPage(), CashflowChart, TreasuryPage(), TreasuryTab, buildDuoPresetOverride(), buildProposalRow(), detectScheduleConflicts(), CashflowBucket (+16 more)

### Community 35 - "rubros-page-client.tsx"
Cohesion: 0.12
Nodes (19): DemoEntryContent(), DemoEntryRedirectPage(), SAFE_DEMO_DESTINATIONS, VALID_DEMO_PLANS, metadata, RubrosPage(), RubrosPageProps, FaqItem (+11 more)

### Community 36 - "local-demo-client.ts"
Cohesion: 0.20
Nodes (26): buildInitialDemoDatabase(), enableLocalDemoMode(), getDemoPlanModules(), getLocalDemoConfig(), getLocalDemoStats(), INDUSTRY_DEMO_COMPANIES, loadDb(), LOCAL_DEMO_CONSENT_KEY (+18 more)

### Community 37 - "fixtures.mjs"
Cohesion: 0.12
Nodes (23): crc32(), CRC_TABLE, duoColegio2DiasText(), duoGenderRevealText(), duoMatrimonioCyberText(), { jsPDF }, makeCorruptPngBuffer(), makeDuoActivacionCsvBuffer() (+15 more)

### Community 38 - "m3-account-ai-pdf.test.mjs"
Cohesion: 0.15
Nodes (6): jspdf, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 39 - "harness.mjs"
Cohesion: 0.11
Nodes (25): Direct Autonomous Execution Directive, ALL_RUBROS, buildChildEnv(), computeRutDv(), DEFAULT_PORT, DEMO_CONSENT_KEY, DEMO_STORAGE_KEY, DEMO_TOUR_COMPLETED_KEY (+17 more)

### Community 40 - "ChileanNumberInput"
Cohesion: 0.31
Nodes (14): ChileanNumberInputProps, formatForDisplay(), toNumericOrNull(), InputProps, ChileanInputOptions, ChileanInputResolution, clampAndRoundChilean(), formatChileanNumber() (+6 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "tailwind.config.ts"
Cohesion: 0.50
Nodes (3): tailwindcss, tailwindcss-animate, config

### Community 43 - "audit.ts"
Cohesion: 0.13
Nodes (18): appendLocalDemoAuditLog(), AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, AuditAction, AuditActorContext, AuditEntityRef, AuditEntityType, AuditLogQueryFilters (+10 more)

### Community 44 - "pdf-logo.ts"
Cohesion: 0.23
Nodes (19): blobToDataUrl(), computeContainedLogoBox(), decodeBase64Bytes(), detectDataUrlFormat(), DrawnPdfLogoResult, drawOrgLogoInPdf(), isBlockedPrivateHostname(), isPrivateOrReservedIpv4() (+11 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.33
Nodes (3): instrumentSerif, metadata, plusJakarta

### Community 46 - "planes-page-client.tsx"
Cohesion: 0.18
Nodes (14): dynamic, metadata, PlanesPage(), PlanesPageProps, FaqSection(), FaqSectionProps, PlanesContent(), PlanesPageClient() (+6 more)

### Community 47 - "santiago-date.ts"
Cohesion: 0.21
Nodes (16): DATE_PARTS_FORMATTER, DATETIME_PARTS_FORMATTER, diffSantiagoDays(), DISPLAY_DATE_LONG_FORMATTER, DISPLAY_DATE_SHORT_FORMATTER, extractParts(), formatIsoDate(), getSantiagoDateParts() (+8 more)

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.18
Nodes (10): 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (F29/RCV vs. Timbraje DTE), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas), 8. Cumplimiento Legal y Comercial (Chile) (+2 more)

### Community 49 - "next"
Cohesion: 0.20
Nodes (10): next, GET(), updateSession(), createClient(), clearDemoCookies(), config, DEMO_COOKIE_NAMES, isPublicPagePath() (+2 more)

### Community 50 - "m6-santiago-date.test.mjs"
Cohesion: 0.13
Nodes (13): playwright-core, assert(), findBrowserExecutable(), runAudit(), waitForServer(), __dirname, __filename, repoRoot (+5 more)

### Community 51 - "public-site-shell.tsx"
Cohesion: 0.09
Nodes (34): framer-motion, EmpresaPage(), metadata, HomePage(), metadata, metadata, PlataformaPage(), ArchitecturalFlowCanvas() (+26 more)

### Community 52 - "draft-assistant/route.ts"
Cohesion: 0.26
Nodes (15): buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), hasUsableStyleProfile(), POST(), resolveStyleProfileForRequest(), runtime (+7 more)

### Community 53 - "2. Análisis Profundo por Vertical y Especificación de Fórmulas"
Cohesion: 0.13
Nodes (14): 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm, 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`), 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`), 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`), 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`), 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`), 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`), 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`) (+6 more)

### Community 54 - "companies/route.ts"
Cohesion: 0.17
Nodes (14): BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, generateInviteCode(), GET(), isAuthorizedSuperAdmin(), POST() (+6 more)

### Community 55 - "use-user.ts"
Cohesion: 0.23
Nodes (13): BUS_EVENTS, emit(), ensureAuthSubscription(), getServerSnapshot(), getSnapshot(), handleBusEvent(), INITIAL_SNAPSHOT, listeners (+5 more)

### Community 56 - "sidebar.tsx"
Cohesion: 0.24
Nodes (12): UserRow, adminLinks, navLinks, Sidebar(), SidebarProps, RubrosContent(), UserSnapshot, IndustryTerminology (+4 more)

### Community 57 - "admin/plans/route.ts"
Cohesion: 0.15
Nodes (11): zod, dynamic, isAuthorizedSuperAdmin(), PatchBodySchema, runtime, UpdateAddonSchema, UpdateOrgSubscriptionSchema, UpdatePlanSchema (+3 more)

### Community 58 - "suggest-costs/route.ts"
Cohesion: 0.32
Nodes (12): buildDeterministicOptimizeFallback(), buildDeterministicSuggestFallback(), extractLinesFromTextFallback(), POST(), resolveStyleProfileForRequest(), runtime, buildAiCacheKey(), filterRelevantCatalog() (+4 more)

### Community 59 - "(dashboard)/layout.tsx"
Cohesion: 0.27
Nodes (10): DashboardLayout(), FiguraGuideBot, FeatureLockCardProps, inferRequiredDemoTier(), TIER_VISUAL_META, TierWorkspaceBanner(), Sheet(), SheetHeader() (+2 more)

### Community 60 - "createClient"
Cohesion: 0.29
Nodes (11): DemoBanner(), AUTH_ISOLATED_PATH_PREFIXES, createClient(), createOfflineNoopQueryBuilder(), createOfflineNoopSupabaseClient(), hasRealSupabaseAuthCookie(), isAuthIsolatedRoute(), SupabaseBrowserClient (+3 more)

### Community 61 - "use-vertical-workspace.ts"
Cohesion: 0.31
Nodes (10): useVerticalWorkspace(), UseVerticalWorkspaceOptions, WorkspaceSyncStatus, extractOrgVerticalState(), getDefaultVerticalWorkspaceState(), getDemoVerticalStorageKey(), getOrgVerticalStorageKey(), mergeWithDefaultVerticalState() (+2 more)

### Community 62 - "event-form.tsx"
Cohesion: 0.47
Nodes (8): NewEventPage(), EventForm(), onSubmit(), EventFormProps, getProjectTypeOptions(), canCreateProject(), countProjectsForQuota(), ProjectUsageCounts

### Community 63 - "FiguraTourProvider.tsx"
Cohesion: 0.24
Nodes (9): FIGURA_TOUR_STORAGE_KEY, FiguraTourContext, FiguraTourContextValue, FiguraTourProvider(), NextSectionLink, TourPlacement, TourStep, canUseAnalytics() (+1 more)

### Community 64 - "file-validation.ts"
Cohesion: 0.43
Nodes (6): hasOle2MagicBytes(), hasSpreadsheetXmlOrHtmlSignature(), hasZipMagicBytes(), SpreadsheetKind, SpreadsheetValidationResult, validateSpreadsheetMagicBytes()

### Community 65 - "terms/page.tsx"
Cohesion: 0.50
Nodes (3): metadata, SECTIONS, TermsPage()

## Knowledge Gaps
- **15 isolated node(s):** `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti`, `@types/node`, `@types/pdf-parse` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 500 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `FiguraGuideBot.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `financial-advisor/route.ts`, `database.ts`, `getAuthenticatedContext`, `ai-optimizer.ts`, `Button`, `createAdminClient`, `quote-examples/route.ts`, `cn`, `getSantiagoDateString`, `header.tsx`, `constants.ts`, `entitlements.ts`, `treasury/page.tsx`, `rubros-page-client.tsx`, `app/layout.tsx`, `planes-page-client.tsx`, `public-site-shell.tsx`, `draft-assistant/route.ts`, `companies/route.ts`, `sidebar.tsx`, `admin/plans/route.ts`, `suggest-costs/route.ts`, `(dashboard)/layout.tsx`, `createClient`, `event-form.tsx`, `FiguraTourProvider.tsx`, `terms/page.tsx`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Why does `react` connect `cn` to `FiguraGuideBot.tsx`, `package.json`, `database.ts`, `client-quote-pdf-dialog.tsx`, `Button`, `bank-reconciler.tsx`, `getSantiagoDateString`, `header.tsx`, `treasury/page.tsx`, `rubros-page-client.tsx`, `ChileanNumberInput`, `planes-page-client.tsx`, `public-site-shell.tsx`, `use-user.ts`, `(dashboard)/layout.tsx`, `createClient`, `use-vertical-workspace.ts`, `event-form.tsx`, `FiguraTourProvider.tsx`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._
- **Why does `IndustryType` connect `rubros-page-client.tsx` to `FiguraGuideBot.tsx`, `database.ts`, `local-demo-client.ts`, `industry-demo-datasets.ts`, `ai-optimizer.ts`, `client-quote-pdf-dialog.tsx`, `planes-page-client.tsx`, `Button`, `2. Análisis Profundo por Vertical y Especificación de Fórmulas`, `cn`, `createClient`, `use-vertical-workspace.ts`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Should `financial-advisor/route.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1422924901185771 - nodes in this community are weakly interconnected._
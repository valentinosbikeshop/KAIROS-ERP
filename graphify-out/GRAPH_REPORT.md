# Graph Report - resilient-volta  (2026-12-05)

## Corpus Check
- 245 files · ~332,336 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 1686 nodes · 7443 edges · 70 communities (65 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 19 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `962964b7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- FiguraGuideBot.tsx
- package.json
- m5-tier5-hardening.test.mjs
- financial-advisor/route.ts
- plans-matrix.tsx
- useWorkspaceConfig
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- database.ts
- register-owner/route.ts
- .eslintrc.json
- m2-pricing-entitlements.test.mjs
- santiago-date.ts
- vercel.json
- pdf-logo.ts
- createAdminClient
- devDependencies
- react
- tier4-scenarios.spec.mjs
- allowScripts
- scripts
- lucide-react
- quote-examples/route.ts
- Button
- getSantiagoDateString
- account-admin-client.tsx
- constants.ts
- LocalQueryBuilder
- [token]/page.tsx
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
- getAuthenticatedContext
- client-quote-pdf-dialog.tsx
- app/layout.tsx
- public-site-shell.tsx
- finance-core.ts
- Checklist de Lanzamiento Comercial en Chile — FIGURA ERP
- src/middleware.ts
- adversarial-playwright-audit.mjs
- ai-suggestions-grid.tsx
- khipu/route.ts
- 2. Análisis Profundo por Vertical y Especificación de Fórmulas
- industry-demo-datasets.ts
- use-user.ts
- saas-hq-storage.ts
- database.ts
- saas-finance-engine.ts
- keep-alive/route.ts
- Button
- ai-optimizer.ts
- cost-metadata.ts
- next
- demo/page.tsx
- suggest-costs/route.ts
- use-fx-rates.ts
- planes-page-client.tsx
- ocr-invoice/route.ts
- faq-section.tsx

## God Nodes (most connected - your core abstractions)
1. `Button` - 144 edges
2. `cn()` - 129 edges
3. `react` - 95 edges
4. `Badge()` - 95 edges
5. `useWorkspaceConfig()` - 90 edges
6. `next` - 89 edges
7. `formatCLP()` - 89 edges
8. `lucide-react` - 84 edges
9. `CardContent` - 81 edges
10. `Card` - 79 edges

## Surprising Connections (you probably didn't know these)
- `8. Cumplimiento Legal y Comercial (Chile)` --references--> `PlanDetailModal()`  [INFERRED]
  docs/LAUNCH_CHECKLIST_CL.md → src/components/billing/plan-detail-modal.tsx
- `Matriz Comparativa Consolidada (9 Verticales)` --references--> `IndustryType`  [INFERRED]
  docs/COMPETITOR_VERTICAL_BENCHMARK.md → src/types/database.ts
- `Direct Autonomous Execution Directive` --references--> `main()`  [INFERRED]
  .agents/rules/autonomous_execution.md → tests/e2e/run-all.mjs
- `AnimatedProgressBar()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/motion-primitives.tsx → src/lib/utils.ts
- `VerticalModuleMeta` --references--> `IndustryType`  [EXTRACTED]
  src/lib/vertical-modules.ts → src/types/database.ts

## Import Cycles
- 3-file cycle: `src/lib/cost-metadata.ts -> src/lib/utils.ts -> src/lib/finance-core.ts -> src/lib/cost-metadata.ts`

## Communities (70 total, 5 thin omitted)

### Community 0 - "FiguraGuideBot.tsx"
Cohesion: 0.07
Nodes (43): canvas-confetti, framer-motion, DashboardLayout(), FiguraGuideBot, TierWorkspaceBanner(), computePopoverPosition(), FiguraGuideBot(), FiguraMascot() (+35 more)

### Community 1 - "package.json"
Cohesion: 0.11
Nodes (18): name, private, version, autoprefixer, class-variance-authority, clsx, eslint, eslint-config-next (+10 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.08
Nodes (17): typescript, dynamic, runtime, collectNodes(), __dirname, extractText(), __filename, repoRoot (+9 more)

### Community 3 - "financial-advisor/route.ts"
Cohesion: 0.22
Nodes (8): @google/genai, buildDeterministicAdvisorFallback(), POST(), runtime, compactChatHistory(), sanitizeAiErrorForClient(), serializeApprovedCompact(), formatPercentageCL()

### Community 4 - "plans-matrix.tsx"
Cohesion: 0.18
Nodes (24): dynamic, runtime, ALL_MODULES_ORDER, buildPersuasivePitch(), MODULE_DESCRIPTIONS, PlanDetailModal(), getMissingHighlights(), getPlanRoiNudge() (+16 more)

### Community 5 - "useWorkspaceConfig"
Cohesion: 0.23
Nodes (28): EventDetailPage(), ReportPage(), AiSuggestionsGrid(), DemoAiChatbotUpsell(), EventItemsTable(), FileUpload(), FileUploadProps, FloatingFinancialAdvisor() (+20 more)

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
Cohesion: 0.17
Nodes (21): BillingPage(), metadata, RubrosPage(), RubrosPageProps, INDUSTRY_ICONS, RubrosPageClient(), RubrosPageClientProps, calculateAnnualUfRenewalClp() (+13 more)

### Community 10 - "register-owner/route.ts"
Cohesion: 0.38
Nodes (6): dynamic, generateInviteCode(), POST(), RegisterOwnerSchema, runtime, slugify()

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.07
Nodes (20): nextConfig, __dirname, __filename, repoRoot, resolve(), tryResolveFile(), browserEnv, __dirname (+12 more)

### Community 13 - "santiago-date.ts"
Cohesion: 0.23
Nodes (15): DATE_PARTS_FORMATTER, DATETIME_PARTS_FORMATTER, DISPLAY_DATE_LONG_FORMATTER, DISPLAY_DATE_SHORT_FORMATTER, extractParts(), formatIsoDate(), formatSantiagoLocaleDate(), getSantiagoDateParts() (+7 more)

### Community 18 - "pdf-logo.ts"
Cohesion: 0.23
Nodes (19): blobToDataUrl(), computeContainedLogoBox(), decodeBase64Bytes(), detectDataUrlFormat(), DrawnPdfLogoResult, drawOrgLogoInPdf(), isBlockedPrivateHostname(), isPrivateOrReservedIpv4() (+11 more)

### Community 19 - "createAdminClient"
Cohesion: 0.11
Nodes (36): zod, PATCH(), dynamic, isAuthorizedSuperAdmin(), PATCH(), PatchBodySchema, runtime, UpdateAddonSchema (+28 more)

### Community 20 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+5 more)

### Community 21 - "react"
Cohesion: 0.15
Nodes (43): react, GovernancePage(), SeatSummary, UsersManagementSection(), UsersManagementSectionProps, SaasHqPage(), CostFormDialogProps, CostsTable() (+35 more)

### Community 22 - "tier4-scenarios.spec.mjs"
Cohesion: 0.13
Nodes (38): assertChileanFormat(), assertPdfContains(), assertPdfHasBankDetails(), assertPdfHasLogo(), assertPdfOmitsBankDetails(), assertPdfOmitsLogo(), downloadToBuffer(), extractDrawnImagesFromPdf() (+30 more)

### Community 23 - "allowScripts"
Cohesion: 0.33
Nodes (6): allowScripts, core-js, @google/genai, protobufjs, unrs-resolver, wnrs-resolver

### Community 24 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test:e2e

### Community 25 - "lucide-react"
Cohesion: 0.23
Nodes (27): lucide-react, CostsPage(), CostFormDialog(), ConsolidateDialog(), DistributeInsumoDialog(), EditEventDialog(), getProjectTypeOptions(), CompanyBrandingDialog() (+19 more)

### Community 26 - "quote-examples/route.ts"
Cohesion: 0.12
Nodes (30): pdf-parse, xlsx, ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), classifyFileType(), DELETE(), dynamic (+22 more)

### Community 27 - "Button"
Cohesion: 0.06
Nodes (140): recharts, LoginPage(), MfaChallengePage(), PendingPage(), RegisterPage(), ResetPasswordContent(), ResetPasswordPage(), BillingPageContent() (+132 more)

### Community 28 - "getSantiagoDateString"
Cohesion: 0.15
Nodes (17): dynamic, GET(), runtime, dynamic, POST(), runtime, verifyInboundSecret(), DEFAULT_USD_RATE_CLP (+9 more)

### Community 29 - "account-admin-client.tsx"
Cohesion: 0.20
Nodes (18): AccountPage(), AccountAdminClient(), fileTypeIcon(), PRICING_MODE_LABELS, addDemoQuoteExamplesLocal(), capQuoteExamplesList(), deleteDemoQuoteExampleLocal(), getDemoQuoteExamplesLocal() (+10 more)

### Community 30 - "constants.ts"
Cohesion: 0.11
Nodes (28): POST(), runtime, POST(), runtime, dynamic, GET(), runtime, COST_CATEGORIES (+20 more)

### Community 31 - "LocalQueryBuilder"
Cohesion: 0.09
Nodes (5): createLocalDemoSupabaseClient(), evaluateSingleCondition(), getColumnValue(), LocalQueryBuilder, matchLikePattern()

### Community 32 - "[token]/page.tsx"
Cohesion: 0.14
Nodes (24): AcceptQuoteSchema, dynamic, POST(), runtime, dynamic, GET(), isMissingSchemaColumnError(), POST() (+16 more)

### Community 33 - "Event"
Cohesion: 0.15
Nodes (19): UserRow, EventTreasurySummary, BankReconcilerProps, ConsolidateDialogProps, DistributeInsumoDialogProps, EditEventDialogProps, EventCardProps, FloatingDraftAssistantProps (+11 more)

### Community 34 - "chilean-number-input.tsx"
Cohesion: 0.31
Nodes (14): ChileanNumberInputProps, formatForDisplay(), toNumericOrNull(), InputProps, ChileanInputOptions, ChileanInputResolution, clampAndRoundChilean(), formatChileanNumber() (+6 more)

### Community 35 - "companies/route.ts"
Cohesion: 0.16
Nodes (15): BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, generateInviteCode(), GET(), isAuthorizedSuperAdmin(), POST() (+7 more)

### Community 36 - "local-demo-client.ts"
Cohesion: 0.19
Nodes (25): buildIndustryDemoDataset(), buildInitialDemoDatabase(), enableLocalDemoMode(), getDemoPlanModules(), getLocalDemoConfig(), getLocalDemoStats(), INDUSTRY_DEMO_COMPANIES, loadDb() (+17 more)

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
Cohesion: 0.28
Nodes (14): buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), hasUsableStyleProfile(), POST(), resolveStyleProfileForRequest(), runtime (+6 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "tailwind.config.ts"
Cohesion: 0.50
Nodes (3): tailwindcss, tailwindcss-animate, config

### Community 43 - "getAuthenticatedContext"
Cohesion: 0.10
Nodes (39): CreateUserSchema, DELETE(), dynamic, GET(), getAuthFlags(), GRANULAR_ONLY_ROLES, PATCH(), POST() (+31 more)

### Community 44 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.09
Nodes (30): BASE_QTY_BY_INDUSTRY, BaseQuantityConfig, GENERIC_VIATICO_ZONES, ParsedPaymentTerms, PAYMENT_TERM_PRESETS, PaymentTermPreset, PROJECT_TYPES_BY_INDUSTRY, serializePaymentTerms() (+22 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.33
Nodes (3): instrumentSerif, metadata, plusJakarta

### Community 46 - "public-site-shell.tsx"
Cohesion: 0.07
Nodes (43): EmpresaPage(), metadata, HomePage(), metadata, metadata, PlataformaPage(), ArchitecturalFlowCanvas(), NODES (+35 more)

### Community 47 - "finance-core.ts"
Cohesion: 0.08
Nodes (57): AnalyticsPage(), CashflowChart, TreasuryPage(), TreasuryTab, BankReconciler(), ExpenseDocMode, normalizeChileanDate(), normalizeChileanNumber() (+49 more)

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.18
Nodes (10): 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (F29/RCV vs. Timbraje DTE), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas), 8. Cumplimiento Legal y Comercial (Chile) (+2 more)

### Community 49 - "src/middleware.ts"
Cohesion: 0.10
Nodes (29): dynamic, POST(), runtime, SwitchCompanySchema, dynamic, POST(), runtime, EMAIL_MFA_COOKIE_NAME (+21 more)

### Community 50 - "adversarial-playwright-audit.mjs"
Cohesion: 0.31
Nodes (7): playwright-core, assert(), assertZeroHorizontalOverflow(), findBrowserExecutable(), PUBLIC_ROUTES, runAudit(), waitForServer()

### Community 51 - "ai-suggestions-grid.tsx"
Cohesion: 0.12
Nodes (20): react-dom, AiSuggestionsGridProps, emptySuggestion, GridAction, DemoAiChatbotUpsellProps, EventItemsTableProps, FloatingDraftAssistant(), Message (+12 more)

### Community 52 - "khipu/route.ts"
Cohesion: 0.17
Nodes (16): dynamic, POST(), runtime, VerifyBillingSchema, GET(), dynamic, POST(), runtime (+8 more)

### Community 53 - "2. Análisis Profundo por Vertical y Especificación de Fórmulas"
Cohesion: 0.13
Nodes (14): 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm, 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`), 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`), 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`), 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`), 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`), 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`), 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`) (+6 more)

### Community 54 - "industry-demo-datasets.ts"
Cohesion: 0.21
Nodes (12): CostResourceType, StaffModality, DemoCostSeed, IndustryStarterCost, INDUSTRY_DATASETS, IndustrySeedBlueprint, RawCostSpec, RawItemSpec (+4 more)

### Community 55 - "use-user.ts"
Cohesion: 0.19
Nodes (21): AUTH_ISOLATED_PREFIXES, BUS_EVENTS, canUseFastLocalDemoSync(), emit(), ensureAuthSubscription(), ensureOrgRealtimeSubscription(), getServerSnapshot(), getSnapshot() (+13 more)

### Community 56 - "saas-hq-storage.ts"
Cohesion: 0.22
Nodes (24): CreateExpenseSchema, DELETE(), dynamic, PATCH(), PatchActionSchema, POST(), requireSuperAdmin(), runtime (+16 more)

### Community 57 - "database.ts"
Cohesion: 0.15
Nodes (15): dynamic, metadata, PlanesPage(), PlanesPageProps, PlanesPageClient(), getAnnualRenewalWindow(), isSameSubscriptionSelection(), normalizeSelectedModulesForTier() (+7 more)

### Community 58 - "saas-finance-engine.ts"
Cohesion: 0.18
Nodes (19): OverviewPayload, buildF29IcsCalendar(), DEFAULT_SAAS_VENDORS, GEMINI_MODEL_RATES_USD_PER_1M, getF29DueDateParts(), SaasAiUsageEntry, SaasAutomationLog, SaasDteQueueItem (+11 more)

### Community 59 - "keep-alive/route.ts"
Cohesion: 0.23
Nodes (16): dynamic, GET(), runtime, dynamic, GET(), runtime, isResendConfigured(), sendAutonomousAlertEmail() (+8 more)

### Community 60 - "Button"
Cohesion: 0.16
Nodes (28): NewEventPage(), EventsPage(), TrashPage(), FeatureLockCard(), inferRequiredDemoTier(), TIER_VISUAL_META, EventForm(), onSubmit() (+20 more)

### Community 61 - "ai-optimizer.ts"
Cohesion: 0.14
Nodes (14): CompanyRow, CompanyBrandingDialogProps, PlansAdminTabProps, UseVerticalWorkspaceOptions, AI_ENGINE_PROFILES, AI_LRU_CACHE, AiEngineProfile, AiGuardResult (+6 more)

### Community 62 - "cost-metadata.ts"
Cohesion: 0.15
Nodes (15): CostColumnOptions, getColumns(), RESOURCE_BADGE_STYLES, ResourceIcon(), CHILE_HONORARIOS_RETENTION_2026, CostTaxBreakdown, CostTemplatePreset, INSUMO_KEYWORDS (+7 more)

### Community 63 - "next"
Cohesion: 0.20
Nodes (9): next, @supabase/ssr, GET(), dynamic, maskEmail(), POST(), runtime, createClient() (+1 more)

### Community 64 - "demo/page.tsx"
Cohesion: 0.20
Nodes (12): DemoEntryContent(), DemoEntryRedirectPage(), SAFE_DEMO_DESTINATIONS, VALID_DEMO_PLANS, FeatureLockCardProps, DemoPlanGapFeature, getSectionPlanGapSummary(), NEXT_TIER_MAP (+4 more)

### Community 65 - "suggest-costs/route.ts"
Cohesion: 0.32
Nodes (12): buildDeterministicOptimizeFallback(), buildDeterministicSuggestFallback(), extractLinesFromTextFallback(), POST(), resolveStyleProfileForRequest(), runtime, buildAiCacheKey(), filterRelevantCatalog() (+4 more)

### Community 66 - "use-fx-rates.ts"
Cohesion: 0.27
Nodes (10): fetchFxEndpoint(), isValidRatesPayload(), listeners, notifyListeners(), readStoredFx(), UseFxRatesOptions, UseFxRatesResult, writeStoredFx() (+2 more)

### Community 67 - "planes-page-client.tsx"
Cohesion: 0.33
Nodes (9): PlanDetailModalProps, PlansMatrixProps, PlanesPageClientProps, AiGuardCheckResult, CostCreationGuardResult, ProjectCreationGuardResult, SubscriptionAddon, SubscriptionPlan (+1 more)

### Community 68 - "ocr-invoice/route.ts"
Cohesion: 0.43
Nodes (6): deterministicParseInvoiceText(), dynamic, matchKnownVendor(), POST(), runtime, SUPER_ADMIN_EMAIL

### Community 69 - "faq-section.tsx"
Cohesion: 0.33
Nodes (5): FaqSectionProps, FaqItem, PUBLIC_FAQS, VERTICAL_SPECIALTY_SPOTLIGHTS, VerticalSpecialtySpotlight

## Knowledge Gaps
- **14 isolated node(s):** `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti`, `@types/node`, `@types/pdf-parse` (+9 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 532 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `FiguraGuideBot.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `financial-advisor/route.ts`, `plans-matrix.tsx`, `useWorkspaceConfig`, `database.ts`, `register-owner/route.ts`, `createAdminClient`, `react`, `lucide-react`, `quote-examples/route.ts`, `Button`, `getSantiagoDateString`, `account-admin-client.tsx`, `constants.ts`, `[token]/page.tsx`, `companies/route.ts`, `draft-assistant/route.ts`, `getAuthenticatedContext`, `app/layout.tsx`, `public-site-shell.tsx`, `finance-core.ts`, `src/middleware.ts`, `ai-suggestions-grid.tsx`, `khipu/route.ts`, `saas-hq-storage.ts`, `database.ts`, `keep-alive/route.ts`, `Button`, `ai-optimizer.ts`, `demo/page.tsx`, `suggest-costs/route.ts`, `planes-page-client.tsx`, `ocr-invoice/route.ts`?**
  _High betweenness centrality (0.116) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti` to the rest of the system?**
  _14 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `FiguraGuideBot.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07402031930333818 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `FiguraGuideBot.tsx`, `package.json`, `plans-matrix.tsx`, `useWorkspaceConfig`, `database.ts`, `lucide-react`, `Button`, `account-admin-client.tsx`, `[token]/page.tsx`, `chilean-number-input.tsx`, `client-quote-pdf-dialog.tsx`, `public-site-shell.tsx`, `finance-core.ts`, `ai-suggestions-grid.tsx`, `use-user.ts`, `Button`, `demo/page.tsx`, `use-fx-rates.ts`, `planes-page-client.tsx`, `faq-section.tsx`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `Button` to `[token]/page.tsx`, `FiguraGuideBot.tsx`, `planes-page-client.tsx`, `plans-matrix.tsx`, `useWorkspaceConfig`, `faq-section.tsx`, `database.ts`, `public-site-shell.tsx`, `finance-core.ts`, `ai-suggestions-grid.tsx`, `react`, `lucide-react`, `Button`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.07936507936507936 - nodes in this community are weakly interconnected._
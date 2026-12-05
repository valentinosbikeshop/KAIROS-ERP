# Graph Report - resilient-volta  (2026-12-05)

## Corpus Check
- 229 files · ~306,850 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 1566 nodes · 6813 edges · 65 communities (59 shown, 6 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 17 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7956f875`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- FiguraGuideBot.tsx
- package.json
- m5-tier5-hardening.test.mjs
- ai-optimizer.ts
- database.ts
- Button
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- industry-demo-datasets.ts
- admin.ts
- .eslintrc.json
- m2-pricing-entitlements.test.mjs
- [id]/page.tsx
- vercel.json
- useWorkspaceConfig
- createAdminClient
- devDependencies
- governance/page.tsx
- tier4-scenarios.spec.mjs
- allowScripts
- scripts
- finance-core.ts
- client-quote-pdf-dialog.tsx
- CardContent
- getSantiagoDateString
- header.tsx
- constants.ts
- LocalQueryBuilder
- verify/route.ts
- Event
- formatCLP
- register-form.tsx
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
- planes/page.tsx
- treasury/page.tsx
- Checklist de Lanzamiento Comercial en Chile — FIGURA ERP
- next
- m6-santiago-date.test.mjs
- public-site-shell.tsx
- entitlements.ts
- 2. Análisis Profundo por Vertical y Especificación de Fórmulas
- companies/route.ts
- use-user.ts
- feature-gate.tsx
- next
- utils.ts
- lucide-react
- createClient
- vertical-modules.ts
- Badge
- plans-matrix.tsx
- VerticalWorkspaceShell

## God Nodes (most connected - your core abstractions)
1. `Button` - 138 edges
2. `cn()` - 127 edges
3. `react` - 91 edges
4. `Badge()` - 91 edges
5. `formatCLP()` - 83 edges
6. `useWorkspaceConfig()` - 82 edges
7. `next` - 81 edges
8. `lucide-react` - 80 edges
9. `CardContent` - 77 edges
10. `Card` - 75 edges

## Surprising Connections (you probably didn't know these)
- `8. Cumplimiento Legal y Comercial (Chile)` --references--> `PlanDetailModal()`  [INFERRED]
  docs/LAUNCH_CHECKLIST_CL.md → src/components/billing/plan-detail-modal.tsx
- `Matriz Comparativa Consolidada (9 Verticales)` --references--> `IndustryType`  [INFERRED]
  docs/COMPETITOR_VERTICAL_BENCHMARK.md → src/types/database.ts
- `Direct Autonomous Execution Directive` --references--> `main()`  [INFERRED]
  .agents/rules/autonomous_execution.md → tests/e2e/run-all.mjs
- `RubrosPage()` --calls--> `RubrosPageClient()`  [EXTRACTED]
  src/app/rubros/page.tsx → src/components/marketing/rubros-page-client.tsx
- `PlansAdminTabProps` --references--> `Organization`  [EXTRACTED]
  src/components/governance/plans-admin-tab.tsx → src/types/database.ts

## Import Cycles
- 3-file cycle: `src/lib/cost-metadata.ts -> src/lib/utils.ts -> src/lib/finance-core.ts -> src/lib/cost-metadata.ts`

## Communities (65 total, 6 thin omitted)

### Community 0 - "FiguraGuideBot.tsx"
Cohesion: 0.17
Nodes (17): framer-motion, computePopoverPosition(), FiguraGuideBot(), FiguraMascot(), MascotMood, FIGURA_TOUR_STORAGE_KEY, FiguraTourContext, FiguraTourContextValue (+9 more)

### Community 1 - "package.json"
Cohesion: 0.11
Nodes (17): name, private, version, autoprefixer, canvas-confetti, class-variance-authority, clsx, eslint (+9 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.12
Nodes (9): dynamic, runtime, collectNodes(), __dirname, extractText(), __filename, repoRoot, resolve() (+1 more)

### Community 3 - "ai-optimizer.ts"
Cohesion: 0.08
Nodes (54): @google/genai, pdf-parse, buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), hasUsableStyleProfile(), POST() (+46 more)

### Community 4 - "database.ts"
Cohesion: 0.15
Nodes (26): metadata, RubrosPage(), RubrosPageProps, PlanDetailModalProps, PlansMatrixProps, PlanesPageClientProps, RubrosPageClientProps, INDUSTRY_BLUEPRINTS (+18 more)

### Community 5 - "Button"
Cohesion: 0.19
Nodes (32): buildDuoPresetOverride(), buildProposalRow(), currIsBoleta(), ProposalItem, StrategicPricingDialog(), ConsolidateDialog(), DistributeInsumoDialog(), EditEventDialog() (+24 more)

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

### Community 10 - "admin.ts"
Cohesion: 0.14
Nodes (18): dynamic, generateInviteCode(), POST(), RegisterOwnerSchema, runtime, slugify(), CompanyRow, CompanyBrandingDialogProps (+10 more)

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.07
Nodes (21): nextConfig, typescript, ../../src/app/welcome/_components/industry-data.ts, __dirname, __filename, repoRoot, resolve(), tryResolveFile() (+13 more)

### Community 13 - "[id]/page.tsx"
Cohesion: 0.09
Nodes (40): react-dom, EventDetailPage(), DemoAiChatbotUpsell(), EventFormProps, FileUpload(), FileUploadProps, FloatingDraftAssistant(), Message (+32 more)

### Community 18 - "useWorkspaceConfig"
Cohesion: 0.15
Nodes (35): @tanstack/react-table, CostsPage(), ReportPage(), CostColumnOptions, getColumns(), RESOURCE_BADGE_STYLES, ResourceIcon(), CostFormDialog() (+27 more)

### Community 19 - "createAdminClient"
Cohesion: 0.08
Nodes (59): zod, PATCH(), dynamic, isAuthorizedSuperAdmin(), PATCH(), PatchBodySchema, runtime, UpdateAddonSchema (+51 more)

### Community 20 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+5 more)

### Community 21 - "governance/page.tsx"
Cohesion: 0.19
Nodes (31): GovernancePage(), SeatSummary, UsersManagementSection(), UsersManagementSectionProps, AiSuggestionsGrid(), emptySuggestion, GridAction, EventItemsTable() (+23 more)

### Community 22 - "tier4-scenarios.spec.mjs"
Cohesion: 0.13
Nodes (38): assertChileanFormat(), assertPdfContains(), assertPdfHasBankDetails(), assertPdfHasLogo(), assertPdfOmitsBankDetails(), assertPdfOmitsLogo(), downloadToBuffer(), extractDrawnImagesFromPdf() (+30 more)

### Community 23 - "allowScripts"
Cohesion: 0.33
Nodes (6): allowScripts, core-js, @google/genai, protobufjs, unrs-resolver, wnrs-resolver

### Community 24 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test:e2e

### Community 25 - "finance-core.ts"
Cohesion: 0.08
Nodes (36): AiSuggestionsGridProps, EventItemsTableProps, formatPdfMoney(), computeItemFinancials(), computeProjectFinancials(), convertCurrency(), convertToClp(), ExecutedCashSummary (+28 more)

### Community 26 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.08
Nodes (57): ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), classifyFileType(), DELETE(), dynamic, extractTextFromUploadedFile(), GET() (+49 more)

### Community 27 - "CardContent"
Cohesion: 0.24
Nodes (37): MfaChallengePage(), PendingPage(), TotpFactor, PlansAdminTab(), Card, CardContent, CardDescription, CardHeader (+29 more)

### Community 28 - "getSantiagoDateString"
Cohesion: 0.13
Nodes (22): dynamic, GET(), runtime, fetchFxEndpoint(), isValidRatesPayload(), listeners, notifyListeners(), readStoredFx() (+14 more)

### Community 29 - "header.tsx"
Cohesion: 0.18
Nodes (15): react, DemoAiChatbotUpsellProps, Header(), HeaderProps, ButtonProps, buttonVariants, DropdownMenu(), DropdownMenuContent() (+7 more)

### Community 30 - "constants.ts"
Cohesion: 0.08
Nodes (36): @supabase/supabase-js, dynamic, runtime, SwitchCompanySchema, dynamic, GET(), runtime, POST() (+28 more)

### Community 31 - "LocalQueryBuilder"
Cohesion: 0.10
Nodes (4): evaluateSingleCondition(), getColumnValue(), LocalQueryBuilder, matchLikePattern()

### Community 32 - "verify/route.ts"
Cohesion: 0.17
Nodes (17): dynamic, POST(), runtime, VerifyBillingSchema, GET(), dynamic, POST(), runtime (+9 more)

### Community 33 - "Event"
Cohesion: 0.14
Nodes (19): EventTreasurySummary, PublicBankInfo, PublicQuoteData, PublicQuoteItem, BankReconcilerProps, ConsolidateDialogProps, DistributeInsumoDialogProps, EditEventDialogProps (+11 more)

### Community 34 - "formatCLP"
Cohesion: 0.24
Nodes (17): recharts, AnalyticsPage(), DashboardData, DashboardPage(), ShowcaseEvent, COLORS, CostDistribution(), KpiCards() (+9 more)

### Community 35 - "register-form.tsx"
Cohesion: 0.11
Nodes (28): LoginPage(), RegisterPage(), ResetPasswordContent(), ResetPasswordPage(), DemoEntryContent(), DemoEntryRedirectPage(), SAFE_DEMO_DESTINATIONS, VALID_DEMO_PLANS (+20 more)

### Community 36 - "local-demo-client.ts"
Cohesion: 0.19
Nodes (26): buildInitialDemoDatabase(), enableLocalDemoMode(), getDemoPlanModules(), getLocalDemoConfig(), getLocalDemoStats(), INDUSTRY_DEMO_COMPANIES, loadDb(), LOCAL_DEMO_CONSENT_KEY (+18 more)

### Community 37 - "fixtures.mjs"
Cohesion: 0.12
Nodes (25): crc32(), CRC_TABLE, duoColegio2DiasText(), duoGenderRevealText(), duoMatrimonioCyberText(), { jsPDF }, makeCorruptPdfBuffer(), makeCorruptPngBuffer() (+17 more)

### Community 38 - "m3-account-ai-pdf.test.mjs"
Cohesion: 0.15
Nodes (6): jspdf, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 39 - "harness.mjs"
Cohesion: 0.11
Nodes (25): Direct Autonomous Execution Directive, buildChildEnv(), computeRutDv(), DEFAULT_PORT, DEMO_CONSENT_KEY, DEMO_STORAGE_KEY, DEMO_TOUR_COMPLETED_KEY, ensurePrimaryServer() (+17 more)

### Community 40 - "ChileanNumberInput"
Cohesion: 0.29
Nodes (15): ChileanNumberInputProps, formatForDisplay(), toNumericOrNull(), InputProps, ChileanInputOptions, ChileanInputResolution, clampAndRoundChilean(), formatChileanNumber() (+7 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "tailwind.config.ts"
Cohesion: 0.50
Nodes (3): tailwindcss, tailwindcss-animate, config

### Community 43 - "audit.ts"
Cohesion: 0.14
Nodes (16): appendLocalDemoAuditLog(), AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, AuditAction, AuditActorContext, AuditEntityRef, AuditEntityType, AuditLogQueryFilters (+8 more)

### Community 44 - "pdf-logo.ts"
Cohesion: 0.23
Nodes (19): blobToDataUrl(), computeContainedLogoBox(), decodeBase64Bytes(), detectDataUrlFormat(), DrawnPdfLogoResult, drawOrgLogoInPdf(), isBlockedPrivateHostname(), isPrivateOrReservedIpv4() (+11 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.33
Nodes (3): instrumentSerif, metadata, plusJakarta

### Community 46 - "planes/page.tsx"
Cohesion: 0.40
Nodes (5): dynamic, metadata, PlanesPage(), PlanesPageProps, PlanesPageClient()

### Community 47 - "treasury/page.tsx"
Cohesion: 0.10
Nodes (42): xlsx, CashflowChart, TreasuryPage(), TreasuryTab, BankReconciler(), ExpenseDocMode, normalizeChileanDate(), normalizeChileanNumber() (+34 more)

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.18
Nodes (10): 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (F29/RCV vs. Timbraje DTE), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas), 8. Cumplimiento Legal y Comercial (Chile) (+2 more)

### Community 49 - "next"
Cohesion: 0.36
Nodes (7): updateSession(), clearDemoCookies(), config, DEMO_COOKIE_NAMES, isPublicPagePath(), middleware(), redirectWithCookies()

### Community 50 - "m6-santiago-date.test.mjs"
Cohesion: 0.13
Nodes (13): playwright-core, assert(), findBrowserExecutable(), runAudit(), waitForServer(), __dirname, __filename, repoRoot (+5 more)

### Community 51 - "public-site-shell.tsx"
Cohesion: 0.09
Nodes (43): EmpresaPage(), metadata, metadata, PlataformaPage(), EmpresaContent(), EmpresaPageClient(), SECURITY_PILLARS, SII_ENGINEERING_SPECS (+35 more)

### Community 52 - "entitlements.ts"
Cohesion: 0.15
Nodes (24): CheckoutSchema, dynamic, runtime, dynamic, runtime, BillingPage(), BillingPageContent(), PlansAdminTabProps (+16 more)

### Community 53 - "2. Análisis Profundo por Vertical y Especificación de Fórmulas"
Cohesion: 0.13
Nodes (14): 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm, 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`), 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`), 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`), 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`), 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`), 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`), 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`) (+6 more)

### Community 54 - "companies/route.ts"
Cohesion: 0.17
Nodes (14): BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, generateInviteCode(), GET(), isAuthorizedSuperAdmin(), POST() (+6 more)

### Community 55 - "use-user.ts"
Cohesion: 0.16
Nodes (21): UserRow, AUTH_ISOLATED_PREFIXES, BUS_EVENTS, canUseFastLocalDemoSync(), emit(), ensureAuthSubscription(), getServerSnapshot(), getSnapshot() (+13 more)

### Community 56 - "feature-gate.tsx"
Cohesion: 0.17
Nodes (14): FeatureLockCardProps, inferRequiredDemoTier(), TIER_VISUAL_META, DemoPlanGapFeature, getSectionPlanGapSummary(), NEXT_TIER_MAP, normalizeTier(), resolveSectionKey() (+6 more)

### Community 57 - "next"
Cohesion: 0.17
Nodes (11): next, @supabase/ssr, GET(), AcceptQuoteSchema, dynamic, POST(), runtime, createClient() (+3 more)

### Community 58 - "utils.ts"
Cohesion: 0.19
Nodes (11): HomePage(), metadata, ArchitecturalFlowCanvas(), NODES, PATHS, SPRING, AI_COPILOTS, HomeContent() (+3 more)

### Community 59 - "lucide-react"
Cohesion: 0.24
Nodes (14): lucide-react, DashboardLayout(), FiguraGuideBot, TierWorkspaceBanner(), FiguraTourProvider(), adminLinks, navLinks, Sidebar() (+6 more)

### Community 60 - "createClient"
Cohesion: 0.26
Nodes (16): NewEventPage(), EventsPage(), TrashPage(), FeatureLockCard(), EventForm(), onSubmit(), canCreateProject(), countProjectsForQuota() (+8 more)

### Community 61 - "vertical-modules.ts"
Cohesion: 0.05
Nodes (47): Props, Props, Props, Props, Props, Props, Props, Props (+39 more)

### Community 62 - "Badge"
Cohesion: 0.30
Nodes (9): SecurityPage(), OnboardingStudioPage(), PublicQuotePortalPage(), MfaSettingsCard(), EventCard(), Badge(), BadgeProps, badgeVariants (+1 more)

### Community 63 - "plans-matrix.tsx"
Cohesion: 0.30
Nodes (10): ALL_MODULES_ORDER, buildPersuasivePitch(), MODULE_DESCRIPTIONS, PlanDetailModal(), getMissingHighlights(), getPlanRoiNudge(), PlansMatrix(), ALL_MODULE_KEYS (+2 more)

## Knowledge Gaps
- **15 isolated node(s):** `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti`, `@types/node`, `@types/pdf-parse` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 503 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `FiguraGuideBot.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `ai-optimizer.ts`, `database.ts`, `Button`, `admin.ts`, `[id]/page.tsx`, `useWorkspaceConfig`, `createAdminClient`, `governance/page.tsx`, `client-quote-pdf-dialog.tsx`, `CardContent`, `getSantiagoDateString`, `header.tsx`, `constants.ts`, `verify/route.ts`, `Event`, `formatCLP`, `register-form.tsx`, `app/layout.tsx`, `planes/page.tsx`, `treasury/page.tsx`, `next`, `public-site-shell.tsx`, `entitlements.ts`, `companies/route.ts`, `feature-gate.tsx`, `utils.ts`, `lucide-react`, `createClient`, `Badge`, `plans-matrix.tsx`?**
  _High betweenness centrality (0.113) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Why does `react` connect `header.tsx` to `FiguraGuideBot.tsx`, `package.json`, `database.ts`, `Button`, `[id]/page.tsx`, `useWorkspaceConfig`, `governance/page.tsx`, `client-quote-pdf-dialog.tsx`, `CardContent`, `getSantiagoDateString`, `Event`, `formatCLP`, `register-form.tsx`, `ChileanNumberInput`, `treasury/page.tsx`, `public-site-shell.tsx`, `entitlements.ts`, `use-user.ts`, `utils.ts`, `lucide-react`, `createClient`, `vertical-modules.ts`, `Badge`, `plans-matrix.tsx`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
- **Why does `IndustryType` connect `database.ts` to `FiguraGuideBot.tsx`, `register-form.tsx`, `local-demo-client.ts`, `Button`, `industry-demo-datasets.ts`, `admin.ts`, `[id]/page.tsx`, `planes/page.tsx`, `public-site-shell.tsx`, `entitlements.ts`, `2. Análisis Profundo por Vertical y Especificación de Fórmulas`, `CardContent`, `vertical-modules.ts`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `ai-optimizer.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07782898105478751 - nodes in this community are weakly interconnected._
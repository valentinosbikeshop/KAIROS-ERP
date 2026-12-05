# Graph Report - resilient-volta  (2026-12-01)

## Corpus Check
- 206 files · ~276,268 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 1393 nodes · 5966 edges · 47 communities (42 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1b0e1577`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- FiguraGuideBot.tsx
- package.json
- m5-tier5-hardening.test.mjs
- ai-optimizer.ts
- entitlements.ts
- createAdminClient
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- industries.ts
- governance/page.tsx
- .eslintrc.json
- m2-pricing-entitlements.test.mjs
- client-quote-pdf-dialog.tsx
- vercel.json
- useWorkspaceConfig
- admin.ts
- devDependencies
- costs/page.tsx
- tier4-scenarios.spec.mjs
- allowScripts
- scripts
- finance-core.ts
- ai-suggestions-grid.tsx
- Button
- santiago-date.ts
- header.tsx
- constants.ts
- LocalQueryBuilder
- verify/route.ts
- Event
- columns.tsx
- local-demo-client.ts
- fixtures.mjs
- m3-account-ai-pdf.test.mjs
- harness.mjs
- ChileanNumberInput
- Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile
- tailwind.config.ts
- pdf-logo.ts
- app/layout.tsx
- Checklist de Lanzamiento Comercial en Chile — FIGURA ERP
- m6-santiago-date.test.mjs
- share/route.ts

## God Nodes (most connected - your core abstractions)
1. `Button` - 114 edges
2. `cn()` - 100 edges
3. `useWorkspaceConfig()` - 77 edges
4. `react` - 76 edges
5. `Badge()` - 74 edges
6. `next` - 71 edges
7. `formatCLP()` - 69 edges
8. `lucide-react` - 65 edges
9. `createClient()` - 63 edges
10. `CardContent` - 57 edges

## Surprising Connections (you probably didn't know these)
- `8. Cumplimiento Legal y Comercial (Chile)` --references--> `PlanDetailModal()`  [INFERRED]
  docs/LAUNCH_CHECKLIST_CL.md → src/components/billing/plan-detail-modal.tsx
- `Direct Autonomous Execution Directive` --references--> `main()`  [INFERRED]
  .agents/rules/autonomous_execution.md → tests/e2e/run-all.mjs
- `CompanyRow` --inherits--> `Organization`  [EXTRACTED]
  src/app/(dashboard)/governance/page.tsx → src/types/database.ts
- `CompanyBrandingDialogProps` --references--> `Organization`  [EXTRACTED]
  src/components/governance/company-branding-dialog.tsx → src/types/database.ts
- `TableCaption` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/table.tsx → src/lib/utils.ts

## Import Cycles
- 3-file cycle: `src/lib/cost-metadata.ts -> src/lib/utils.ts -> src/lib/finance-core.ts -> src/lib/cost-metadata.ts`

## Communities (47 total, 5 thin omitted)

### Community 0 - "FiguraGuideBot.tsx"
Cohesion: 0.13
Nodes (23): FeatureLockCardProps, DemoPlanGapFeature, getSectionPlanGapSummary(), NEXT_TIER_MAP, normalizeTier(), resolveSectionKey(), SectionPlanGapSummary, computePopoverPosition() (+15 more)

### Community 1 - "package.json"
Cohesion: 0.10
Nodes (19): name, private, version, autoprefixer, canvas-confetti, clsx, eslint, eslint-config-next (+11 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.12
Nodes (9): dynamic, runtime, collectNodes(), __dirname, extractText(), __filename, repoRoot, resolve() (+1 more)

### Community 3 - "ai-optimizer.ts"
Cohesion: 0.08
Nodes (52): @google/genai, classifyFileType(), extractTextFromUploadedFile(), buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), POST() (+44 more)

### Community 4 - "entitlements.ts"
Cohesion: 0.08
Nodes (48): dynamic, isAuthorizedSuperAdmin(), PatchBodySchema, runtime, UpdateAddonSchema, UpdateOrgSubscriptionSchema, UpdatePlanSchema, CheckoutSchema (+40 more)

### Community 5 - "createAdminClient"
Cohesion: 0.08
Nodes (56): zod, BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, generateInviteCode(), GET(), isAuthorizedSuperAdmin() (+48 more)

### Community 6 - "01 · Estrategia de Marca & Posicionamiento — FIGURA"
Cohesion: 0.04
Nodes (41): 01 · Estrategia de Marca & Posicionamiento — FIGURA, 1. Génesis del Nombre (Identidad del Fundador), 2. Declaración de Posicionamiento, 3. Territorio de Marca & Arquetipo, 4. Los 9 Verticales Oficiales de FIGURA, 5. Tono de Voz & Reglas Editoriales (Cero "AI Slop"), Lista Negra de Clichés ("AI Slop" Prohibido), Principios de Redacción (+33 more)

### Community 7 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, forceConsistentCasingInFileNames, incremental, isolatedModules, jsx, lib (+11 more)

### Community 8 - "dependencies"
Cohesion: 0.10
Nodes (21): dependencies, canvas-confetti, class-variance-authority, clsx, framer-motion, @google/genai, html2canvas, jspdf (+13 more)

### Community 9 - "industries.ts"
Cohesion: 0.10
Nodes (28): DemoEntryContent(), DemoEntryRedirectPage(), VALID_DEMO_PLANS, BeforeAfterSectionProps, HeroConsoleProps, CostResourceType, StaffModality, DemoCostSeed (+20 more)

### Community 10 - "governance/page.tsx"
Cohesion: 0.15
Nodes (39): CompanyRow, GovernancePage(), SeatSummary, UserRow, UsersManagementSection(), UsersManagementSectionProps, CostsTable(), currIsBoleta() (+31 more)

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.07
Nodes (20): nextConfig, typescript, __dirname, __filename, repoRoot, resolve(), tryResolveFile(), browserEnv (+12 more)

### Community 13 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.05
Nodes (82): ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), DELETE(), dynamic, GET(), isSuperAdminUser(), persistOrgExamples() (+74 more)

### Community 18 - "useWorkspaceConfig"
Cohesion: 0.09
Nodes (51): EventDetailPage(), ReportPage(), FileUpload(), FileUploadProps, FloatingDraftAssistant(), Message, FloatingFinancialAdvisor(), Message (+43 more)

### Community 19 - "admin.ts"
Cohesion: 0.14
Nodes (18): dynamic, generateInviteCode(), POST(), RegisterOwnerSchema, runtime, slugify(), AcceptQuoteSchema, dynamic (+10 more)

### Community 20 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+5 more)

### Community 21 - "costs/page.tsx"
Cohesion: 0.20
Nodes (25): CostsPage(), CostFormDialog(), DistributeInsumoDialog(), EditEventDialog(), getProjectTypeOptions(), Dialog(), DialogDescription(), DialogFooter() (+17 more)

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
Cohesion: 0.16
Nodes (23): buildDuoPresetOverride(), buildProposalRow(), parseCostMetadata(), applyRetentionPolicy(), computeItemFinancials(), computeProjectFinancials(), convertCurrency(), convertToClp() (+15 more)

### Community 26 - "ai-suggestions-grid.tsx"
Cohesion: 0.25
Nodes (19): AiSuggestionsGrid(), AiSuggestionsGridProps, emptySuggestion, GridAction, ConsolidateDialog(), EventItemsTable(), EventItemsTableProps, getBaseQuantityConfig() (+11 more)

### Community 27 - "Button"
Cohesion: 0.06
Nodes (145): class-variance-authority, lucide-react, react, recharts, LoginPage(), MfaChallengePage(), PendingPage(), RegisterPage() (+137 more)

### Community 28 - "santiago-date.ts"
Cohesion: 0.05
Nodes (59): dynamic, GET(), runtime, fetchFxEndpoint(), isValidRatesPayload(), listeners, notifyListeners(), readStoredFx() (+51 more)

### Community 29 - "header.tsx"
Cohesion: 0.27
Nodes (11): Header(), HeaderProps, DropdownMenu(), DropdownMenuContent(), DropdownMenuContext, DropdownMenuContextType, DropdownMenuItem(), DropdownMenuLabel() (+3 more)

### Community 30 - "constants.ts"
Cohesion: 0.06
Nodes (45): next, @supabase/ssr, @supabase/supabase-js, dynamic, POST(), runtime, SwitchCompanySchema, GET() (+37 more)

### Community 31 - "LocalQueryBuilder"
Cohesion: 0.10
Nodes (4): evaluateSingleCondition(), getColumnValue(), LocalQueryBuilder, matchLikePattern()

### Community 32 - "verify/route.ts"
Cohesion: 0.16
Nodes (17): dynamic, POST(), runtime, VerifyBillingSchema, dynamic, GET(), runtime, dynamic (+9 more)

### Community 33 - "Event"
Cohesion: 0.21
Nodes (14): EventTreasurySummary, BankReconcilerProps, ConsolidateDialogProps, DistributeInsumoDialogProps, EditEventDialogProps, EventCardProps, FloatingDraftAssistantProps, FloatingFinancialAdvisorProps (+6 more)

### Community 34 - "columns.tsx"
Cohesion: 0.21
Nodes (11): @tanstack/react-table, CostColumnOptions, getColumns(), RESOURCE_BADGE_STYLES, ResourceIcon(), CostFormDialogProps, CostsTableProps, StrategicPricingDialogProps (+3 more)

### Community 36 - "local-demo-client.ts"
Cohesion: 0.18
Nodes (30): DemoBanner(), buildIndustryDemoDataset(), buildInitialDemoDatabase(), createLocalDemoSupabaseClient(), disableLocalDemoMode(), enableLocalDemoMode(), getDemoPlanModules(), getLocalDemoConfig() (+22 more)

### Community 37 - "fixtures.mjs"
Cohesion: 0.12
Nodes (25): crc32(), CRC_TABLE, duoColegio2DiasText(), duoGenderRevealText(), duoMatrimonioCyberText(), { jsPDF }, makeCorruptPdfBuffer(), makeCorruptPngBuffer() (+17 more)

### Community 38 - "m3-account-ai-pdf.test.mjs"
Cohesion: 0.14
Nodes (7): jspdf, xlsx, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 39 - "harness.mjs"
Cohesion: 0.11
Nodes (25): Direct Autonomous Execution Directive, buildChildEnv(), computeRutDv(), DEFAULT_PORT, DEMO_CONSENT_KEY, DEMO_STORAGE_KEY, DEMO_TOUR_COMPLETED_KEY, ensurePrimaryServer() (+17 more)

### Community 40 - "ChileanNumberInput"
Cohesion: 0.32
Nodes (15): ChileanNumberInput, ChileanNumberInputProps, formatForDisplay(), toNumericOrNull(), InputProps, ChileanInputOptions, ChileanInputResolution, clampAndRoundChilean() (+7 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "tailwind.config.ts"
Cohesion: 0.50
Nodes (3): tailwindcss, tailwindcss-animate, config

### Community 44 - "pdf-logo.ts"
Cohesion: 0.23
Nodes (19): blobToDataUrl(), computeContainedLogoBox(), decodeBase64Bytes(), detectDataUrlFormat(), DrawnPdfLogoResult, drawOrgLogoInPdf(), isBlockedPrivateHostname(), isPrivateOrReservedIpv4() (+11 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.33
Nodes (3): instrumentSerif, metadata, plusJakarta

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.18
Nodes (10): 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (F29/RCV vs. Timbraje DTE), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas), 8. Cumplimiento Legal y Comercial (Chile) (+2 more)

### Community 50 - "m6-santiago-date.test.mjs"
Cohesion: 0.13
Nodes (13): playwright-core, assert(), findBrowserExecutable(), runAudit(), waitForServer(), __dirname, __filename, repoRoot (+5 more)

### Community 51 - "share/route.ts"
Cohesion: 0.27
Nodes (8): dynamic, GET(), isMissingSchemaColumnError(), runtime, dynamic, metadata, WelcomeLandingPage(), fetchPlansAndAddonsServer()

## Knowledge Gaps
- **14 isolated node(s):** `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti`, `@types/node`, `@types/pdf-parse` (+9 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 441 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `constants.ts` to `FiguraGuideBot.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `ai-optimizer.ts`, `entitlements.ts`, `createAdminClient`, `industries.ts`, `governance/page.tsx`, `client-quote-pdf-dialog.tsx`, `useWorkspaceConfig`, `admin.ts`, `costs/page.tsx`, `ai-suggestions-grid.tsx`, `Button`, `santiago-date.ts`, `header.tsx`, `verify/route.ts`, `local-demo-client.ts`, `app/layout.tsx`, `share/route.ts`?**
  _High betweenness centrality (0.097) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `html2canvas`, `@types/canvas-confetti` to the rest of the system?**
  _14 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `FiguraGuideBot.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12535612535612536 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `FiguraGuideBot.tsx`, `package.json`, `columns.tsx`, `entitlements.ts`, `local-demo-client.ts`, `industries.ts`, `governance/page.tsx`, `client-quote-pdf-dialog.tsx`, `useWorkspaceConfig`, `costs/page.tsx`, `ai-suggestions-grid.tsx`, `header.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `FiguraGuideBot.tsx`, `package.json`, `entitlements.ts`, `local-demo-client.ts`, `ChileanNumberInput`, `industries.ts`, `governance/page.tsx`, `client-quote-pdf-dialog.tsx`, `useWorkspaceConfig`, `costs/page.tsx`, `ai-suggestions-grid.tsx`, `santiago-date.ts`, `header.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
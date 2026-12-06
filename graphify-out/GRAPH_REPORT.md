# Graph Report - resilient-volta  (2026-12-06)

## Corpus Check
- 275 files · ~378,278 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 2018 nodes · 8528 edges · 83 communities (75 shown, 8 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f90449c7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- (dashboard)/layout.tsx
- package.json
- m5-tier5-hardening.test.mjs
- vertical-modules.ts
- database.ts
- useWorkspaceConfig
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- demo/page.tsx
- spreadsheet-io.ts
- .eslintrc.json
- m2-pricing-entitlements.test.mjs
- santiago-date.ts
- vercel.json
- pdf-logo.ts
- Organization
- devDependencies
- governance/page.tsx
- tier4-scenarios.spec.mjs
- allowScripts
- scripts
- public-site-shell.tsx
- createAdminClient
- Button
- fx-rates.ts
- vertical-workspace-shell.tsx
- action/route.ts
- LocalQueryBuilder
- support-agent.ts
- Event
- rubros-page-client.tsx
- motion-primitives.tsx
- local-demo-client.ts
- fixtures.mjs
- m3-account-ai-pdf.test.mjs
- harness.mjs
- register-owner/route.ts
- Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile
- chat/route.ts
- eslint.config.mjs
- app/layout.tsx
- home-page-client.tsx
- support-access.ts
- Checklist de Lanzamiento Comercial en Chile — FIGURA ERP
- src/middleware.ts
- adversarial-playwright-audit.mjs
- m6-santiago-date.test.mjs
- saas-storage.ts
- 2. Análisis Profundo por Vertical y Especificación de Fórmulas
- industry-demo-datasets.ts
- use-user.ts
- saas-hq-storage.ts
- use-fx-rates.ts
- saas-finance-engine.ts
- autonomous-mailer.ts
- file-validation.ts
- tailwind.config.ts
- health/route.ts
- next
- lucide-react
- sii-dte-provider.ts
- admin.ts
- Button
- client-quote-pdf-dialog.tsx
- isSafeDteWebhookUrl
- account-admin-client.tsx
- email-dns-validator.ts
- SupportWidget.tsx
- audit.ts
- ai-optimizer.ts
- [token]/page.tsx
- draft-assistant/route.ts
- suggest-costs/route.ts
- assertions.mjs
- chilean-number.ts
- checkout/route.ts
- Profile
- Button

## God Nodes (most connected - your core abstractions)
1. `Button` - 152 edges
2. `cn()` - 132 edges
3. `next` - 105 edges
4. `createAdminClient()` - 100 edges
5. `react` - 99 edges
6. `Badge()` - 97 edges
7. `useWorkspaceConfig()` - 95 edges
8. `formatCLP()` - 93 edges
9. `lucide-react` - 89 edges
10. `CardContent` - 81 edges

## Surprising Connections (you probably didn't know these)
- `8. Cumplimiento Legal y Comercial (Chile)` --references--> `PlanDetailModal()`  [INFERRED]
  docs/LAUNCH_CHECKLIST_CL.md → src/components/billing/plan-detail-modal.tsx
- `Matriz Comparativa Consolidada (9 Verticales)` --references--> `IndustryType`  [INFERRED]
  docs/COMPETITOR_VERTICAL_BENCHMARK.md → src/types/database.ts
- `Direct Autonomous Execution Directive` --references--> `main()`  [INFERRED]
  .agents/rules/autonomous_execution.md → tests/e2e/run-all.mjs
- `DELETE()` --calls--> `createAdminClient()`  [EXTRACTED]
  src/app/api/auth/mfa-email/verify/route.ts → src/lib/supabase/admin.ts
- `RubrosPageClientProps` --references--> `IndustryType`  [EXTRACTED]
  src/components/marketing/rubros-page-client.tsx → src/types/database.ts

## Import Cycles
- 3-file cycle: `src/lib/cost-metadata.ts -> src/lib/utils.ts -> src/lib/finance-core.ts -> src/lib/cost-metadata.ts`

## Communities (83 total, 8 thin omitted)

### Community 0 - "(dashboard)/layout.tsx"
Cohesion: 0.06
Nodes (52): framer-motion, DashboardLayout(), FiguraGuideBot, SupportWidget, FeatureLockCardProps, TierWorkspaceBanner(), DemoPlanGapFeature, getSectionPlanGapSummary() (+44 more)

### Community 1 - "package.json"
Cohesion: 0.12
Nodes (16): name, private, version, autoprefixer, canvas-confetti, class-variance-authority, clsx, eslint (+8 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.08
Nodes (17): typescript, dynamic, runtime, collectNodes(), __dirname, extractText(), __filename, repoRoot (+9 more)

### Community 3 - "vertical-modules.ts"
Cohesion: 0.09
Nodes (30): useVerticalWorkspace(), WorkspaceSyncStatus, CateringIngredientRow, ConstruccionEdpPartida, ConsultoriaRoleRow, ConsultoriaSuplidoRow, EventosMinuteroCue, extractOrgVerticalState() (+22 more)

### Community 4 - "database.ts"
Cohesion: 0.10
Nodes (54): BillingDocumentRow, BillingPage(), dynamic, metadata, PlanesPage(), PlanesPageProps, ALL_MODULES_ORDER, buildPersuasivePitch() (+46 more)

### Community 5 - "useWorkspaceConfig"
Cohesion: 0.14
Nodes (45): AnalyticsPage(), CostDistribution, RevenueChart, EventDetailPage(), ReportPage(), AiSuggestionsGrid(), emptySuggestion, GridAction (+37 more)

### Community 6 - "01 · Estrategia de Marca & Posicionamiento — FIGURA"
Cohesion: 0.04
Nodes (41): 01 · Estrategia de Marca & Posicionamiento — FIGURA, 1. Génesis del Nombre (Identidad del Fundador), 2. Declaración de Posicionamiento, 3. Territorio de Marca & Arquetipo, 4. Los 9 Verticales Oficiales de FIGURA, 5. Tono de Voz & Reglas Editoriales (Cero "AI Slop"), Lista Negra de Clichés ("AI Slop" Prohibido), Principios de Redacción (+33 more)

### Community 7 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, forceConsistentCasingInFileNames, incremental, isolatedModules, jsx, lib (+11 more)

### Community 8 - "dependencies"
Cohesion: 0.10
Nodes (20): dependencies, canvas-confetti, class-variance-authority, clsx, fflate, framer-motion, @google/genai, jspdf (+12 more)

### Community 9 - "demo/page.tsx"
Cohesion: 0.50
Nodes (4): DemoEntryContent(), DemoEntryRedirectPage(), SAFE_DEMO_DESTINATIONS, VALID_DEMO_PLANS

### Community 10 - "spreadsheet-io.ts"
Cohesion: 0.24
Nodes (17): buildWorkbookXlsxBytes(), buildWorksheetXml(), columnLettersToIndex(), decodeXmlEntities(), downloadWorkbookXlsx(), escapeXml(), extractXlsxSheets(), indexToColumnLetters() (+9 more)

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.06
Nodes (25): nextConfig, __dirname, __filename, repoRoot, resolve(), tryResolveFile(), browserEnv, __dirname (+17 more)

### Community 13 - "santiago-date.ts"
Cohesion: 0.22
Nodes (13): DATE_PARTS_FORMATTER, DATETIME_PARTS_FORMATTER, DISPLAY_DATE_LONG_FORMATTER, DISPLAY_DATE_SHORT_FORMATTER, extractParts(), formatIsoDate(), formatSantiagoLocaleDate(), parseDateOnlySafe() (+5 more)

### Community 18 - "pdf-logo.ts"
Cohesion: 0.23
Nodes (18): blobToDataUrl(), computeContainedLogoBox(), decodeBase64Bytes(), detectDataUrlFormat(), DrawnPdfLogoResult, isBlockedPrivateHostname(), isPrivateOrReservedIpv4(), isSafeLogoDisplayUrl() (+10 more)

### Community 19 - "Organization"
Cohesion: 0.07
Nodes (43): BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, generateInviteCode(), isAuthorizedSuperAdmin(), PATCH(), POST() (+35 more)

### Community 20 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+4 more)

### Community 21 - "governance/page.tsx"
Cohesion: 0.18
Nodes (34): GovernancePage(), GovernancePageInner(), SeatSummary, UsersManagementSection(), UsersManagementSectionProps, SaasHqPage(), SaasHqPageInner(), CostsTable() (+26 more)

### Community 22 - "tier4-scenarios.spec.mjs"
Cohesion: 0.17
Nodes (32): assertChileanFormat(), assertPdfContains(), assertPdfHasBankDetails(), assertPdfHasLogo(), assertPdfOmitsBankDetails(), assertPdfOmitsLogo(), duoGenderRevealText(), makeDuoActivacionCsvBuffer() (+24 more)

### Community 23 - "allowScripts"
Cohesion: 0.33
Nodes (6): allowScripts, core-js, @google/genai, protobufjs, unrs-resolver, wnrs-resolver

### Community 24 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start, test:e2e, test:unit

### Community 25 - "public-site-shell.tsx"
Cohesion: 0.14
Nodes (15): metadata, PlataformaPage(), metadata, PrivacyPage(), SECTIONS, metadata, SECTIONS, TermsPage() (+7 more)

### Community 26 - "createAdminClient"
Cohesion: 0.09
Nodes (37): GET(), ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), classifyFileType(), DELETE(), dynamic, extractTextFromUploadedFile() (+29 more)

### Community 27 - "Button"
Cohesion: 0.07
Nodes (132): recharts, LoginPage(), MfaChallengePage(), PendingPage(), RegisterPage(), ResetPasswordContent(), ResetPasswordPage(), BillingPageContent() (+124 more)

### Community 28 - "fx-rates.ts"
Cohesion: 0.13
Nodes (21): unpdf, deterministicParseInvoiceText(), dynamic, matchKnownVendor(), POST(), runtime, dynamic, InboundInvoiceSchema (+13 more)

### Community 29 - "vertical-workspace-shell.tsx"
Cohesion: 0.09
Nodes (30): EspecialidadPage(), Props, Props, Props, Props, Props, Props, Props (+22 more)

### Community 30 - "action/route.ts"
Cohesion: 0.18
Nodes (16): ActionBodySchema, dynamic, POST(), runtime, LOCAL_DEMO_ORG_ID, computeHmacSignature(), consumeSupportActionNonce(), fromBase64Url() (+8 more)

### Community 31 - "LocalQueryBuilder"
Cohesion: 0.09
Nodes (5): createLocalDemoSupabaseClient(), evaluateSingleCondition(), getColumnValue(), LocalQueryBuilder, matchLikePattern()

### Community 32 - "support-agent.ts"
Cohesion: 0.12
Nodes (30): getChileHonorariosRetentionRate(), isSameSantiagoMonth(), canManageBillingSupport(), canManageTeamSupport(), SupportActionKind, buildSupportSystemInstruction(), buildTicketDedupeKey(), buildTicketRef() (+22 more)

### Community 33 - "Event"
Cohesion: 0.20
Nodes (15): EventTreasurySummary, BankReconcilerProps, ConsolidateDialogProps, DistributeInsumoDialogProps, EditEventDialogProps, EventCardProps, FloatingDraftAssistantProps, FloatingFinancialAdvisorProps (+7 more)

### Community 34 - "rubros-page-client.tsx"
Cohesion: 0.15
Nodes (21): EmpresaPage(), metadata, metadata, RubrosPage(), RubrosPageProps, EmpresaContent(), EmpresaPageClient(), SECURITY_PILLARS (+13 more)

### Community 35 - "motion-primitives.tsx"
Cohesion: 0.17
Nodes (10): FaqSectionProps, FaqItem, PUBLIC_FAQS, VERTICAL_SPECIALTY_SPOTLIGHTS, VerticalSpecialtySpotlight, AnimatedNumberProps, AnimatedProgressBar(), AnimatedProgressBarProps (+2 more)

### Community 36 - "local-demo-client.ts"
Cohesion: 0.19
Nodes (25): buildIndustryDemoDataset(), buildInitialDemoDatabase(), enableLocalDemoMode(), getDemoPlanModules(), getLocalDemoConfig(), getLocalDemoStats(), INDUSTRY_DEMO_COMPANIES, loadDb() (+17 more)

### Community 37 - "fixtures.mjs"
Cohesion: 0.14
Nodes (19): crc32(), CRC_TABLE, duoColegio2DiasText(), duoMatrimonioCyberText(), { jsPDF }, makeCorruptPdfBuffer(), makeCorruptPngBuffer(), makeDuoColegio2DiasPdfBuffer() (+11 more)

### Community 38 - "m3-account-ai-pdf.test.mjs"
Cohesion: 0.17
Nodes (5): __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 39 - "harness.mjs"
Cohesion: 0.09
Nodes (30): Direct Autonomous Execution Directive, ALL_RUBROS, buildChildEnv(), closeTourIfOpen(), computeRutDv(), DEFAULT_PORT, DEMO_CONSENT_KEY, DEMO_STORAGE_KEY (+22 more)

### Community 40 - "register-owner/route.ts"
Cohesion: 0.18
Nodes (10): dynamic, generateInviteCode(), POST(), RegisterOwnerSchema, runtime, slugify(), dynamic, GET() (+2 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "chat/route.ts"
Cohesion: 0.32
Nodes (11): dynamic, GET(), POST(), readDailySupportUsed(), runtime, SupportChatBodySchema, getNextSantiagoDayResetIso(), resolveSupportAccess() (+3 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.33
Nodes (3): instrumentSerif, metadata, plusJakarta

### Community 46 - "home-page-client.tsx"
Cohesion: 0.18
Nodes (11): HomePage(), metadata, ArchitecturalFlowCanvas(), NODES, PATHS, SPRING, AI_COPILOTS, HomePageClient() (+3 more)

### Community 47 - "support-access.ts"
Cohesion: 0.17
Nodes (11): BILLING_SUPPORT_ROLES, SUPPORT_BURST_LIMIT_PER_MINUTE, SUPPORT_DAILY_LIMIT_EXEMPT, SUPPORT_DAILY_LIMIT_PAID, SUPPORT_MAX_MESSAGES, SUPPORT_MAX_OUTPUT_TOKENS, SUPPORT_MAX_TOOL_ROUNDS, SupportAccessMode (+3 more)

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.17
Nodes (11): 0. RECORDATORIO PENDIENTE AL CONSTITUIR LA EMPRESA (SpA), 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (F29/RCV vs. Timbraje DTE), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas) (+3 more)

### Community 49 - "src/middleware.ts"
Cohesion: 0.10
Nodes (31): dynamic, runtime, dynamic, runtime, SwitchCompanySchema, FIGURA_HQ_ORG_SLUG, SUPER_ADMIN_EMAIL, EMAIL_MFA_COOKIE_NAME (+23 more)

### Community 50 - "adversarial-playwright-audit.mjs"
Cohesion: 0.36
Nodes (7): playwright-core, assert(), assertZeroHorizontalOverflow(), findBrowserExecutable(), PUBLIC_ROUTES, runAudit(), waitForServer()

### Community 51 - "m6-santiago-date.test.mjs"
Cohesion: 0.20
Nodes (8): __dirname, __filename, repoRoot, resolve(), tryResolveFile(), ./src/lib/plan-guards.ts, ./src/lib/santiago-date.ts, ./src/lib/utils.ts

### Community 52 - "saas-storage.ts"
Cohesion: 0.11
Nodes (31): ALLOWED_ROLES, dynamic, POST(), runtime, VerifyBillingSchema, dynamic, GET(), runtime (+23 more)

### Community 53 - "2. Análisis Profundo por Vertical y Especificación de Fórmulas"
Cohesion: 0.13
Nodes (14): 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm, 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`), 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`), 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`), 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`), 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`), 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`), 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`) (+6 more)

### Community 54 - "industry-demo-datasets.ts"
Cohesion: 0.07
Nodes (38): COST_CATEGORIES, DEMO_MAX_COSTS, DEMO_MAX_EVENTS, DEMO_MAX_ITEMS, DEMO_ORG_SLUG, DEMO_RETENTION_HOURS, DEMO_USER_EMAIL, EVENT_STATUS_COLORS (+30 more)

### Community 55 - "use-user.ts"
Cohesion: 0.19
Nodes (21): AUTH_ISOLATED_PREFIXES, BUS_EVENTS, canUseFastLocalDemoSync(), emit(), ensureAuthSubscription(), ensureOrgRealtimeSubscription(), getServerSnapshot(), getSnapshot() (+13 more)

### Community 56 - "saas-hq-storage.ts"
Cohesion: 0.16
Nodes (36): CreateExpenseSchema, DELETE(), dynamic, PATCH(), PatchActionSchema, POST(), requireSuperAdmin(), runtime (+28 more)

### Community 57 - "use-fx-rates.ts"
Cohesion: 0.27
Nodes (10): fetchFxEndpoint(), isValidRatesPayload(), listeners, notifyListeners(), readStoredFx(), UseFxRatesOptions, UseFxRatesResult, writeStoredFx() (+2 more)

### Community 58 - "saas-finance-engine.ts"
Cohesion: 0.17
Nodes (20): OverviewPayload, CHILE_IVA_RATE, buildF29IcsCalendar(), DEFAULT_SAAS_VENDORS, GEMINI_MODEL_RATES_USD_PER_1M, getF29DueDateParts(), SaasAiUsageEntry, SaasAutomationLog (+12 more)

### Community 59 - "autonomous-mailer.ts"
Cohesion: 0.14
Nodes (33): buildDeterministicIdempotencyKey(), dispatchViaResendApi(), downloadAttachmentFromStorage(), EmailAttachmentInput, enqueueEmailRetry(), escapeHtml(), htmlToPlainText(), isRecipientSuppressed() (+25 more)

### Community 60 - "file-validation.ts"
Cohesion: 0.43
Nodes (6): hasOle2MagicBytes(), hasSpreadsheetXmlOrHtmlSignature(), hasZipMagicBytes(), SpreadsheetKind, SpreadsheetValidationResult, validateSpreadsheetMagicBytes()

### Community 61 - "tailwind.config.ts"
Cohesion: 0.50
Nodes (3): tailwindcss, tailwindcss-animate, config

### Community 63 - "next"
Cohesion: 0.11
Nodes (7): next, GET(), dynamic, dynamic, dynamic, createClient(), Database

### Community 66 - "lucide-react"
Cohesion: 0.16
Nodes (37): CostsPage(), CostFormDialog(), CostFormDialogProps, CostsTableProps, buildDuoPresetOverride(), buildProposalRow(), currIsBoleta(), ProposalItem (+29 more)

### Community 71 - "sii-dte-provider.ts"
Cohesion: 0.12
Nodes (35): ALLOWED_ROLES, authorizeTenantDteAccess(), dynamic, GET(), POST(), runtime, UuidSchema, checkLowCafFolios() (+27 more)

### Community 72 - "admin.ts"
Cohesion: 0.09
Nodes (38): @supabase/ssr, zod, CreateUserSchema, DELETE(), dynamic, GET(), getAuthFlags(), GRANULAR_ONLY_ROLES (+30 more)

### Community 73 - "Button"
Cohesion: 0.17
Nodes (28): NewEventPage(), EventsPage(), TrashPage(), FeatureLockCard(), inferRequiredDemoTier(), TIER_VISUAL_META, EventForm(), onSubmit() (+20 more)

### Community 74 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.12
Nodes (25): jspdf, load(), BASE_QTY_BY_INDUSTRY, BaseQuantityConfig, GENERIC_VIATICO_ZONES, ParsedPaymentTerms, PAYMENT_TERM_PRESETS, PaymentTermPreset (+17 more)

### Community 75 - "isSafeDteWebhookUrl"
Cohesion: 0.15
Nodes (8): DteProvider, getEmisorConfig(), HaulmerDteProvider, isRetryableStatus(), isSafeDteWebhookUrl(), NoneDteProvider, SimpleApiDteProvider, WebhookDteProvider

### Community 77 - "account-admin-client.tsx"
Cohesion: 0.11
Nodes (31): AccountPage(), AccountAdminClient(), fileTypeIcon(), PRICING_MODE_LABELS, addDemoQuoteExamplesLocal(), capQuoteExamplesList(), deleteDemoQuoteExampleLocal(), DEMO_QUOTE_STYLE_COOKIE (+23 more)

### Community 78 - "email-dns-validator.ts"
Cohesion: 0.18
Nodes (16): authorizeSuperAdmin(), dynamic, GET(), POST(), runtime, buildRecommendedDnsRecords(), DnsCheckStatus, EmailDnsAuditReport (+8 more)

### Community 79 - "SupportWidget.tsx"
Cohesion: 0.14
Nodes (18): ChatMessageItem, createSessionUuid(), KhipuCheckState, PendingActionView, QUICK_INTENT_CHIPS, renderFormattedText(), SupportQuotaState, SupportWidget() (+10 more)

### Community 80 - "audit.ts"
Cohesion: 0.13
Nodes (18): appendLocalDemoAuditLog(), AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, AuditAction, AuditActorContext, AuditEntityRef, AuditEntityType, AuditLogQueryFilters (+10 more)

### Community 81 - "ai-optimizer.ts"
Cohesion: 0.12
Nodes (27): @google/genai, buildDeterministicAdvisorFallback(), POST(), runtime, ALLOWED_EXTENSIONS, ALLOWED_TYPES, POST(), runtime (+19 more)

### Community 82 - "[token]/page.tsx"
Cohesion: 0.23
Nodes (11): @tanstack/react-table, CostColumnOptions, getColumns(), RESOURCE_BADGE_STYLES, ResourceIcon(), AiSuggestionsGridProps, EventItemsTableProps, RESOURCE_TYPE_LABELS (+3 more)

### Community 84 - "draft-assistant/route.ts"
Cohesion: 0.29
Nodes (15): buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), hasUsableStyleProfile(), POST(), resolveStyleProfileForRequest(), runtime (+7 more)

### Community 87 - "suggest-costs/route.ts"
Cohesion: 0.28
Nodes (14): buildDeterministicOptimizeFallback(), buildDeterministicSuggestFallback(), extractLinesFromTextFallback(), POST(), resolveStyleProfileForRequest(), runtime, buildAiCacheKey(), filterRelevantCatalog() (+6 more)

### Community 89 - "assertions.mjs"
Cohesion: 0.25
Nodes (7): downloadToBuffer(), extractDrawnImagesFromPdf(), inspectDownloadedPdf(), inspectDownloadedXlsx(), pdfParse, require, XLSX

### Community 90 - "chilean-number.ts"
Cohesion: 0.31
Nodes (14): ChileanNumberInputProps, formatForDisplay(), toNumericOrNull(), InputProps, ChileanInputOptions, ChileanInputResolution, clampAndRoundChilean(), formatChileanNumber() (+6 more)

### Community 91 - "checkout/route.ts"
Cohesion: 0.16
Nodes (26): CheckoutSchema, dynamic, POST(), runtime, dynamic, GET(), PUT(), READ_ROLES (+18 more)

### Community 92 - "Profile"
Cohesion: 0.50
Nodes (4): UserRow, UserSnapshot, AuthenticatedContext, Profile

### Community 94 - "Button"
Cohesion: 0.13
Nodes (22): lucide-react, react, react-dom, AppError(), NotFoundPage(), DemoAiChatbotUpsellProps, FileUpload(), FileUploadProps (+14 more)

## Knowledge Gaps
- **11 isolated node(s):** `next/core-web-vitals`, `@types/canvas-confetti`, `@types/node`, `@types/react`, `@types/react-dom` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 642 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `(dashboard)/layout.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `database.ts`, `useWorkspaceConfig`, `demo/page.tsx`, `Organization`, `governance/page.tsx`, `public-site-shell.tsx`, `createAdminClient`, `Button`, `fx-rates.ts`, `vertical-workspace-shell.tsx`, `action/route.ts`, `rubros-page-client.tsx`, `register-owner/route.ts`, `chat/route.ts`, `app/layout.tsx`, `home-page-client.tsx`, `src/middleware.ts`, `saas-storage.ts`, `saas-hq-storage.ts`, `health/route.ts`, `lucide-react`, `sii-dte-provider.ts`, `admin.ts`, `Button`, `account-admin-client.tsx`, `email-dns-validator.ts`, `SupportWidget.tsx`, `ai-optimizer.ts`, `draft-assistant/route.ts`, `suggest-costs/route.ts`, `checkout/route.ts`, `Button`?**
  _High betweenness centrality (0.145) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `@types/canvas-confetti`, `@types/node` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `(dashboard)/layout.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06101190476190476 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `(dashboard)/layout.tsx`, `package.json`, `vertical-modules.ts`, `database.ts`, `useWorkspaceConfig`, `demo/page.tsx`, `governance/page.tsx`, `public-site-shell.tsx`, `Button`, `vertical-workspace-shell.tsx`, `rubros-page-client.tsx`, `motion-primitives.tsx`, `home-page-client.tsx`, `use-user.ts`, `use-fx-rates.ts`, `lucide-react`, `Button`, `client-quote-pdf-dialog.tsx`, `account-admin-client.tsx`, `SupportWidget.tsx`, `chilean-number.ts`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `(dashboard)/layout.tsx`, `package.json`, `vertical-modules.ts`, `database.ts`, `useWorkspaceConfig`, `demo/page.tsx`, `governance/page.tsx`, `public-site-shell.tsx`, `Button`, `vertical-workspace-shell.tsx`, `rubros-page-client.tsx`, `motion-primitives.tsx`, `home-page-client.tsx`, `lucide-react`, `Button`, `client-quote-pdf-dialog.tsx`, `account-admin-client.tsx`, `SupportWidget.tsx`, `[token]/page.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.08262108262108261 - nodes in this community are weakly interconnected._
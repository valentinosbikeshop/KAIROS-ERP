# Graph Report - resilient-volta  (2026-12-06)

## Corpus Check
- 273 files · ~376,220 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 2010 nodes · 8502 edges · 95 communities (78 shown, 17 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f26780f5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- (dashboard)/layout.tsx
- package.json
- m5-tier5-hardening.test.mjs
- vertical-modules.ts
- plans-matrix.tsx
- useWorkspaceConfig
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- database.ts
- spreadsheet-io.ts
- .eslintrc.json
- m2-pricing-entitlements.test.mjs
- santiago-date.ts
- vercel.json
- pdf-logo.ts
- createAdminClient
- devDependencies
- governance/page.tsx
- tier4-scenarios.spec.mjs
- allowScripts
- scripts
- public-site-shell.tsx
- quote-examples/route.ts
- Button
- fx-rates.ts
- vertical-workspace-shell.tsx
- demo-seed.ts
- LocalQueryBuilder
- support-agent.ts
- Event
- rubros-page-client.tsx
- planes-page-client.tsx
- local-demo-client.ts
- fixtures.mjs
- m3-account-ai-pdf.test.mjs
- harness.mjs
- ai-optimizer.ts
- Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile
- finance-core.ts
- eslint.config.mjs
- app/layout.tsx
- home-page-client.tsx
- CateringWorkspaceState
- Checklist de Lanzamiento Comercial en Chile — FIGURA ERP
- src/middleware.ts
- adversarial-playwright-audit.mjs
- ConstruccionWorkspaceState
- saas-storage.ts
- 2. Análisis Profundo por Vertical y Especificación de Fórmulas
- industry-demo-datasets.ts
- use-user.ts
- saas-hq-storage.ts
- ConsultoriaWorkspaceState
- saas-finance-engine.ts
- autonomous-mailer.ts
- EventosWorkspaceState
- use-vertical-workspace.ts
- FeriasWorkspaceState
- next
- HvacWorkspaceState
- MaestranzaWorkspaceState
- lucide-react
- MarketingWorkspaceState
- ocr-invoice/route.ts
- faq-section.tsx
- TurismoWorkspaceState
- sii-dte-provider.ts
- admin.ts
- Button
- client-quote-pdf-dialog.tsx
- isSafeDteWebhookUrl
- rbac.ts
- account-admin-client.tsx
- email-dns-validator.ts
- SupportWidget.tsx
- audit.ts
- financial-advisor/route.ts
- [token]/page.tsx
- m8-autonomous-ops-security.test.mjs
- draft-assistant/route.ts
- resend-webhook.ts
- header.tsx
- suggest-costs/route.ts
- FiguraGuideBot.tsx
- assertions.mjs
- chilean-number.ts
- tax-profile.ts
- sidebar.tsx
- demo-plan-upsell.ts

## God Nodes (most connected - your core abstractions)
1. `Button` - 152 edges
2. `cn()` - 131 edges
3. `next` - 105 edges
4. `createAdminClient()` - 100 edges
5. `react` - 98 edges
6. `Badge()` - 97 edges
7. `useWorkspaceConfig()` - 93 edges
8. `formatCLP()` - 91 edges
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
- `AnimatedProgressBar()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/motion-primitives.tsx → src/lib/utils.ts

## Import Cycles
- 3-file cycle: `src/lib/cost-metadata.ts -> src/lib/utils.ts -> src/lib/finance-core.ts -> src/lib/cost-metadata.ts`

## Communities (95 total, 17 thin omitted)

### Community 0 - "(dashboard)/layout.tsx"
Cohesion: 0.17
Nodes (18): DashboardLayout(), FiguraGuideBot, SupportWidget, FIGURA_TOUR_STORAGE_KEY, FiguraTourContext, FiguraTourContextValue, FiguraTourProvider(), NextSectionLink (+10 more)

### Community 1 - "package.json"
Cohesion: 0.11
Nodes (18): name, private, version, autoprefixer, canvas-confetti, clsx, eslint, postcss (+10 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.08
Nodes (17): typescript, dynamic, runtime, collectNodes(), __dirname, extractText(), __filename, repoRoot (+9 more)

### Community 3 - "vertical-modules.ts"
Cohesion: 0.09
Nodes (21): CateringIngredientRow, ConstruccionEdpPartida, ConsultoriaRoleRow, ConsultoriaSuplidoRow, EventosMinuteroCue, HvacCommissioningCheck, HvacSlaFrequency, HvacZoneRow (+13 more)

### Community 4 - "plans-matrix.tsx"
Cohesion: 0.17
Nodes (26): ALL_MODULES_ORDER, buildPersuasivePitch(), MODULE_DESCRIPTIONS, PlanDetailModal(), PlanDetailModalProps, getMissingHighlights(), getPlanRoiNudge(), INDUSTRY_ROI_BENCHMARKS (+18 more)

### Community 5 - "useWorkspaceConfig"
Cohesion: 0.17
Nodes (43): react-dom, EventDetailPage(), ReportPage(), AiSuggestionsGrid(), emptySuggestion, GridAction, ConsolidateDialog(), DemoAiChatbotUpsell() (+35 more)

### Community 6 - "01 · Estrategia de Marca & Posicionamiento — FIGURA"
Cohesion: 0.04
Nodes (41): 01 · Estrategia de Marca & Posicionamiento — FIGURA, 1. Génesis del Nombre (Identidad del Fundador), 2. Declaración de Posicionamiento, 3. Territorio de Marca & Arquetipo, 4. Los 9 Verticales Oficiales de FIGURA, 5. Tono de Voz & Reglas Editoriales (Cero "AI Slop"), Lista Negra de Clichés ("AI Slop" Prohibido), Principios de Redacción (+33 more)

### Community 7 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, forceConsistentCasingInFileNames, incremental, isolatedModules, jsx, lib (+11 more)

### Community 8 - "dependencies"
Cohesion: 0.10
Nodes (20): dependencies, canvas-confetti, class-variance-authority, clsx, fflate, framer-motion, @google/genai, jspdf (+12 more)

### Community 9 - "database.ts"
Cohesion: 0.12
Nodes (24): BillingDocumentRow, BillingPage(), DemoEntryContent(), DemoEntryRedirectPage(), SAFE_DEMO_DESTINATIONS, VALID_DEMO_PLANS, RubrosPageClientProps, DEFAULT_UF_RATE_CLP (+16 more)

### Community 10 - "spreadsheet-io.ts"
Cohesion: 0.22
Nodes (18): fflate, buildWorkbookXlsxBytes(), buildWorksheetXml(), columnLettersToIndex(), decodeXmlEntities(), downloadWorkbookXlsx(), escapeXml(), extractXlsxSheets() (+10 more)

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.07
Nodes (24): __dirname, __filename, repoRoot, resolve(), tryResolveFile(), browserEnv, __dirname, __filename (+16 more)

### Community 13 - "santiago-date.ts"
Cohesion: 0.15
Nodes (25): dynamic, GET(), runtime, readLocalDemoAuditLogs(), cleanupStaleDemoData(), computeChronologicalF29Ledger(), getPreviousPeriodYm(), getSantiagoPeriodYm() (+17 more)

### Community 18 - "pdf-logo.ts"
Cohesion: 0.23
Nodes (18): blobToDataUrl(), computeContainedLogoBox(), decodeBase64Bytes(), detectDataUrlFormat(), DrawnPdfLogoResult, isBlockedPrivateHostname(), isPrivateOrReservedIpv4(), isSafeLogoDisplayUrl() (+10 more)

### Community 19 - "createAdminClient"
Cohesion: 0.08
Nodes (61): BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, generateInviteCode(), GET(), isAuthorizedSuperAdmin(), PATCH() (+53 more)

### Community 20 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+4 more)

### Community 21 - "governance/page.tsx"
Cohesion: 0.17
Nodes (37): GovernancePage(), SeatSummary, UsersManagementSection(), SaasHqPage(), CostFormDialogProps, CostsTable(), CostsTableProps, currIsBoleta() (+29 more)

### Community 22 - "tier4-scenarios.spec.mjs"
Cohesion: 0.18
Nodes (31): assertChileanFormat(), assertPdfContains(), assertPdfHasBankDetails(), assertPdfHasLogo(), assertPdfOmitsBankDetails(), assertPdfOmitsLogo(), duoGenderRevealText(), makeDuoActivacionCsvBuffer() (+23 more)

### Community 23 - "allowScripts"
Cohesion: 0.33
Nodes (6): allowScripts, core-js, @google/genai, protobufjs, unrs-resolver, wnrs-resolver

### Community 24 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start, test:e2e, test:unit

### Community 25 - "public-site-shell.tsx"
Cohesion: 0.15
Nodes (16): metadata, PrivacyPage(), SECTIONS, metadata, SECTIONS, TermsPage(), CookieConsentBanner(), FOOTER_COLUMNS (+8 more)

### Community 26 - "quote-examples/route.ts"
Cohesion: 0.17
Nodes (21): ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), classifyFileType(), DELETE(), dynamic, extractTextFromUploadedFile(), GET() (+13 more)

### Community 27 - "Button"
Cohesion: 0.13
Nodes (78): class-variance-authority, react, LoginPage(), MfaChallengePage(), PendingPage(), RegisterPage(), ResetPasswordContent(), ResetPasswordPage() (+70 more)

### Community 28 - "fx-rates.ts"
Cohesion: 0.10
Nodes (27): dynamic, GET(), runtime, dynamic, InboundInvoiceSchema, POST(), runtime, verifyInboundSecret() (+19 more)

### Community 29 - "vertical-workspace-shell.tsx"
Cohesion: 0.25
Nodes (14): EspecialidadPage(), ActiveIndustryWorkspace(), CateringEscandalloModule, ConstruccionEdpModule, ConsultoriaHorasUfModule, EventosBanqueteriaModule, FeriasStandModule, IngenieriaHvacModule (+6 more)

### Community 30 - "demo-seed.ts"
Cohesion: 0.18
Nodes (17): COST_CATEGORIES, DEMO_MAX_COSTS, DEMO_MAX_EVENTS, DEMO_MAX_ITEMS, DEMO_ORG_SLUG, DEMO_RETENTION_HOURS, DEMO_USER_EMAIL, PLATFORM_FULL_NAME (+9 more)

### Community 31 - "LocalQueryBuilder"
Cohesion: 0.09
Nodes (5): createLocalDemoSupabaseClient(), evaluateSingleCondition(), getColumnValue(), LocalQueryBuilder, matchLikePattern()

### Community 32 - "support-agent.ts"
Cohesion: 0.05
Nodes (73): ActionBodySchema, dynamic, POST(), runtime, dynamic, GET(), POST(), readDailySupportUsed() (+65 more)

### Community 33 - "Event"
Cohesion: 0.20
Nodes (15): EventTreasurySummary, BankReconcilerProps, ConsolidateDialogProps, DistributeInsumoDialogProps, EditEventDialogProps, EventCardProps, FloatingDraftAssistantProps, FloatingFinancialAdvisorProps (+7 more)

### Community 34 - "rubros-page-client.tsx"
Cohesion: 0.13
Nodes (21): EmpresaPage(), metadata, metadata, PlataformaPage(), metadata, RubrosPage(), RubrosPageProps, EmpresaContent() (+13 more)

### Community 35 - "planes-page-client.tsx"
Cohesion: 0.15
Nodes (16): dynamic, metadata, PlanesPage(), PlanesPageProps, FaqSection(), FaqSectionProps, PlanesContent(), PlanesPageClient() (+8 more)

### Community 36 - "local-demo-client.ts"
Cohesion: 0.19
Nodes (25): buildInitialDemoDatabase(), enableLocalDemoMode(), getDemoPlanModules(), getLocalDemoConfig(), getLocalDemoSessionSnapshot(), getLocalDemoStats(), INDUSTRY_DEMO_COMPANIES, loadDb() (+17 more)

### Community 37 - "fixtures.mjs"
Cohesion: 0.14
Nodes (19): crc32(), CRC_TABLE, duoColegio2DiasText(), duoMatrimonioCyberText(), { jsPDF }, makeCorruptPdfBuffer(), makeCorruptPngBuffer(), makeDuoColegio2DiasPdfBuffer() (+11 more)

### Community 38 - "m3-account-ai-pdf.test.mjs"
Cohesion: 0.15
Nodes (6): jspdf, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 39 - "harness.mjs"
Cohesion: 0.09
Nodes (31): Direct Autonomous Execution Directive, ALL_RUBROS, buildChildEnv(), closeTourIfOpen(), computeRutDv(), DEFAULT_PORT, DEMO_CONSENT_KEY, DEMO_STORAGE_KEY (+23 more)

### Community 40 - "ai-optimizer.ts"
Cohesion: 0.07
Nodes (41): POST(), dynamic, generateInviteCode(), POST(), RegisterOwnerSchema, runtime, slugify(), ALLOWED_EXTENSIONS (+33 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "finance-core.ts"
Cohesion: 0.08
Nodes (52): recharts, AnalyticsPage(), CostDistribution, RevenueChart, DashboardData, DashboardPage(), RevenueChart, ShowcaseEvent (+44 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.33
Nodes (3): instrumentSerif, metadata, plusJakarta

### Community 46 - "home-page-client.tsx"
Cohesion: 0.18
Nodes (11): HomePage(), metadata, ArchitecturalFlowCanvas(), NODES, PATHS, SPRING, AI_COPILOTS, HomePageClient() (+3 more)

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.17
Nodes (11): 0. RECORDATORIO PENDIENTE AL CONSTITUIR LA EMPRESA (SpA), 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (F29/RCV vs. Timbraje DTE), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas) (+3 more)

### Community 49 - "src/middleware.ts"
Cohesion: 0.16
Nodes (19): DELETE(), dynamic, runtime, EMAIL_MFA_COOKIE_NAME, EMAIL_MFA_TTL_SECONDS, fromBase64Url(), getSigningSecret(), importHmacKey() (+11 more)

### Community 50 - "adversarial-playwright-audit.mjs"
Cohesion: 0.27
Nodes (7): playwright-core, assert(), assertZeroHorizontalOverflow(), findBrowserExecutable(), PUBLIC_ROUTES, runAudit(), waitForServer()

### Community 52 - "saas-storage.ts"
Cohesion: 0.07
Nodes (38): dynamic, isAuthorizedSuperAdmin(), PatchBodySchema, runtime, UpdateAddonSchema, UpdateOrgSubscriptionSchema, UpdatePlanSchema, ALLOWED_ROLES (+30 more)

### Community 53 - "2. Análisis Profundo por Vertical y Especificación de Fórmulas"
Cohesion: 0.13
Nodes (14): 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm, 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`), 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`), 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`), 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`), 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`), 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`), 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`) (+6 more)

### Community 54 - "industry-demo-datasets.ts"
Cohesion: 0.11
Nodes (22): COMPANY_COST_TEMPLATES, CostResourceType, CostTaxBreakdown, CostTemplatePreset, INSUMO_KEYWORDS, LOGISTICS_KEYWORDS, ParsedCostMeta, RESOURCE_TYPE_LABELS (+14 more)

### Community 55 - "use-user.ts"
Cohesion: 0.20
Nodes (20): AUTH_ISOLATED_PREFIXES, BUS_EVENTS, canUseFastLocalDemoSync(), emit(), ensureAuthSubscription(), ensureOrgRealtimeSubscription(), getServerSnapshot(), getSnapshot() (+12 more)

### Community 56 - "saas-hq-storage.ts"
Cohesion: 0.21
Nodes (26): CreateExpenseSchema, DELETE(), dynamic, PATCH(), PatchActionSchema, POST(), requireSuperAdmin(), runtime (+18 more)

### Community 58 - "saas-finance-engine.ts"
Cohesion: 0.17
Nodes (20): OverviewPayload, CHILE_IVA_RATE, buildF29IcsCalendar(), DEFAULT_SAAS_VENDORS, GEMINI_MODEL_RATES_USD_PER_1M, getF29DueDateParts(), SaasAiUsageEntry, SaasAutomationLog (+12 more)

### Community 59 - "autonomous-mailer.ts"
Cohesion: 0.23
Nodes (24): buildDeterministicIdempotencyKey(), dispatchViaResendApi(), downloadAttachmentFromStorage(), EmailAttachmentInput, enqueueEmailRetry(), escapeHtml(), htmlToPlainText(), isRecipientSuppressed() (+16 more)

### Community 61 - "use-vertical-workspace.ts"
Cohesion: 0.31
Nodes (10): useVerticalWorkspace(), UseVerticalWorkspaceOptions, WorkspaceSyncStatus, extractOrgVerticalState(), getDefaultVerticalWorkspaceState(), getDemoVerticalStorageKey(), getOrgVerticalStorageKey(), mergeWithDefaultVerticalState() (+2 more)

### Community 63 - "next"
Cohesion: 0.07
Nodes (16): next, @supabase/ssr, GET(), dynamic, maskEmail(), POST(), runtime, ALLOWED_ROLES (+8 more)

### Community 66 - "lucide-react"
Cohesion: 0.19
Nodes (32): lucide-react, CostsPage(), CostFormDialog(), buildDuoPresetOverride(), buildProposalRow(), DistributeInsumoDialog(), EditEventDialog(), ExpenseDocMode (+24 more)

### Community 68 - "ocr-invoice/route.ts"
Cohesion: 0.31
Nodes (8): unpdf, deterministicParseInvoiceText(), dynamic, matchKnownVendor(), POST(), runtime, extractPdfTextSafe(), SaasTaxTreatment

### Community 69 - "faq-section.tsx"
Cohesion: 0.40
Nodes (4): FaqItem, PUBLIC_FAQS, VERTICAL_SPECIALTY_SPOTLIGHTS, VerticalSpecialtySpotlight

### Community 71 - "sii-dte-provider.ts"
Cohesion: 0.11
Nodes (36): ALLOWED_ROLES, authorizeTenantDteAccess(), dynamic, GET(), POST(), runtime, UuidSchema, checkLowCafFolios() (+28 more)

### Community 72 - "admin.ts"
Cohesion: 0.09
Nodes (33): zod, dynamic, POST(), runtime, SwitchCompanySchema, CreateUserSchema, DELETE(), dynamic (+25 more)

### Community 73 - "Button"
Cohesion: 0.12
Nodes (29): NewEventPage(), EventsPage(), AppError(), NotFoundPage(), FeatureLockCard(), inferRequiredDemoTier(), TIER_VISUAL_META, TierWorkspaceBanner() (+21 more)

### Community 74 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.09
Nodes (32): BASE_QTY_BY_INDUSTRY, BaseQuantityConfig, GENERIC_VIATICO_ZONES, ParsedPaymentTerms, PAYMENT_TERM_PRESETS, PaymentTermPreset, PROJECT_TYPES_BY_INDUSTRY, serializePaymentTerms() (+24 more)

### Community 75 - "isSafeDteWebhookUrl"
Cohesion: 0.18
Nodes (7): DteProvider, getEmisorConfig(), HaulmerDteProvider, isRetryableStatus(), isSafeDteWebhookUrl(), SimpleApiDteProvider, WebhookDteProvider

### Community 76 - "rbac.ts"
Cohesion: 0.11
Nodes (20): UsersManagementSectionProps, PendingUsersTableProps, FinanceItemLike, ItemFinancials, ALL_PROFILE_ROLES, evaluateMarginPolicy(), getAssignableRoles(), GRANULAR_SCALE_ROLES (+12 more)

### Community 77 - "account-admin-client.tsx"
Cohesion: 0.21
Nodes (17): AccountPage(), AccountAdminClient(), fileTypeIcon(), PRICING_MODE_LABELS, addDemoQuoteExamplesLocal(), deleteDemoQuoteExampleLocal(), DEMO_QUOTE_STYLE_COOKIE, getDemoQuoteExamplesLocal() (+9 more)

### Community 78 - "email-dns-validator.ts"
Cohesion: 0.18
Nodes (16): authorizeSuperAdmin(), dynamic, GET(), POST(), runtime, buildRecommendedDnsRecords(), DnsCheckStatus, EmailDnsAuditReport (+8 more)

### Community 79 - "SupportWidget.tsx"
Cohesion: 0.15
Nodes (17): ChatMessageItem, createSessionUuid(), KhipuCheckState, PendingActionView, QUICK_INTENT_CHIPS, renderFormattedText(), SupportQuotaState, SupportWidget() (+9 more)

### Community 80 - "audit.ts"
Cohesion: 0.13
Nodes (17): appendLocalDemoAuditLog(), AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, AuditAction, AuditActorContext, AuditEntityRef, AuditEntityType, AuditLogQueryFilters (+9 more)

### Community 81 - "financial-advisor/route.ts"
Cohesion: 0.20
Nodes (14): @google/genai, buildDeterministicAdvisorFallback(), POST(), runtime, compactChatHistory(), executeGeminiToolTurn(), executeGeminiWithCascade(), getHttpStatusFromError() (+6 more)

### Community 82 - "[token]/page.tsx"
Cohesion: 0.18
Nodes (15): PublicBankInfo, PublicQuoteData, PublicQuoteItem, CostColumnOptions, getColumns(), RESOURCE_BADGE_STYLES, ResourceIcon(), AiSuggestionsGridProps (+7 more)

### Community 83 - "m8-autonomous-ops-security.test.mjs"
Cohesion: 0.14
Nodes (6): nextConfig, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 84 - "draft-assistant/route.ts"
Cohesion: 0.31
Nodes (14): buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), hasUsableStyleProfile(), POST(), resolveStyleProfileForRequest(), runtime (+6 more)

### Community 85 - "resend-webhook.ts"
Cohesion: 0.20
Nodes (13): dynamic, POST(), runtime, decodeSvixSecret(), extractResendRecipients(), ParsedResendSuppressionAction, parseResendWebhookAction(), RESEND_WEBHOOK_MAX_BYTES (+5 more)

### Community 86 - "header.tsx"
Cohesion: 0.25
Nodes (11): Header(), HeaderProps, DropdownMenu(), DropdownMenuContent(), DropdownMenuContext, DropdownMenuContextType, DropdownMenuItem(), DropdownMenuLabel() (+3 more)

### Community 87 - "suggest-costs/route.ts"
Cohesion: 0.32
Nodes (12): buildDeterministicOptimizeFallback(), buildDeterministicSuggestFallback(), extractLinesFromTextFallback(), POST(), resolveStyleProfileForRequest(), runtime, buildAiCacheKey(), filterRelevantCatalog() (+4 more)

### Community 88 - "FiguraGuideBot.tsx"
Cohesion: 0.32
Nodes (10): framer-motion, computePopoverPosition(), FiguraGuideBot(), FiguraMascot(), MascotMood, useFiguraTour(), getRootZoom(), SpotlightOverlay() (+2 more)

### Community 89 - "assertions.mjs"
Cohesion: 0.25
Nodes (7): downloadToBuffer(), extractDrawnImagesFromPdf(), inspectDownloadedPdf(), inspectDownloadedXlsx(), pdfParse, require, XLSX

### Community 90 - "chilean-number.ts"
Cohesion: 0.36
Nodes (10): ChileanInputOptions, ChileanInputResolution, clampAndRoundChilean(), formatChileanNumber(), FormatChileanNumberOptions, parseChileanInputDraft(), parseChileanNumber(), processChileanInputChange() (+2 more)

### Community 91 - "tax-profile.ts"
Cohesion: 0.40
Nodes (10): BillingDocType, hasRutDigits(), isValidDte33Profile(), normalizeTaxProfile(), resolveEffectiveTaxProfile(), sanitizeTaxEmail(), sanitizeTaxText(), TaxProfileInput (+2 more)

### Community 92 - "sidebar.tsx"
Cohesion: 0.31
Nodes (8): UserRow, adminLinks, navLinks, SidebarProps, UserSnapshot, IndustryTerminology, Profile, ResolvedEntitlements

### Community 93 - "demo-plan-upsell.ts"
Cohesion: 0.33
Nodes (8): FeatureLockCardProps, DemoPlanGapFeature, getSectionPlanGapSummary(), NEXT_TIER_MAP, normalizeTier(), resolveSectionKey(), SectionPlanGapSummary, DemoPlanTier

## Knowledge Gaps
- **11 isolated node(s):** `next/core-web-vitals`, `@types/canvas-confetti`, `@types/node`, `@types/react`, `@types/react-dom` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 638 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `(dashboard)/layout.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `plans-matrix.tsx`, `useWorkspaceConfig`, `database.ts`, `santiago-date.ts`, `createAdminClient`, `governance/page.tsx`, `public-site-shell.tsx`, `quote-examples/route.ts`, `Button`, `fx-rates.ts`, `vertical-workspace-shell.tsx`, `support-agent.ts`, `rubros-page-client.tsx`, `planes-page-client.tsx`, `ai-optimizer.ts`, `finance-core.ts`, `app/layout.tsx`, `home-page-client.tsx`, `src/middleware.ts`, `saas-storage.ts`, `saas-hq-storage.ts`, `lucide-react`, `ocr-invoice/route.ts`, `sii-dte-provider.ts`, `admin.ts`, `Button`, `account-admin-client.tsx`, `email-dns-validator.ts`, `SupportWidget.tsx`, `financial-advisor/route.ts`, `[token]/page.tsx`, `draft-assistant/route.ts`, `resend-webhook.ts`, `header.tsx`, `suggest-costs/route.ts`, `FiguraGuideBot.tsx`, `sidebar.tsx`?**
  _High betweenness centrality (0.143) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `@types/canvas-confetti`, `@types/node` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._
- **Why does `LocalQueryBuilder` connect `LocalQueryBuilder` to `local-demo-client.ts`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.08262108262108261 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `lucide-react` to `(dashboard)/layout.tsx`, `package.json`, `vertical-modules.ts`, `plans-matrix.tsx`, `useWorkspaceConfig`, `database.ts`, `governance/page.tsx`, `public-site-shell.tsx`, `Button`, `vertical-workspace-shell.tsx`, `rubros-page-client.tsx`, `planes-page-client.tsx`, `finance-core.ts`, `home-page-client.tsx`, `Button`, `client-quote-pdf-dialog.tsx`, `account-admin-client.tsx`, `SupportWidget.tsx`, `[token]/page.tsx`, `header.tsx`, `FiguraGuideBot.tsx`, `sidebar.tsx`, `loading.tsx`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `vertical-modules.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._
# Graph Report - resilient-volta  (2026-12-12)

## Corpus Check
- 294 files · ~412,090 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 2200 nodes · 9174 edges · 94 communities (80 shown, 14 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 23 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d2ecb65e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- FiguraGuideBot.tsx
- package.json
- m5-tier5-hardening.test.mjs
- vertical-modules.ts
- getAuthenticatedContext
- useWorkspaceConfig
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- Badge
- spreadsheet-io.ts
- .eslintrc.json
- m2-pricing-entitlements.test.mjs
- companies/route.ts
- vercel.json
- pdf-logo.ts
- invitations.ts
- devDependencies
- sidebar.tsx
- tier4-scenarios.spec.mjs
- allowScripts
- scripts
- client-quote-pdf-dialog.tsx
- createAdminClient
- card.tsx
- inbound-invoice/route.ts
- formatCLP
- suggest-costs/route.ts
- local-demo-client.ts
- support-agent.ts
- finance-core.ts
- cn
- ai-suggestions-grid.tsx
- legal-document-view.tsx
- fixtures.mjs
- m3-account-ai-pdf.test.mjs
- harness.mjs
- Organization
- Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile
- santiago-date.ts
- eslint.config.mjs
- app/layout.tsx
- vertical-workspace-shell.tsx
- demo-plan-upsell.ts
- Checklist de Lanzamiento Comercial en Chile — FIGURA ERP
- m14-launch-gold-master.test.mjs
- opengraph-image.tsx
- m6-santiago-date.test.mjs
- database.ts
- 2. Análisis Profundo por Vertical y Especificación de Fórmulas
- constants.ts
- use-user.ts
- saas-hq-storage.ts
- use-fx-rates.ts
- saas-finance-engine.ts
- autonomous-mailer.ts
- parse-file/route.ts
- tailwind.config.ts
- next
- proxy.ts
- use-vertical-workspace.ts
- [token]/route.ts
- costs/page.tsx
- resend-webhook.ts
- industry-demo-datasets.ts
- createClient
- m13-rubros-ai-regressions.test.mjs
- sii-dte-provider.ts
- audit.ts
- Button
- m5-tier4-quote-regressions.test.mjs
- m4-landing-demo-auth.test.mjs
- bank-reconciler.tsx
- utils.ts
- email-dns-validator.ts
- SupportWidget.tsx
- dashboard/page.tsx
- quote-examples/route.ts
- billing/verify/route.ts
- AGENTS.md
- draft-assistant/route.ts
- CateringWorkspaceState
- ConstruccionWorkspaceState
- ai-optimizer.ts
- ConsultoriaWorkspaceState
- EventosWorkspaceState
- chilean-number.ts
- formatRutCL
- FeriasWorkspaceState
- MarketingWorkspaceState

## God Nodes (most connected - your core abstractions)
1. `Button` - 152 edges
2. `cn()` - 136 edges
3. `next` - 112 edges
4. `createAdminClient()` - 111 edges
5. `react` - 100 edges
6. `Badge()` - 98 edges
7. `useWorkspaceConfig()` - 97 edges
8. `formatCLP()` - 93 edges
9. `lucide-react` - 89 edges
10. `CardContent` - 83 edges

## Surprising Connections (you probably didn't know these)
- `8. Cumplimiento Legal y Comercial (Chile)` --references--> `PlanDetailModal()`  [INFERRED]
  docs/LAUNCH_CHECKLIST_CL.md → src/components/billing/plan-detail-modal.tsx
- `Matriz Comparativa Consolidada (9 Verticales)` --references--> `IndustryType`  [INFERRED]
  docs/COMPETITOR_VERTICAL_BENCHMARK.md → src/types/database.ts
- `Direct Autonomous Execution Directive` --references--> `main()`  [INFERRED]
  .agents/rules/autonomous_execution.md → tests/e2e/run-all.mjs
- `DELETE()` --calls--> `createAdminClient()`  [EXTRACTED]
  src/app/api/auth/mfa-email/verify/route.ts → src/lib/supabase/admin.ts
- `RubrosPage()` --calls--> `RubrosPageClient()`  [EXTRACTED]
  src/app/rubros/page.tsx → src/components/marketing/rubros-page-client.tsx

## Import Cycles
- None detected.

## Communities (94 total, 14 thin omitted)

### Community 0 - "FiguraGuideBot.tsx"
Cohesion: 0.16
Nodes (16): framer-motion, computePopoverPosition(), FiguraGuideBot(), FiguraMascot(), MascotMood, FIGURA_TOUR_STORAGE_KEY, FiguraTourContext, FiguraTourContextValue (+8 more)

### Community 1 - "package.json"
Cohesion: 0.12
Nodes (15): name, private, version, autoprefixer, canvas-confetti, clsx, eslint, postcss (+7 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.13
Nodes (9): dynamic, runtime, collectNodes(), __dirname, extractText(), __filename, repoRoot, resolve() (+1 more)

### Community 3 - "vertical-modules.ts"
Cohesion: 0.09
Nodes (21): CateringIngredientRow, ConstruccionEdpPartida, ConsultoriaRoleRow, ConsultoriaSuplidoRow, EventosMinuteroCue, HvacCommissioningCheck, HvacSlaFrequency, HvacZoneRow (+13 more)

### Community 4 - "getAuthenticatedContext"
Cohesion: 0.09
Nodes (55): PATCH(), CreateInvitationSchema, DELETE(), dynamic, GET(), getAuthFlags(), GRANULAR_ONLY_ROLES, POST() (+47 more)

### Community 5 - "useWorkspaceConfig"
Cohesion: 0.10
Nodes (43): react-dom, EventDetailPage(), EventTreasurySummary, BankReconcilerProps, ConsolidateDialogProps, DemoAiChatbotUpsell(), DemoAiChatbotUpsellProps, DistributeInsumoDialogProps (+35 more)

### Community 6 - "01 · Estrategia de Marca & Posicionamiento — FIGURA"
Cohesion: 0.04
Nodes (41): 01 · Estrategia de Marca & Posicionamiento — FIGURA, 1. Génesis del Nombre (Identidad del Fundador), 2. Declaración de Posicionamiento, 3. Territorio de Marca & Arquetipo, 4. Los 9 Verticales Oficiales de FIGURA, 5. Tono de Voz & Reglas Editoriales (Cero "AI Slop"), Lista Negra de Clichés ("AI Slop" Prohibido), Principios de Redacción (+33 more)

### Community 7 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, forceConsistentCasingInFileNames, incremental, isolatedModules, jsx, lib (+11 more)

### Community 8 - "dependencies"
Cohesion: 0.10
Nodes (20): dependencies, canvas-confetti, class-variance-authority, clsx, fflate, framer-motion, @google/genai, jspdf (+12 more)

### Community 9 - "Badge"
Cohesion: 0.15
Nodes (29): class-variance-authority, GovernancePage(), GovernancePageInner(), SeatSummary, UsersManagementSectionProps, SecurityPage(), PublicBankInfo, PublicQuoteItem (+21 more)

### Community 10 - "spreadsheet-io.ts"
Cohesion: 0.24
Nodes (17): buildWorkbookXlsxBytes(), buildWorksheetXml(), columnLettersToIndex(), decodeXmlEntities(), downloadWorkbookXlsx(), escapeXml(), extractXlsxSheets(), indexToColumnLetters() (+9 more)

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.06
Nodes (30): nextConfig, __dirname, __filename, repoRoot, resolve(), tryResolveFile(), __dirname, __filename (+22 more)

### Community 13 - "companies/route.ts"
Cohesion: 0.17
Nodes (15): BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, GET(), isAuthorizedSuperAdmin(), POST(), runtime (+7 more)

### Community 18 - "pdf-logo.ts"
Cohesion: 0.23
Nodes (19): blobToDataUrl(), computeContainedLogoBox(), decodeBase64Bytes(), detectDataUrlFormat(), DrawnPdfLogoResult, drawOrgLogoInPdf(), isBlockedPrivateHostname(), isPrivateOrReservedIpv4() (+11 more)

### Community 19 - "invitations.ts"
Cohesion: 0.14
Nodes (31): dynamic, GET(), RedeemInviteSchema, runtime, InvitationRow, adminOrThrow(), buildInviteTokenHint(), ClaimInvitationResult (+23 more)

### Community 20 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+4 more)

### Community 21 - "sidebar.tsx"
Cohesion: 0.38
Nodes (8): adminLinks, navLinks, HqSidebarNav(), Sidebar(), canUseAnalytics(), canUseTreasury(), getVerticalModuleIcon(), getVerticalModuleMeta()

### Community 22 - "tier4-scenarios.spec.mjs"
Cohesion: 0.15
Nodes (39): assertChileanFormat(), assertPdfContains(), assertPdfHasBankDetails(), assertPdfHasLogo(), assertPdfOmitsBankDetails(), assertPdfOmitsLogo(), columnLettersToIndex(), decodeXmlEntities() (+31 more)

### Community 23 - "allowScripts"
Cohesion: 0.33
Nodes (6): allowScripts, core-js, @google/genai, protobufjs, unrs-resolver, wnrs-resolver

### Community 24 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start, test:e2e, test:unit

### Community 25 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.08
Nodes (33): BASE_QTY_BY_INDUSTRY, BaseQuantityConfig, GENERIC_VIATICO_ZONES, ParsedPaymentTerms, PAYMENT_TERM_PRESETS, PaymentTermPreset, PROJECT_TYPES_BY_INDUSTRY, serializePaymentTerms() (+25 more)

### Community 26 - "createAdminClient"
Cohesion: 0.09
Nodes (44): dynamic, isAuthorizedSuperAdmin(), PATCH(), PatchBodySchema, runtime, UpdateAddonSchema, UpdateOrgSubscriptionSchema, UpdatePlanSchema (+36 more)

### Community 27 - "card.tsx"
Cohesion: 0.17
Nodes (21): LoginPage(), MfaChallengePage(), PendingPage(), RegisterPage(), ResetPasswordContent(), ResetPasswordPage(), OnboardingStudioPage(), LoginForm() (+13 more)

### Community 28 - "inbound-invoice/route.ts"
Cohesion: 0.09
Nodes (38): dynamic, POST(), runtime, dynamic, GET(), runtime, AttachmentSchema, decodeAttachmentBuffer() (+30 more)

### Community 29 - "formatCLP"
Cohesion: 0.26
Nodes (36): recharts, BillingPageContent(), SaasHqPageInner(), COLORS, CostDistribution(), RevenueChart(), CashflowChart(), Card (+28 more)

### Community 30 - "suggest-costs/route.ts"
Cohesion: 0.30
Nodes (13): buildDeterministicOptimizeFallback(), buildDeterministicSuggestFallback(), extractLinesFromTextFallback(), POST(), resolveStyleProfileForRequest(), runtime, buildAiCacheKey(), filterRelevantCatalog() (+5 more)

### Community 31 - "local-demo-client.ts"
Cohesion: 0.06
Nodes (38): DemoEntryContent(), DemoEntryRedirectPage(), SAFE_DEMO_DESTINATIONS, VALID_DEMO_PLANS, FeatureLockCardProps, DemoPlanGapFeature, SectionPlanGapSummary, buildInitialDemoDatabase() (+30 more)

### Community 32 - "support-agent.ts"
Cohesion: 0.05
Nodes (82): zod, AcceptQuoteSchema, dynamic, POST(), runtime, ActionBodySchema, dynamic, POST() (+74 more)

### Community 33 - "finance-core.ts"
Cohesion: 0.09
Nodes (52): AnalyticsPage(), CostDistribution, RevenueChart, EspecialidadPage(), ReportPage(), CashflowChart, TreasuryPage(), TreasuryTab (+44 more)

### Community 34 - "cn"
Cohesion: 0.06
Nodes (57): EmpresaPage(), metadata, NotFoundPage(), HomePage(), metadata, metadata, PlataformaPage(), KpiCards() (+49 more)

### Community 35 - "ai-suggestions-grid.tsx"
Cohesion: 0.15
Nodes (36): UsersManagementSection(), PublicQuoteData, CostColumnOptions, getColumns(), RESOURCE_BADGE_STYLES, ResourceIcon(), CostsTable(), AiSuggestionsGrid() (+28 more)

### Community 36 - "legal-document-view.tsx"
Cohesion: 0.15
Nodes (18): HIGHLIGHTS, metadata, PrivacyPage(), SECTIONS, HIGHLIGHTS, metadata, SECTIONS, TermsPage() (+10 more)

### Community 37 - "fixtures.mjs"
Cohesion: 0.12
Nodes (23): fflate, buildAoaXlsxBuffer(), crc32(), CRC_TABLE, duoColegio2DiasText(), duoMatrimonioCyberText(), escapeXml(), indexToColLetters() (+15 more)

### Community 38 - "m3-account-ai-pdf.test.mjs"
Cohesion: 0.15
Nodes (6): jspdf, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 39 - "harness.mjs"
Cohesion: 0.09
Nodes (30): Direct Autonomous Execution Directive, ALL_RUBROS, buildChildEnv(), closeTourIfOpen(), computeRutDv(), DEFAULT_PORT, DEMO_CONSENT_KEY, DEMO_STORAGE_KEY (+22 more)

### Community 40 - "Organization"
Cohesion: 0.20
Nodes (12): CompanyRow, UserRow, CompanyBrandingDialogProps, PendingUsersTableProps, PlansAdminTabProps, UseVerticalWorkspaceOptions, UserSnapshot, AiGuardResult (+4 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "santiago-date.ts"
Cohesion: 0.15
Nodes (22): dynamic, POST(), RegisterOwnerSchema, runtime, slugify(), DATE_PARTS_FORMATTER, DATETIME_PARTS_FORMATTER, diffSantiagoDays() (+14 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.22
Nodes (6): instrumentSerif, metadata, plusJakarta, robots(), sitemap(), resolveCanonicalSiteUrl()

### Community 46 - "vertical-workspace-shell.tsx"
Cohesion: 0.18
Nodes (16): Props, Props, Props, ActiveIndustryWorkspace(), CateringEscandalloModule, ConstruccionEdpModule, ConsultoriaHorasUfModule, EventosBanqueteriaModule (+8 more)

### Community 47 - "demo-plan-upsell.ts"
Cohesion: 0.60
Nodes (4): getSectionPlanGapSummary(), NEXT_TIER_MAP, normalizeTier(), resolveSectionKey()

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.17
Nodes (11): 0. RECORDATORIO PENDIENTE AL CONSTITUIR LA EMPRESA (SpA), 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (ERP Tenants sin DTE vs. Facturación SaaS de FIGURA HQ), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas) (+3 more)

### Community 49 - "m14-launch-gold-master.test.mjs"
Cohesion: 0.16
Nodes (8): collectLibSourceFiles(), __dirname, __filename, repoRoot, resolve(), resolveLibImport(), strongConnect(), tryResolveFile()

### Community 50 - "opengraph-image.tsx"
Cohesion: 0.16
Nodes (12): alt, contentType, OpenGraphImage(), PILL_BADGES, runtime, size, alt, contentType (+4 more)

### Community 51 - "m6-santiago-date.test.mjs"
Cohesion: 0.13
Nodes (15): playwright-core, assert(), assertZeroHorizontalOverflow(), findBrowserExecutable(), PUBLIC_ROUTES, runAudit(), waitForServer(), __dirname (+7 more)

### Community 52 - "database.ts"
Cohesion: 0.07
Nodes (67): dynamic, GET(), runtime, BillingDocumentRow, BillingPage(), dynamic, metadata, PlanesPage() (+59 more)

### Community 53 - "2. Análisis Profundo por Vertical y Especificación de Fórmulas"
Cohesion: 0.13
Nodes (14): 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm, 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`), 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`), 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`), 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`), 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`), 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`), 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`) (+6 more)

### Community 54 - "constants.ts"
Cohesion: 0.14
Nodes (20): CANONICAL_FALLBACK_SITE_URL, COST_CATEGORIES, DEMO_MAX_COSTS, DEMO_MAX_EVENTS, DEMO_MAX_ITEMS, DEMO_ORG_SLUG, DEMO_RETENTION_HOURS, DEMO_USER_EMAIL (+12 more)

### Community 55 - "use-user.ts"
Cohesion: 0.17
Nodes (25): AUTH_ISOLATED_PREFIXES, BUS_EVENTS, canUseFastLocalDemoSync(), emit(), ensureAuthSubscription(), ensureOrgRealtimeSubscription(), getServerSnapshot(), getSnapshot() (+17 more)

### Community 56 - "saas-hq-storage.ts"
Cohesion: 0.16
Nodes (40): CreateExpenseSchema, DELETE(), dynamic, PATCH(), PatchActionSchema, POST(), runtime, TaxTreatmentEnum (+32 more)

### Community 57 - "use-fx-rates.ts"
Cohesion: 0.27
Nodes (10): fetchFxEndpoint(), isValidRatesPayload(), listeners, notifyListeners(), readStoredFx(), UseFxRatesOptions, UseFxRatesResult, writeStoredFx() (+2 more)

### Community 58 - "saas-finance-engine.ts"
Cohesion: 0.17
Nodes (20): OverviewPayload, CHILE_IVA_RATE, buildF29IcsCalendar(), DEFAULT_SAAS_VENDORS, GEMINI_MODEL_RATES_USD_PER_1M, getF29DueDateParts(), SaasAiUsageEntry, SaasAutomationLog (+12 more)

### Community 59 - "autonomous-mailer.ts"
Cohesion: 0.19
Nodes (28): buildDeterministicIdempotencyKey(), dispatchViaResendApi(), downloadAttachmentFromStorage(), EmailAttachmentInput, enqueueEmailRetry(), escapeHtml(), htmlToPlainText(), isRecipientSuppressed() (+20 more)

### Community 60 - "parse-file/route.ts"
Cohesion: 0.20
Nodes (12): ALLOWED_EXTENSIONS, ALLOWED_TYPES, runtime, hasOle2MagicBytes(), hasSpreadsheetXmlOrHtmlSignature(), hasZipMagicBytes(), HEIF_BRANDS, ImageValidationResult (+4 more)

### Community 61 - "tailwind.config.ts"
Cohesion: 0.50
Nodes (3): tailwindcss, tailwindcss-animate, config

### Community 62 - "next"
Cohesion: 0.06
Nodes (23): next, @supabase/supabase-js, dynamic, runtime, SwitchCompanySchema, ALLOWED_ROLES, dynamic, GET() (+15 more)

### Community 63 - "proxy.ts"
Cohesion: 0.12
Nodes (25): @supabase/ssr, GET(), DELETE(), dynamic, runtime, EMAIL_MFA_COOKIE_NAME, EMAIL_MFA_TTL_SECONDS, fromBase64Url() (+17 more)

### Community 64 - "use-vertical-workspace.ts"
Cohesion: 0.23
Nodes (13): useVerticalWorkspace(), WorkspaceSyncStatus, extractOrgVerticalState(), extractTableVerticalState(), getDefaultVerticalWorkspaceState(), getDemoVerticalStorageKey(), getOrgVerticalStorageKey(), mergeWithDefaultVerticalState() (+5 more)

### Community 65 - "[token]/route.ts"
Cohesion: 0.33
Nodes (9): dynamic, GET(), isMissingSchemaColumnError(), POST(), runtime, load(), parsePaymentTerms(), canRenderOrgLogo() (+1 more)

### Community 66 - "costs/page.tsx"
Cohesion: 0.10
Nodes (56): dynamic, OnboardingSchema, POST(), runtime, CostsPage(), normalizeSpreadsheetHeader(), parseBooleanCell(), parseResourceTypeCell() (+48 more)

### Community 67 - "resend-webhook.ts"
Cohesion: 0.10
Nodes (18): dynamic, POST(), runtime, decodeSvixSecret(), extractResendRecipients(), ParsedResendSuppressionAction, parseResendWebhookAction(), RESEND_WEBHOOK_MAX_BYTES (+10 more)

### Community 68 - "industry-demo-datasets.ts"
Cohesion: 0.21
Nodes (12): CostResourceType, StaffModality, DemoCostSeed, IndustryStarterCost, INDUSTRY_DATASETS, IndustrySeedBlueprint, RawCostSpec, RawItemSpec (+4 more)

### Community 69 - "createClient"
Cohesion: 0.10
Nodes (32): DashboardLayout(), FiguraGuideBot, SupportWidget, ClientCommercialProfile, FrequentClientsBar(), FrequentClientsBarProps, FiguraTourProvider(), Header() (+24 more)

### Community 70 - "m13-rubros-ai-regressions.test.mjs"
Cohesion: 0.18
Nodes (6): typescript, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 71 - "sii-dte-provider.ts"
Cohesion: 0.07
Nodes (42): ALLOWED_ROLES, authorizeTenantDteAccess(), dynamic, GET(), POST(), runtime, UuidSchema, checkLowCafFolios() (+34 more)

### Community 72 - "audit.ts"
Cohesion: 0.11
Nodes (19): appendLocalDemoAuditLog(), AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, AuditAction, AuditActorContext, AuditEntityRef, AuditEntityType, AuditLogQueryFilters (+11 more)

### Community 73 - "Button"
Cohesion: 0.18
Nodes (22): lucide-react, NewEventPage(), EventsPage(), TrashPage(), AppError(), FeatureLockCard(), inferRequiredDemoTier(), TIER_VISUAL_META (+14 more)

### Community 74 - "m5-tier4-quote-regressions.test.mjs"
Cohesion: 0.22
Nodes (7): collectNodes(), __dirname, extractText(), __filename, repoRoot, resolve(), tryResolveFile()

### Community 75 - "m4-landing-demo-auth.test.mjs"
Cohesion: 0.22
Nodes (6): browserEnv, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 76 - "bank-reconciler.tsx"
Cohesion: 0.36
Nodes (7): BankReconciler(), ExpenseDocMode, normalizeChileanDate(), normalizeChileanNumber(), ParsedMovementRow, ReconcileKind, scoreEventMatch()

### Community 77 - "utils.ts"
Cohesion: 0.23
Nodes (11): react, AccountPage(), HQ_TAB_META, HqTab, SaasHqPage(), AccountAdminClient(), fileTypeIcon(), PRICING_MODE_LABELS (+3 more)

### Community 78 - "email-dns-validator.ts"
Cohesion: 0.18
Nodes (15): dynamic, GET(), POST(), runtime, buildRecommendedDnsRecords(), DnsCheckStatus, EmailDnsAuditReport, EmailDnsResolver (+7 more)

### Community 79 - "SupportWidget.tsx"
Cohesion: 0.15
Nodes (17): ChatMessageItem, createSessionUuid(), KhipuCheckState, PendingActionView, QUICK_INTENT_CHIPS, renderFormattedText(), SupportQuotaState, SupportWidget() (+9 more)

### Community 80 - "dashboard/page.tsx"
Cohesion: 0.48
Nodes (5): DashboardData, DashboardPage(), RevenueChart, ShowcaseEvent, MonthlyData

### Community 81 - "quote-examples/route.ts"
Cohesion: 0.15
Nodes (28): ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), classifyFileType(), DELETE(), dynamic, extractTextFromUploadedFile(), GET() (+20 more)

### Community 82 - "billing/verify/route.ts"
Cohesion: 0.40
Nodes (4): ALLOWED_ROLES, dynamic, runtime, VerifyBillingSchema

### Community 84 - "draft-assistant/route.ts"
Cohesion: 0.16
Nodes (22): @google/genai, buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), hasUsableStyleProfile(), POST(), resolveStyleProfileForRequest() (+14 more)

### Community 87 - "ai-optimizer.ts"
Cohesion: 0.18
Nodes (17): AI_ENGINE_PROFILES, AI_LRU_CACHE, AiEngineProfile, AiTaskKey, CacheEntry, DEFAULT_GEMINI_MODEL_TIMEOUT_MS, executeGeminiToolTurn(), executeGeminiWithCascade() (+9 more)

### Community 90 - "chilean-number.ts"
Cohesion: 0.25
Nodes (17): ChileanNumberInputProps, formatForDisplay(), toNumericOrNull(), InputProps, ChileanInputOptions, ChileanInputResolution, clampAndRoundChilean(), convertCurrency() (+9 more)

### Community 91 - "formatRutCL"
Cohesion: 0.24
Nodes (16): dynamic, GET(), PUT(), READ_ROLES, runtime, WRITE_ROLES, BillingDocType, extractTaxFieldErrors() (+8 more)

## Knowledge Gaps
- **11 isolated node(s):** `next/core-web-vitals`, `@types/canvas-confetti`, `@types/node`, `@types/react`, `@types/react-dom` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 712 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `FiguraGuideBot.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `getAuthenticatedContext`, `useWorkspaceConfig`, `Badge`, `companies/route.ts`, `invitations.ts`, `sidebar.tsx`, `createAdminClient`, `card.tsx`, `inbound-invoice/route.ts`, `formatCLP`, `suggest-costs/route.ts`, `local-demo-client.ts`, `support-agent.ts`, `finance-core.ts`, `cn`, `ai-suggestions-grid.tsx`, `legal-document-view.tsx`, `santiago-date.ts`, `app/layout.tsx`, `vertical-workspace-shell.tsx`, `m14-launch-gold-master.test.mjs`, `opengraph-image.tsx`, `database.ts`, `saas-hq-storage.ts`, `parse-file/route.ts`, `proxy.ts`, `[token]/route.ts`, `costs/page.tsx`, `resend-webhook.ts`, `createClient`, `sii-dte-provider.ts`, `Button`, `utils.ts`, `email-dns-validator.ts`, `SupportWidget.tsx`, `dashboard/page.tsx`, `quote-examples/route.ts`, `billing/verify/route.ts`, `draft-assistant/route.ts`, `ai-optimizer.ts`, `formatRutCL`?**
  _High betweenness centrality (0.123) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `@types/canvas-confetti`, `@types/node` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
- **Why does `createAdminClient()` connect `saas-hq-storage.ts` to `support-agent.ts`, `[token]/route.ts`, `costs/page.tsx`, `resend-webhook.ts`, `getAuthenticatedContext`, `sii-dte-provider.ts`, `autonomous-mailer.ts`, `santiago-date.ts`, `companies/route.ts`, `quote-examples/route.ts`, `invitations.ts`, `database.ts`, `suggest-costs/route.ts`, `createAdminClient`, `formatRutCL`, `inbound-invoice/route.ts`, `next`, `proxy.ts`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Why does `LocalQueryBuilder` connect `local-demo-client.ts` to `createClient`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `vertical-modules.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._
# Graph Report - resilient-volta  (2026-12-06)

## Corpus Check
- 277 files · ~383,104 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 2045 nodes · 8589 edges · 89 communities (81 shown, 8 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 21 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2d251ed6`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- (dashboard)/layout.tsx
- package.json
- m5-tier5-hardening.test.mjs
- vertical-modules.ts
- plans-matrix.tsx
- client-quote-pdf-dialog.tsx
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- industries.ts
- spreadsheet-io.ts
- .eslintrc.json
- m2-pricing-entitlements.test.mjs
- santiago-date.ts
- vercel.json
- pdf-logo.ts
- companies/route.ts
- devDependencies
- governance/page.tsx
- tier4-scenarios.spec.mjs
- allowScripts
- scripts
- public-site-shell.tsx
- zod
- cn
- inbound-invoice/route.ts
- CardContent
- action/route.ts
- LocalQueryBuilder
- support-agent.ts
- finance-core.ts
- rubros-page-client.tsx
- planes-page-client.tsx
- local-demo-client.ts
- fixtures.mjs
- m3-account-ai-pdf.test.mjs
- harness.mjs
- admin.ts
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
- database.ts
- 2. Análisis Profundo por Vertical y Especificación de Fórmulas
- constants.ts
- use-user.ts
- saas-hq-storage.ts
- use-fx-rates.ts
- saas-finance-engine.ts
- autonomous-mailer.ts
- file-validation.ts
- tailwind.config.ts
- health/route.ts
- next
- client.ts
- [dteId]/route.ts
- lucide-react
- resend-webhook.ts
- industry-demo-datasets.ts
- m8-autonomous-ops-security.test.mjs
- m5-tier4-quote-regressions.test.mjs
- sii-dte-provider.ts
- createAdminClient
- Button
- bank-reconciler.tsx
- action/route.ts
- [token]/page.tsx
- account-admin-client.tsx
- email-dns-validator.ts
- SupportWidget.tsx
- audit.ts
- financial-advisor/route.ts
- cost-metadata.ts
- draft-assistant/route.ts
- suggest-costs/route.ts
- chilean-number.ts
- checkout/route.ts
- ai-optimizer.ts
- Button

## God Nodes (most connected - your core abstractions)
1. `Button` - 152 edges
2. `cn()` - 132 edges
3. `next` - 106 edges
4. `createAdminClient()` - 101 edges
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
- `AnimatedProgressBar()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/motion-primitives.tsx → src/lib/utils.ts

## Import Cycles
- 3-file cycle: `src/lib/ai-optimizer.ts -> src/lib/saas-hq-storage.ts -> src/lib/inbound-invoice-processor.ts -> src/lib/ai-optimizer.ts`
- 3-file cycle: `src/lib/cost-metadata.ts -> src/lib/utils.ts -> src/lib/finance-core.ts -> src/lib/cost-metadata.ts`
- 4-file cycle: `src/lib/ai-optimizer.ts -> src/lib/saas-storage.ts -> src/lib/saas-hq-storage.ts -> src/lib/inbound-invoice-processor.ts -> src/lib/ai-optimizer.ts`

## Communities (89 total, 8 thin omitted)

### Community 0 - "(dashboard)/layout.tsx"
Cohesion: 0.06
Nodes (53): framer-motion, DashboardLayout(), FiguraGuideBot, SupportWidget, FeatureLockCardProps, TierWorkspaceBanner(), DemoPlanGapFeature, getSectionPlanGapSummary() (+45 more)

### Community 1 - "package.json"
Cohesion: 0.12
Nodes (16): name, private, version, autoprefixer, canvas-confetti, class-variance-authority, clsx, eslint (+8 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.11
Nodes (11): dynamic, runtime, dynamic, runtime, collectNodes(), __dirname, extractText(), __filename (+3 more)

### Community 3 - "vertical-modules.ts"
Cohesion: 0.05
Nodes (68): DashboardData, DashboardPage(), RevenueChart, ShowcaseEvent, EspecialidadPage(), AnimatedNumber(), Props, Props (+60 more)

### Community 4 - "plans-matrix.tsx"
Cohesion: 0.17
Nodes (27): ALL_MODULES_ORDER, buildPersuasivePitch(), MODULE_DESCRIPTIONS, PlanDetailModal(), PlanDetailModalProps, getMissingHighlights(), getPlanRoiNudge(), INDUSTRY_ROI_BENCHMARKS (+19 more)

### Community 5 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.12
Nodes (53): jspdf, EventDetailPage(), ReportPage(), load(), AiSuggestionsGrid(), emptySuggestion, GridAction, DemoAiChatbotUpsell() (+45 more)

### Community 6 - "01 · Estrategia de Marca & Posicionamiento — FIGURA"
Cohesion: 0.04
Nodes (41): 01 · Estrategia de Marca & Posicionamiento — FIGURA, 1. Génesis del Nombre (Identidad del Fundador), 2. Declaración de Posicionamiento, 3. Territorio de Marca & Arquetipo, 4. Los 9 Verticales Oficiales de FIGURA, 5. Tono de Voz & Reglas Editoriales (Cero "AI Slop"), Lista Negra de Clichés ("AI Slop" Prohibido), Principios de Redacción (+33 more)

### Community 7 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, forceConsistentCasingInFileNames, incremental, isolatedModules, jsx, lib (+11 more)

### Community 8 - "dependencies"
Cohesion: 0.10
Nodes (20): dependencies, canvas-confetti, class-variance-authority, clsx, fflate, framer-motion, @google/genai, jspdf (+12 more)

### Community 9 - "industries.ts"
Cohesion: 0.11
Nodes (24): DemoEntryContent(), DemoEntryRedirectPage(), SAFE_DEMO_DESTINATIONS, VALID_DEMO_PLANS, metadata, RubrosPage(), RubrosPageProps, FaqItem (+16 more)

### Community 10 - "spreadsheet-io.ts"
Cohesion: 0.24
Nodes (17): buildWorkbookXlsxBytes(), buildWorksheetXml(), columnLettersToIndex(), decodeXmlEntities(), downloadWorkbookXlsx(), escapeXml(), extractXlsxSheets(), indexToColumnLetters() (+9 more)

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.06
Nodes (25): nextConfig, __dirname, __filename, repoRoot, resolve(), tryResolveFile(), __dirname, __filename (+17 more)

### Community 13 - "santiago-date.ts"
Cohesion: 0.11
Nodes (34): dynamic, GET(), runtime, dynamic, GET(), runtime, GET(), sendF29ReminderEmail() (+26 more)

### Community 18 - "pdf-logo.ts"
Cohesion: 0.23
Nodes (18): blobToDataUrl(), computeContainedLogoBox(), decodeBase64Bytes(), detectDataUrlFormat(), DrawnPdfLogoResult, isBlockedPrivateHostname(), isPrivateOrReservedIpv4(), isSafeLogoDisplayUrl() (+10 more)

### Community 19 - "companies/route.ts"
Cohesion: 0.17
Nodes (14): BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, generateInviteCode(), GET(), isAuthorizedSuperAdmin(), POST() (+6 more)

### Community 20 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+4 more)

### Community 21 - "governance/page.tsx"
Cohesion: 0.12
Nodes (43): GovernancePage(), GovernancePageInner(), SeatSummary, UsersManagementSection(), UsersManagementSectionProps, CostsTable(), ACTION_OPTIONS, AuditLogsTab() (+35 more)

### Community 22 - "tier4-scenarios.spec.mjs"
Cohesion: 0.12
Nodes (38): assertChileanFormat(), assertPdfContains(), assertPdfHasBankDetails(), assertPdfHasLogo(), assertPdfOmitsBankDetails(), assertPdfOmitsLogo(), downloadToBuffer(), extractDrawnImagesFromPdf() (+30 more)

### Community 23 - "allowScripts"
Cohesion: 0.33
Nodes (6): allowScripts, core-js, @google/genai, protobufjs, unrs-resolver, wnrs-resolver

### Community 24 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start, test:e2e, test:unit

### Community 25 - "public-site-shell.tsx"
Cohesion: 0.15
Nodes (16): metadata, PrivacyPage(), SECTIONS, metadata, SECTIONS, TermsPage(), CookieConsentBanner(), FOOTER_COLUMNS (+8 more)

### Community 26 - "zod"
Cohesion: 0.12
Nodes (15): zod, ALLOWED_ROLES, dynamic, POST(), runtime, VerifyBillingSchema, dynamic, OnboardingSchema (+7 more)

### Community 27 - "cn"
Cohesion: 0.22
Nodes (34): BillingDocumentRow, BillingPage(), OnboardingStudioPage(), Badge(), BadgeProps, badgeVariants, Input, Label (+26 more)

### Community 28 - "inbound-invoice/route.ts"
Cohesion: 0.16
Nodes (24): AttachmentSchema, decodeAttachmentBuffer(), dynamic, InboundPayloadFieldsSchema, InboundWebhookSchema, isInvoiceAttachment(), POST(), runtime (+16 more)

### Community 29 - "CardContent"
Cohesion: 0.20
Nodes (30): recharts, MfaChallengePage(), PendingPage(), BillingPageContent(), HQ_TAB_META, HqTab, SaasHqPage(), SaasHqPageInner() (+22 more)

### Community 30 - "action/route.ts"
Cohesion: 0.26
Nodes (11): computeHmacSignature(), fromBase64Url(), resolveSupportActionSecret(), SignedSupportActionResult, signSupportActionToken(), SUPPORT_ACTION_TTL_SECONDS, SupportPendingActionPayload, toBase64Url() (+3 more)

### Community 31 - "LocalQueryBuilder"
Cohesion: 0.10
Nodes (4): evaluateSingleCondition(), getColumnValue(), LocalQueryBuilder, matchLikePattern()

### Community 32 - "support-agent.ts"
Cohesion: 0.12
Nodes (27): getChileHonorariosRetentionRate(), canManageBillingSupport(), canManageTeamSupport(), SupportActionKind, buildSupportSystemInstruction(), buildTicketDedupeKey(), buildTicketRef(), ConfirmedActionExecutionResult (+19 more)

### Community 33 - "finance-core.ts"
Cohesion: 0.07
Nodes (53): AnalyticsPage(), CostDistribution, RevenueChart, CashflowChart, EventTreasurySummary, TreasuryPage(), TreasuryTab, AiSuggestionsGridProps (+45 more)

### Community 34 - "rubros-page-client.tsx"
Cohesion: 0.17
Nodes (16): EmpresaPage(), metadata, metadata, PlataformaPage(), EmpresaContent(), EmpresaPageClient(), SECURITY_PILLARS, SII_ENGINEERING_SPECS (+8 more)

### Community 35 - "planes-page-client.tsx"
Cohesion: 0.18
Nodes (14): dynamic, metadata, PlanesPage(), PlanesPageProps, FaqSection(), FaqSectionProps, PlanesContent(), PlanesPageClient() (+6 more)

### Community 36 - "local-demo-client.ts"
Cohesion: 0.17
Nodes (28): EditEventDialogProps, EventCardProps, buildIndustryDemoDataset(), buildInitialDemoDatabase(), enableLocalDemoMode(), getDemoPlanModules(), getLocalDemoConfig(), getLocalDemoStats() (+20 more)

### Community 37 - "fixtures.mjs"
Cohesion: 0.11
Nodes (25): crc32(), CRC_TABLE, duoColegio2DiasText(), duoGenderRevealText(), duoMatrimonioCyberText(), { jsPDF }, makeCorruptPdfBuffer(), makeCorruptPngBuffer() (+17 more)

### Community 38 - "m3-account-ai-pdf.test.mjs"
Cohesion: 0.17
Nodes (5): __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 39 - "harness.mjs"
Cohesion: 0.11
Nodes (25): Direct Autonomous Execution Directive, buildChildEnv(), computeRutDv(), DEFAULT_PORT, DEMO_CONSENT_KEY, DEMO_STORAGE_KEY, DEMO_TOUR_COMPLETED_KEY, ensurePrimaryServer() (+17 more)

### Community 40 - "admin.ts"
Cohesion: 0.14
Nodes (19): dynamic, POST(), runtime, SwitchCompanySchema, dynamic, generateInviteCode(), POST(), RegisterOwnerSchema (+11 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "chat/route.ts"
Cohesion: 0.25
Nodes (13): dynamic, GET(), POST(), readDailySupportUsed(), runtime, SupportChatBodySchema, getNextSantiagoDayResetIso(), resolveSupportAccess() (+5 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.33
Nodes (3): instrumentSerif, metadata, plusJakarta

### Community 46 - "home-page-client.tsx"
Cohesion: 0.18
Nodes (11): HomePage(), metadata, ArchitecturalFlowCanvas(), NODES, PATHS, SPRING, AI_COPILOTS, HomePageClient() (+3 more)

### Community 47 - "support-access.ts"
Cohesion: 0.20
Nodes (9): BILLING_SUPPORT_ROLES, LOCAL_DEMO_ORG_ID, SUPPORT_DAILY_LIMIT_EXEMPT, SUPPORT_DAILY_LIMIT_PAID, SUPPORT_MAX_OUTPUT_TOKENS, SUPPORT_MAX_TOOL_ROUNDS, SupportAccessMode, SupportStaticReason (+1 more)

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.17
Nodes (11): 0. RECORDATORIO PENDIENTE AL CONSTITUIR LA EMPRESA (SpA), 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (F29/RCV vs. Timbraje DTE), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas) (+3 more)

### Community 49 - "src/middleware.ts"
Cohesion: 0.15
Nodes (20): DELETE(), dynamic, POST(), runtime, EMAIL_MFA_COOKIE_NAME, EMAIL_MFA_TTL_SECONDS, fromBase64Url(), getSigningSecret() (+12 more)

### Community 50 - "adversarial-playwright-audit.mjs"
Cohesion: 0.36
Nodes (7): playwright-core, assert(), assertZeroHorizontalOverflow(), findBrowserExecutable(), PUBLIC_ROUTES, runAudit(), waitForServer()

### Community 51 - "m6-santiago-date.test.mjs"
Cohesion: 0.20
Nodes (8): __dirname, __filename, repoRoot, resolve(), tryResolveFile(), ./src/lib/plan-guards.ts, ./src/lib/santiago-date.ts, ./src/lib/utils.ts

### Community 52 - "database.ts"
Cohesion: 0.08
Nodes (49): dynamic, isAuthorizedSuperAdmin(), PatchBodySchema, runtime, UpdateAddonSchema, UpdateOrgSubscriptionSchema, UpdatePlanSchema, CheckoutSchema (+41 more)

### Community 53 - "2. Análisis Profundo por Vertical y Especificación de Fórmulas"
Cohesion: 0.13
Nodes (14): 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm, 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`), 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`), 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`), 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`), 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`), 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`), 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`) (+6 more)

### Community 54 - "constants.ts"
Cohesion: 0.12
Nodes (21): @supabase/supabase-js, dynamic, runtime, DEFAULT_USD_RATE_CLP, DEMO_MAX_COSTS, DEMO_MAX_EVENTS, DEMO_MAX_ITEMS, DEMO_ORG_SLUG (+13 more)

### Community 55 - "use-user.ts"
Cohesion: 0.19
Nodes (21): AUTH_ISOLATED_PREFIXES, BUS_EVENTS, canUseFastLocalDemoSync(), emit(), ensureAuthSubscription(), ensureOrgRealtimeSubscription(), getServerSnapshot(), getSnapshot() (+13 more)

### Community 56 - "saas-hq-storage.ts"
Cohesion: 0.18
Nodes (28): CreateExpenseSchema, DELETE(), dynamic, PATCH(), PatchActionSchema, POST(), runtime, TaxTreatmentEnum (+20 more)

### Community 57 - "use-fx-rates.ts"
Cohesion: 0.27
Nodes (10): fetchFxEndpoint(), isValidRatesPayload(), listeners, notifyListeners(), readStoredFx(), UseFxRatesOptions, UseFxRatesResult, writeStoredFx() (+2 more)

### Community 58 - "saas-finance-engine.ts"
Cohesion: 0.17
Nodes (20): OverviewPayload, CHILE_IVA_RATE, buildF29IcsCalendar(), DEFAULT_SAAS_VENDORS, GEMINI_MODEL_RATES_USD_PER_1M, getF29DueDateParts(), SaasAiUsageEntry, SaasAutomationLog (+12 more)

### Community 59 - "autonomous-mailer.ts"
Cohesion: 0.24
Nodes (23): buildDeterministicIdempotencyKey(), dispatchViaResendApi(), downloadAttachmentFromStorage(), EmailAttachmentInput, enqueueEmailRetry(), escapeHtml(), htmlToPlainText(), isRecipientSuppressed() (+15 more)

### Community 60 - "file-validation.ts"
Cohesion: 0.43
Nodes (6): hasOle2MagicBytes(), hasSpreadsheetXmlOrHtmlSignature(), hasZipMagicBytes(), SpreadsheetKind, SpreadsheetValidationResult, validateSpreadsheetMagicBytes()

### Community 61 - "tailwind.config.ts"
Cohesion: 0.50
Nodes (3): tailwindcss, tailwindcss-animate, config

### Community 63 - "next"
Cohesion: 0.08
Nodes (15): next, @supabase/ssr, GET(), dynamic, maskEmail(), POST(), runtime, ALLOWED_ROLES (+7 more)

### Community 64 - "client.ts"
Cohesion: 0.13
Nodes (26): LoginPage(), RegisterPage(), ResetPasswordContent(), ResetPasswordPage(), LoginForm(), PLAN_LABELS, RegisterForm(), RegisterMode (+18 more)

### Community 65 - "[dteId]/route.ts"
Cohesion: 0.18
Nodes (16): ALLOWED_ROLES, authorizeTenantDteAccess(), dynamic, GET(), POST(), runtime, UuidSchema, dynamic (+8 more)

### Community 66 - "lucide-react"
Cohesion: 0.18
Nodes (39): CostsPage(), CostFormDialog(), CostFormDialogProps, CostsTableProps, buildDuoPresetOverride(), buildProposalRow(), currIsBoleta(), ProposalItem (+31 more)

### Community 67 - "resend-webhook.ts"
Cohesion: 0.20
Nodes (13): dynamic, POST(), runtime, decodeSvixSecret(), extractResendRecipients(), ParsedResendSuppressionAction, parseResendWebhookAction(), RESEND_WEBHOOK_MAX_BYTES (+5 more)

### Community 68 - "industry-demo-datasets.ts"
Cohesion: 0.21
Nodes (12): CostResourceType, StaffModality, DemoCostSeed, IndustryStarterCost, INDUSTRY_DATASETS, IndustrySeedBlueprint, RawCostSpec, RawItemSpec (+4 more)

### Community 69 - "m8-autonomous-ops-security.test.mjs"
Cohesion: 0.18
Nodes (5): __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 70 - "m5-tier4-quote-regressions.test.mjs"
Cohesion: 0.20
Nodes (8): typescript, collectNodes(), __dirname, extractText(), __filename, repoRoot, resolve(), tryResolveFile()

### Community 71 - "sii-dte-provider.ts"
Cohesion: 0.09
Nodes (30): checkLowCafFolios(), computeDteBackoffNextRetryAt(), DTE_LOW_FOLIO_THRESHOLD, DTE_MAX_RETRIES, DteRetryQueueResult, isMissingTableError(), processDteRetryQueue(), wasFounderAlertSentToday() (+22 more)

### Community 72 - "createAdminClient"
Cohesion: 0.11
Nodes (53): PATCH(), PATCH(), CreateUserSchema, DELETE(), dynamic, GET(), getAuthFlags(), GRANULAR_ONLY_ROLES (+45 more)

### Community 73 - "Button"
Cohesion: 0.19
Nodes (25): NewEventPage(), EventsPage(), TrashPage(), FeatureLockCard(), inferRequiredDemoTier(), TIER_VISUAL_META, EventForm(), onSubmit() (+17 more)

### Community 74 - "bank-reconciler.tsx"
Cohesion: 0.36
Nodes (7): BankReconciler(), ExpenseDocMode, normalizeChileanDate(), normalizeChileanNumber(), ParsedMovementRow, ReconcileKind, scoreEventMatch()

### Community 75 - "action/route.ts"
Cohesion: 0.38
Nodes (6): ActionBodySchema, dynamic, POST(), runtime, consumeSupportActionNonce(), resolveServerSupportContext()

### Community 76 - "[token]/page.tsx"
Cohesion: 0.50
Nodes (4): PublicBankInfo, PublicQuoteData, PublicQuoteItem, QuotePortalStatus

### Community 77 - "account-admin-client.tsx"
Cohesion: 0.14
Nodes (31): ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), DELETE(), dynamic, GET(), isSuperAdminUser(), persistOrgExamples() (+23 more)

### Community 78 - "email-dns-validator.ts"
Cohesion: 0.18
Nodes (15): dynamic, GET(), POST(), runtime, buildRecommendedDnsRecords(), DnsCheckStatus, EmailDnsAuditReport, EmailDnsResolver (+7 more)

### Community 79 - "SupportWidget.tsx"
Cohesion: 0.14
Nodes (18): ChatMessageItem, createSessionUuid(), KhipuCheckState, PendingActionView, QUICK_INTENT_CHIPS, renderFormattedText(), SupportQuotaState, SupportWidget() (+10 more)

### Community 80 - "audit.ts"
Cohesion: 0.11
Nodes (21): appendLocalDemoAuditLog(), AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, AuditAction, AuditActorContext, AuditEntityRef, AuditEntityType, AuditLogQueryFilters (+13 more)

### Community 81 - "financial-advisor/route.ts"
Cohesion: 0.23
Nodes (15): classifyFileType(), extractTextFromUploadedFile(), buildDeterministicAdvisorFallback(), POST(), runtime, compactChatHistory(), executeGeminiToolTurn(), executeGeminiWithCascade() (+7 more)

### Community 82 - "cost-metadata.ts"
Cohesion: 0.13
Nodes (17): @tanstack/react-table, CostColumnOptions, getColumns(), RESOURCE_BADGE_STYLES, ResourceIcon(), CHILE_HONORARIOS_RETENTION_2026, COMPANY_COST_TEMPLATES, CostTaxBreakdown (+9 more)

### Community 84 - "draft-assistant/route.ts"
Cohesion: 0.13
Nodes (26): buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), hasUsableStyleProfile(), POST(), resolveStyleProfileForRequest(), runtime (+18 more)

### Community 87 - "suggest-costs/route.ts"
Cohesion: 0.23
Nodes (13): @google/genai, buildDeterministicOptimizeFallback(), buildDeterministicSuggestFallback(), extractLinesFromTextFallback(), POST(), resolveStyleProfileForRequest(), runtime, buildAiCacheKey() (+5 more)

### Community 90 - "chilean-number.ts"
Cohesion: 0.31
Nodes (14): ChileanNumberInputProps, formatForDisplay(), toNumericOrNull(), InputProps, ChileanInputOptions, ChileanInputResolution, clampAndRoundChilean(), formatChileanNumber() (+6 more)

### Community 91 - "checkout/route.ts"
Cohesion: 0.18
Nodes (20): dynamic, GET(), READ_ROLES, runtime, WRITE_ROLES, LEGAL_ENTITY_CONFIG, recordKhipuBillingAccounting(), getEmisorConfig() (+12 more)

### Community 92 - "ai-optimizer.ts"
Cohesion: 0.12
Nodes (19): CompanyRow, UserRow, CompanyBrandingDialogProps, PlansAdminTabProps, UserSnapshot, AI_ENGINE_PROFILES, AI_LRU_CACHE, AiEngineProfile (+11 more)

### Community 94 - "Button"
Cohesion: 0.18
Nodes (17): lucide-react, react, react-dom, AppError(), NotFoundPage(), DemoAiChatbotUpsellProps, FileUpload(), FileUploadProps (+9 more)

## Knowledge Gaps
- **11 isolated node(s):** `next/core-web-vitals`, `@types/canvas-confetti`, `@types/node`, `@types/react`, `@types/react-dom` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 653 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `(dashboard)/layout.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `vertical-modules.ts`, `plans-matrix.tsx`, `client-quote-pdf-dialog.tsx`, `industries.ts`, `santiago-date.ts`, `companies/route.ts`, `governance/page.tsx`, `public-site-shell.tsx`, `zod`, `cn`, `inbound-invoice/route.ts`, `CardContent`, `finance-core.ts`, `rubros-page-client.tsx`, `planes-page-client.tsx`, `admin.ts`, `chat/route.ts`, `app/layout.tsx`, `home-page-client.tsx`, `src/middleware.ts`, `database.ts`, `constants.ts`, `saas-hq-storage.ts`, `health/route.ts`, `client.ts`, `[dteId]/route.ts`, `lucide-react`, `resend-webhook.ts`, `createAdminClient`, `Button`, `action/route.ts`, `[token]/page.tsx`, `account-admin-client.tsx`, `email-dns-validator.ts`, `SupportWidget.tsx`, `financial-advisor/route.ts`, `draft-assistant/route.ts`, `suggest-costs/route.ts`, `checkout/route.ts`, `ai-optimizer.ts`, `Button`?**
  _High betweenness centrality (0.141) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `@types/canvas-confetti`, `@types/node` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `(dashboard)/layout.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06009615384615385 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `(dashboard)/layout.tsx`, `package.json`, `vertical-modules.ts`, `plans-matrix.tsx`, `client-quote-pdf-dialog.tsx`, `industries.ts`, `governance/page.tsx`, `public-site-shell.tsx`, `cn`, `CardContent`, `finance-core.ts`, `rubros-page-client.tsx`, `planes-page-client.tsx`, `home-page-client.tsx`, `client.ts`, `lucide-react`, `Button`, `bank-reconciler.tsx`, `[token]/page.tsx`, `account-admin-client.tsx`, `SupportWidget.tsx`, `cost-metadata.ts`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `(dashboard)/layout.tsx`, `package.json`, `vertical-modules.ts`, `plans-matrix.tsx`, `client-quote-pdf-dialog.tsx`, `industries.ts`, `governance/page.tsx`, `public-site-shell.tsx`, `cn`, `CardContent`, `finance-core.ts`, `rubros-page-client.tsx`, `planes-page-client.tsx`, `home-page-client.tsx`, `use-user.ts`, `use-fx-rates.ts`, `client.ts`, `lucide-react`, `Button`, `bank-reconciler.tsx`, `[token]/page.tsx`, `account-admin-client.tsx`, `SupportWidget.tsx`, `chilean-number.ts`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
# Graph Report - resilient-volta  (2026-12-07)

## Corpus Check
- 286 files · ~403,375 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 2140 nodes · 8964 edges · 88 communities (80 shown, 8 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 23 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `03df82ea`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- FiguraGuideBot.tsx
- package.json
- m5-tier5-hardening.test.mjs
- vertical-modules.ts
- getAuthenticatedContext
- utils.ts
- 01 · Estrategia de Marca & Posicionamiento — FIGURA
- compilerOptions
- dependencies
- IndustryType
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
- useWorkspaceConfig
- inbound-invoice/route.ts
- Button
- suggest-costs/route.ts
- LocalQueryBuilder
- support-agent.ts
- finance-core.ts
- public-site-shell.tsx
- columns.tsx
- local-demo-client.ts
- fixtures.mjs
- m3-account-ai-pdf.test.mjs
- harness.mjs
- admin.ts
- Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile
- extractClientIp
- eslint.config.mjs
- app/layout.tsx
- motion-primitives.tsx
- feature-gate.tsx
- Checklist de Lanzamiento Comercial en Chile — FIGURA ERP
- assertions.mjs
- isSafeDteWebhookUrl
- m6-santiago-date.test.mjs
- database.ts
- 2. Análisis Profundo por Vertical y Especificación de Fórmulas
- constants.ts
- use-user.ts
- saas-hq-storage.ts
- fx-rates.ts
- saas-finance-engine.ts
- autonomous-mailer.ts
- file-validation.ts
- tailwind.config.ts
- next
- next
- keep-alive/route.ts
- m8-autonomous-ops-security.test.mjs
- costs/page.tsx
- resend-webhook.ts
- industry-demo-datasets.ts
- header.tsx
- m13-rubros-ai-regressions.test.mjs
- sii-dte-provider.ts
- audit.ts
- Button
- m5-tier4-quote-regressions.test.mjs
- (dashboard)/layout.tsx
- faq-section.tsx
- account-admin-client.tsx
- email-dns-validator.ts
- SupportWidget.tsx
- planes/page.tsx
- quote-examples/route.ts
- plataforma/page.tsx
- AGENTS.md
- draft-assistant/route.ts
- ai-optimizer.ts
- chilean-number.ts
- formatRutCL

## God Nodes (most connected - your core abstractions)
1. `Button` - 152 edges
2. `cn()` - 132 edges
3. `createAdminClient()` - 111 edges
4. `next` - 109 edges
5. `react` - 99 edges
6. `Badge()` - 99 edges
7. `useWorkspaceConfig()` - 97 edges
8. `formatCLP()` - 93 edges
9. `lucide-react` - 90 edges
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
- `AnimatedProgressBar()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/motion-primitives.tsx → src/lib/utils.ts

## Import Cycles
- 3-file cycle: `src/lib/ai-optimizer.ts -> src/lib/saas-hq-storage.ts -> src/lib/inbound-invoice-processor.ts -> src/lib/ai-optimizer.ts`
- 3-file cycle: `src/lib/cost-metadata.ts -> src/lib/utils.ts -> src/lib/finance-core.ts -> src/lib/cost-metadata.ts`
- 4-file cycle: `src/lib/ai-optimizer.ts -> src/lib/saas-storage.ts -> src/lib/saas-hq-storage.ts -> src/lib/inbound-invoice-processor.ts -> src/lib/ai-optimizer.ts`

## Communities (88 total, 8 thin omitted)

### Community 0 - "FiguraGuideBot.tsx"
Cohesion: 0.18
Nodes (16): framer-motion, computePopoverPosition(), FiguraGuideBot(), FiguraMascot(), MascotMood, FIGURA_TOUR_STORAGE_KEY, FiguraTourContext, FiguraTourContextValue (+8 more)

### Community 1 - "package.json"
Cohesion: 0.12
Nodes (15): name, private, version, autoprefixer, canvas-confetti, clsx, eslint, postcss (+7 more)

### Community 2 - "m5-tier5-hardening.test.mjs"
Cohesion: 0.13
Nodes (9): dynamic, runtime, collectNodes(), __dirname, extractText(), __filename, repoRoot, resolve() (+1 more)

### Community 3 - "vertical-modules.ts"
Cohesion: 0.08
Nodes (35): useVerticalWorkspace(), UseVerticalWorkspaceOptions, WorkspaceSyncStatus, CateringIngredientRow, ConstruccionEdpPartida, ConsultoriaRoleRow, ConsultoriaSuplidoRow, EventosMinuteroCue (+27 more)

### Community 4 - "getAuthenticatedContext"
Cohesion: 0.11
Nodes (47): PATCH(), CreateInvitationSchema, DELETE(), dynamic, GET(), getAuthFlags(), GRANULAR_ONLY_ROLES, POST() (+39 more)

### Community 5 - "utils.ts"
Cohesion: 0.17
Nodes (28): react-dom, EventDetailPage(), AiSuggestionsGrid(), emptySuggestion, GridAction, ConsolidateDialog(), DemoAiChatbotUpsell(), EventItemsTable() (+20 more)

### Community 6 - "01 · Estrategia de Marca & Posicionamiento — FIGURA"
Cohesion: 0.04
Nodes (41): 01 · Estrategia de Marca & Posicionamiento — FIGURA, 1. Génesis del Nombre (Identidad del Fundador), 2. Declaración de Posicionamiento, 3. Territorio de Marca & Arquetipo, 4. Los 9 Verticales Oficiales de FIGURA, 5. Tono de Voz & Reglas Editoriales (Cero "AI Slop"), Lista Negra de Clichés ("AI Slop" Prohibido), Principios de Redacción (+33 more)

### Community 7 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, forceConsistentCasingInFileNames, incremental, isolatedModules, jsx, lib (+11 more)

### Community 8 - "dependencies"
Cohesion: 0.10
Nodes (20): dependencies, canvas-confetti, class-variance-authority, clsx, fflate, framer-motion, @google/genai, jspdf (+12 more)

### Community 9 - "IndustryType"
Cohesion: 0.14
Nodes (19): DemoEntryContent(), DemoEntryRedirectPage(), SAFE_DEMO_DESTINATIONS, VALID_DEMO_PLANS, metadata, RubrosPage(), RubrosPageProps, INDUSTRY_ICONS (+11 more)

### Community 10 - "spreadsheet-io.ts"
Cohesion: 0.24
Nodes (17): buildWorkbookXlsxBytes(), buildWorksheetXml(), columnLettersToIndex(), decodeXmlEntities(), downloadWorkbookXlsx(), escapeXml(), extractXlsxSheets(), indexToColumnLetters() (+9 more)

### Community 12 - "m2-pricing-entitlements.test.mjs"
Cohesion: 0.05
Nodes (35): __dirname, __filename, repoRoot, resolve(), tryResolveFile(), __dirname, __filename, repoRoot (+27 more)

### Community 13 - "companies/route.ts"
Cohesion: 0.17
Nodes (14): BankInfoSchema, CreateCompanySchema, dynamic, EXTRA_STARTER_COSTS, GET(), isAuthorizedSuperAdmin(), POST(), runtime (+6 more)

### Community 18 - "pdf-logo.ts"
Cohesion: 0.23
Nodes (18): blobToDataUrl(), computeContainedLogoBox(), decodeBase64Bytes(), detectDataUrlFormat(), DrawnPdfLogoResult, isBlockedPrivateHostname(), isPrivateOrReservedIpv4(), isSafeLogoDisplayUrl() (+10 more)

### Community 19 - "invitations.ts"
Cohesion: 0.12
Nodes (34): dynamic, GET(), RedeemInviteSchema, runtime, InvitationRow, PendingUsersTableProps, DEMO_USER_EMAIL, adminOrThrow() (+26 more)

### Community 20 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, autoprefixer, eslint, eslint-config-next, playwright-core, postcss, tailwindcss, @types/canvas-confetti (+4 more)

### Community 21 - "sidebar.tsx"
Cohesion: 0.22
Nodes (14): UserRow, FiguraTourProvider(), adminLinks, navLinks, HqSidebarNav(), Sidebar(), SidebarProps, UserSnapshot (+6 more)

### Community 22 - "tier4-scenarios.spec.mjs"
Cohesion: 0.19
Nodes (30): assertChileanFormat(), assertPdfContains(), assertPdfHasBankDetails(), assertPdfHasLogo(), assertPdfOmitsBankDetails(), assertPdfOmitsLogo(), duoGenderRevealText(), makeDuoActivacionCsvBuffer() (+22 more)

### Community 23 - "allowScripts"
Cohesion: 0.33
Nodes (6): allowScripts, core-js, @google/genai, protobufjs, unrs-resolver, wnrs-resolver

### Community 24 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start, test:e2e, test:unit

### Community 25 - "client-quote-pdf-dialog.tsx"
Cohesion: 0.07
Nodes (50): jspdf, dynamic, GET(), isMissingSchemaColumnError(), runtime, EventTreasurySummary, load(), BankReconcilerProps (+42 more)

### Community 26 - "createAdminClient"
Cohesion: 0.09
Nodes (43): CheckoutSchema, dynamic, POST(), runtime, ALLOWED_ROLES, dynamic, POST(), runtime (+35 more)

### Community 27 - "useWorkspaceConfig"
Cohesion: 0.16
Nodes (25): EspecialidadPage(), ReportPage(), ClientCommercialProfile, FrequentClientsBarProps, PdfGenerator(), VerticalWorkspaceShell(), loadPlansAndAddonsOnce(), useWorkspaceConfig() (+17 more)

### Community 28 - "inbound-invoice/route.ts"
Cohesion: 0.16
Nodes (25): AttachmentSchema, decodeAttachmentBuffer(), dynamic, InboundPayloadFieldsSchema, InboundWebhookSchema, isInvoiceAttachment(), POST(), runtime (+17 more)

### Community 29 - "Button"
Cohesion: 0.06
Nodes (163): class-variance-authority, lucide-react, react, recharts, LoginPage(), MfaChallengePage(), PendingPage(), RegisterPage() (+155 more)

### Community 30 - "suggest-costs/route.ts"
Cohesion: 0.30
Nodes (13): buildDeterministicOptimizeFallback(), buildDeterministicSuggestFallback(), extractLinesFromTextFallback(), POST(), resolveStyleProfileForRequest(), runtime, buildAiCacheKey(), filterRelevantCatalog() (+5 more)

### Community 31 - "LocalQueryBuilder"
Cohesion: 0.10
Nodes (4): evaluateSingleCondition(), getColumnValue(), LocalQueryBuilder, matchLikePattern()

### Community 32 - "support-agent.ts"
Cohesion: 0.06
Nodes (61): ActionBodySchema, dynamic, POST(), runtime, dynamic, GET(), POST(), readDailySupportUsed() (+53 more)

### Community 33 - "finance-core.ts"
Cohesion: 0.07
Nodes (51): AnalyticsPage(), CostDistribution, RevenueChart, CashflowChart, TreasuryPage(), TreasuryTab, BankReconciler(), ExpenseDocMode (+43 more)

### Community 34 - "public-site-shell.tsx"
Cohesion: 0.08
Nodes (27): NotFoundPage(), HomePage(), metadata, metadata, PrivacyPage(), SECTIONS, metadata, SECTIONS (+19 more)

### Community 35 - "columns.tsx"
Cohesion: 0.21
Nodes (12): PublicQuoteData, CostColumnOptions, RESOURCE_BADGE_STYLES, ResourceIcon(), AiSuggestionsGridProps, EventItemsTableProps, ExistingProjectSummary, RESOURCE_TYPE_LABELS (+4 more)

### Community 36 - "local-demo-client.ts"
Cohesion: 0.19
Nodes (25): DEMO_MAX_ITEMS, buildInitialDemoDatabase(), enableLocalDemoMode(), getDemoPlanModules(), getLocalDemoConfig(), getLocalDemoStats(), INDUSTRY_DEMO_COMPANIES, loadDb() (+17 more)

### Community 37 - "fixtures.mjs"
Cohesion: 0.12
Nodes (23): fflate, buildAoaXlsxBuffer(), crc32(), CRC_TABLE, duoColegio2DiasText(), duoMatrimonioCyberText(), escapeXml(), indexToColLetters() (+15 more)

### Community 38 - "m3-account-ai-pdf.test.mjs"
Cohesion: 0.17
Nodes (5): __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 39 - "harness.mjs"
Cohesion: 0.09
Nodes (31): Direct Autonomous Execution Directive, ALL_RUBROS, buildChildEnv(), closeTourIfOpen(), computeRutDv(), DEFAULT_PORT, DEMO_CONSENT_KEY, DEMO_STORAGE_KEY (+23 more)

### Community 40 - "admin.ts"
Cohesion: 0.08
Nodes (33): zod, dynamic, isAuthorizedSuperAdmin(), PatchBodySchema, runtime, UpdateAddonSchema, UpdateOrgSubscriptionSchema, UpdatePlanSchema (+25 more)

### Community 41 - "Auditoría de Precios Competitiva — FIGURA ERP Multi-Rubro Chile"
Cohesion: 0.20
Nodes (9): 1. Resumen Ejecutivo, 2. Benchmark Competitivo en Chile (9 Competidores Reales), 3.1 Planes Cerrados (CLP IVA 19% incluido), 3.2 Catálogo Modular *"A tu Medida"* (`custom`), 3.3 Escalera de Ahorro por Paquete (Anti-Canibalización), 3. Arquitectura Definitiva de Precios y Descuentos por Paquete, 4. Unit Economics y Márgenes Proyectados, 5. Política Contractual: CLP Fijo Anual + Renovación por UF Observada (+1 more)

### Community 42 - "extractClientIp"
Cohesion: 0.14
Nodes (21): @supabase/ssr, POST(), dynamic, maskEmail(), POST(), runtime, POST(), dynamic (+13 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.33
Nodes (3): instrumentSerif, metadata, plusJakarta

### Community 46 - "motion-primitives.tsx"
Cohesion: 0.16
Nodes (18): EmpresaPage(), metadata, EmpresaContent(), EmpresaPageClient(), SECURITY_PILLARS, SII_ENGINEERING_SPECS, FaqSection(), HomeContent() (+10 more)

### Community 47 - "feature-gate.tsx"
Cohesion: 0.29
Nodes (9): FeatureLockCardProps, DemoPlanGapFeature, getSectionPlanGapSummary(), NEXT_TIER_MAP, normalizeTier(), resolveSectionKey(), SectionPlanGapSummary, DEFAULT_PLANS (+1 more)

### Community 48 - "Checklist de Lanzamiento Comercial en Chile — FIGURA ERP"
Cohesion: 0.17
Nodes (11): 0. RECORDATORIO PENDIENTE AL CONSTITUIR LA EMPRESA (SpA), 1. Constitución Empresarial y Tributaria (SII), 2. Nota Explícita de Alcance Tributario (F29/RCV vs. Timbraje DTE), 3. Dominio, DNS y URL Pública (`NEXT_PUBLIC_SITE_URL`), 4. Khipu y Cobros Reales (`KHIPU_API_KEY` & `KHIPU_WEBHOOK_SECRET`), 5. Infraestructura Vercel Pro, 6. Base de Datos y Auth Supabase Pro, 7. Google Gemini API (Facturación y Cuotas) (+3 more)

### Community 49 - "assertions.mjs"
Cohesion: 0.47
Nodes (8): columnLettersToIndex(), decodeXmlEntities(), downloadToBuffer(), extractDrawnImagesFromPdf(), inspectDownloadedPdf(), inspectDownloadedXlsx(), parseSharedStringsXml(), parseWorksheetXmlRows()

### Community 50 - "isSafeDteWebhookUrl"
Cohesion: 0.19
Nodes (6): DteProvider, HaulmerDteProvider, isRetryableStatus(), isSafeDteWebhookUrl(), SimpleApiDteProvider, WebhookDteProvider

### Community 51 - "m6-santiago-date.test.mjs"
Cohesion: 0.13
Nodes (15): playwright-core, assert(), assertZeroHorizontalOverflow(), findBrowserExecutable(), PUBLIC_ROUTES, runAudit(), waitForServer(), __dirname (+7 more)

### Community 52 - "database.ts"
Cohesion: 0.12
Nodes (38): ALL_MODULES_ORDER, buildPersuasivePitch(), MODULE_DESCRIPTIONS, PlanDetailModal(), PlanDetailModalProps, getMissingHighlights(), getPlanRoiNudge(), INDUSTRY_ROI_BENCHMARKS (+30 more)

### Community 53 - "2. Análisis Profundo por Vertical y Especificación de Fórmulas"
Cohesion: 0.13
Nodes (14): 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm, 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`), 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`), 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`), 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`), 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`), 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`), 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`) (+6 more)

### Community 54 - "constants.ts"
Cohesion: 0.21
Nodes (13): @supabase/supabase-js, DEMO_MAX_COSTS, DEMO_MAX_EVENTS, DEMO_ORG_SLUG, DEMO_RETENTION_HOURS, AdminSupabase, buildItem(), buildTransaction() (+5 more)

### Community 55 - "use-user.ts"
Cohesion: 0.19
Nodes (21): AUTH_ISOLATED_PREFIXES, BUS_EVENTS, canUseFastLocalDemoSync(), emit(), ensureAuthSubscription(), ensureOrgRealtimeSubscription(), getServerSnapshot(), getSnapshot() (+13 more)

### Community 56 - "saas-hq-storage.ts"
Cohesion: 0.17
Nodes (31): CreateExpenseSchema, DELETE(), dynamic, PATCH(), PatchActionSchema, POST(), runtime, TaxTreatmentEnum (+23 more)

### Community 57 - "fx-rates.ts"
Cohesion: 0.12
Nodes (23): dynamic, GET(), runtime, fetchFxEndpoint(), isValidRatesPayload(), listeners, notifyListeners(), readStoredFx() (+15 more)

### Community 58 - "saas-finance-engine.ts"
Cohesion: 0.17
Nodes (20): OverviewPayload, CHILE_IVA_RATE, buildF29IcsCalendar(), DEFAULT_SAAS_VENDORS, GEMINI_MODEL_RATES_USD_PER_1M, getF29DueDateParts(), SaasAiUsageEntry, SaasAutomationLog (+12 more)

### Community 59 - "autonomous-mailer.ts"
Cohesion: 0.17
Nodes (31): buildDeterministicIdempotencyKey(), dispatchViaResendApi(), downloadAttachmentFromStorage(), EmailAttachmentInput, enqueueEmailRetry(), escapeHtml(), htmlToPlainText(), isRecipientSuppressed() (+23 more)

### Community 60 - "file-validation.ts"
Cohesion: 0.43
Nodes (6): hasOle2MagicBytes(), hasSpreadsheetXmlOrHtmlSignature(), hasZipMagicBytes(), SpreadsheetKind, SpreadsheetValidationResult, validateSpreadsheetMagicBytes()

### Community 61 - "tailwind.config.ts"
Cohesion: 0.50
Nodes (3): tailwindcss, tailwindcss-animate, config

### Community 62 - "next"
Cohesion: 0.08
Nodes (11): next, GET(), ALLOWED_ROLES, dynamic, runtime, dynamic, dynamic, dynamic (+3 more)

### Community 63 - "next"
Cohesion: 0.15
Nodes (21): DELETE(), dynamic, runtime, EMAIL_MFA_COOKIE_NAME, EMAIL_MFA_TTL_SECONDS, fromBase64Url(), getSigningSecret(), importHmacKey() (+13 more)

### Community 64 - "keep-alive/route.ts"
Cohesion: 0.20
Nodes (16): dynamic, GET(), runtime, dynamic, GET(), runtime, isResendConfigured(), cleanupStaleDemoData() (+8 more)

### Community 65 - "m8-autonomous-ops-security.test.mjs"
Cohesion: 0.14
Nodes (6): nextConfig, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 66 - "costs/page.tsx"
Cohesion: 0.12
Nodes (50): CostsPage(), normalizeSpreadsheetHeader(), parseBooleanCell(), parseResourceTypeCell(), CostFormDialog(), CostFormDialogProps, CostsTableProps, buildDuoPresetOverride() (+42 more)

### Community 67 - "resend-webhook.ts"
Cohesion: 0.20
Nodes (13): dynamic, POST(), runtime, decodeSvixSecret(), extractResendRecipients(), ParsedResendSuppressionAction, parseResendWebhookAction(), RESEND_WEBHOOK_MAX_BYTES (+5 more)

### Community 68 - "industry-demo-datasets.ts"
Cohesion: 0.19
Nodes (13): CostResourceType, StaffModality, DemoCostSeed, IndustryStarterCost, buildIndustryDemoDataset(), INDUSTRY_DATASETS, IndustrySeedBlueprint, RawCostSpec (+5 more)

### Community 69 - "header.tsx"
Cohesion: 0.25
Nodes (11): Header(), HeaderProps, DropdownMenu(), DropdownMenuContent(), DropdownMenuContext, DropdownMenuContextType, DropdownMenuItem(), DropdownMenuLabel() (+3 more)

### Community 70 - "m13-rubros-ai-regressions.test.mjs"
Cohesion: 0.18
Nodes (6): typescript, __dirname, __filename, repoRoot, resolve(), tryResolveFile()

### Community 71 - "sii-dte-provider.ts"
Cohesion: 0.11
Nodes (36): ALLOWED_ROLES, authorizeTenantDteAccess(), dynamic, GET(), POST(), runtime, UuidSchema, checkLowCafFolios() (+28 more)

### Community 72 - "audit.ts"
Cohesion: 0.09
Nodes (27): AllowedAuditActionSchema, AllowedAuditEntitySchema, CreateAuditLogSchema, dynamic, runtime, appendLocalDemoAuditLog(), AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS (+19 more)

### Community 73 - "Button"
Cohesion: 0.17
Nodes (29): NewEventPage(), EventsPage(), TrashPage(), FeatureLockCard(), inferRequiredDemoTier(), TIER_VISUAL_META, EventForm(), onSubmit() (+21 more)

### Community 74 - "m5-tier4-quote-regressions.test.mjs"
Cohesion: 0.22
Nodes (7): collectNodes(), __dirname, extractText(), __filename, repoRoot, resolve(), tryResolveFile()

### Community 75 - "(dashboard)/layout.tsx"
Cohesion: 0.40
Nodes (8): DashboardLayout(), FiguraGuideBot, SupportWidget, TierWorkspaceBanner(), Sheet(), SheetHeader(), SheetProps, SheetTitle()

### Community 76 - "faq-section.tsx"
Cohesion: 0.33
Nodes (5): FaqSectionProps, FaqItem, PUBLIC_FAQS, VERTICAL_SPECIALTY_SPOTLIGHTS, VerticalSpecialtySpotlight

### Community 77 - "account-admin-client.tsx"
Cohesion: 0.15
Nodes (24): AccountPage(), AccountAdminClient(), fileTypeIcon(), PRICING_MODE_LABELS, addDemoQuoteExamplesLocal(), deleteDemoQuoteExampleLocal(), DEMO_QUOTE_STYLE_COOKIE, getDemoQuoteExamplesLocal() (+16 more)

### Community 78 - "email-dns-validator.ts"
Cohesion: 0.18
Nodes (15): dynamic, GET(), POST(), runtime, buildRecommendedDnsRecords(), DnsCheckStatus, EmailDnsAuditReport, EmailDnsResolver (+7 more)

### Community 79 - "SupportWidget.tsx"
Cohesion: 0.14
Nodes (18): ChatMessageItem, createSessionUuid(), KhipuCheckState, PendingActionView, QUICK_INTENT_CHIPS, renderFormattedText(), SupportQuotaState, SupportWidget() (+10 more)

### Community 80 - "planes/page.tsx"
Cohesion: 0.40
Nodes (5): dynamic, metadata, PlanesPage(), PlanesPageProps, PlanesPageClient()

### Community 81 - "quote-examples/route.ts"
Cohesion: 0.23
Nodes (17): ALLOWED_EXTENSIONS, buildGeminiStyleExtractor(), canEditOrgExamples(), classifyFileType(), DELETE(), dynamic, extractTextFromUploadedFile(), GET() (+9 more)

### Community 82 - "plataforma/page.tsx"
Cohesion: 0.67
Nodes (3): metadata, PlataformaPage(), PlataformaPageClient()

### Community 84 - "draft-assistant/route.ts"
Cohesion: 0.29
Nodes (14): buildDeterministicDraftFallback(), buildStyleReplySummary(), estimateFallbackCostClp(), extractClpAmountFromLine(), hasUsableStyleProfile(), POST(), resolveStyleProfileForRequest(), runtime (+6 more)

### Community 87 - "ai-optimizer.ts"
Cohesion: 0.11
Nodes (31): @google/genai, buildDeterministicAdvisorFallback(), POST(), runtime, ALLOWED_EXTENSIONS, ALLOWED_TYPES, POST(), runtime (+23 more)

### Community 90 - "chilean-number.ts"
Cohesion: 0.31
Nodes (14): ChileanNumberInputProps, formatForDisplay(), toNumericOrNull(), InputProps, ChileanInputOptions, ChileanInputResolution, clampAndRoundChilean(), formatChileanNumber() (+6 more)

### Community 91 - "formatRutCL"
Cohesion: 0.22
Nodes (17): dynamic, GET(), PUT(), READ_ROLES, runtime, WRITE_ROLES, BillingDocType, extractTaxFieldErrors() (+9 more)

## Knowledge Gaps
- **11 isolated node(s):** `next/core-web-vitals`, `@types/canvas-confetti`, `@types/node`, `@types/react`, `@types/react-dom` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 686 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `FiguraGuideBot.tsx`, `package.json`, `m5-tier5-hardening.test.mjs`, `getAuthenticatedContext`, `utils.ts`, `IndustryType`, `companies/route.ts`, `invitations.ts`, `sidebar.tsx`, `client-quote-pdf-dialog.tsx`, `createAdminClient`, `useWorkspaceConfig`, `inbound-invoice/route.ts`, `Button`, `suggest-costs/route.ts`, `support-agent.ts`, `finance-core.ts`, `public-site-shell.tsx`, `admin.ts`, `extractClientIp`, `app/layout.tsx`, `motion-primitives.tsx`, `database.ts`, `saas-hq-storage.ts`, `fx-rates.ts`, `next`, `keep-alive/route.ts`, `costs/page.tsx`, `resend-webhook.ts`, `header.tsx`, `sii-dte-provider.ts`, `audit.ts`, `Button`, `(dashboard)/layout.tsx`, `account-admin-client.tsx`, `email-dns-validator.ts`, `SupportWidget.tsx`, `planes/page.tsx`, `quote-examples/route.ts`, `plataforma/page.tsx`, `draft-assistant/route.ts`, `ai-optimizer.ts`, `formatRutCL`?**
  _High betweenness centrality (0.120) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals`, `@types/canvas-confetti`, `@types/node` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
- **Why does `createAdminClient()` connect `getAuthenticatedContext` to `companies/route.ts`, `invitations.ts`, `client-quote-pdf-dialog.tsx`, `createAdminClient`, `inbound-invoice/route.ts`, `suggest-costs/route.ts`, `support-agent.ts`, `admin.ts`, `extractClientIp`, `database.ts`, `saas-hq-storage.ts`, `autonomous-mailer.ts`, `next`, `next`, `keep-alive/route.ts`, `m8-autonomous-ops-security.test.mjs`, `resend-webhook.ts`, `sii-dte-provider.ts`, `audit.ts`, `quote-examples/route.ts`, `ai-optimizer.ts`, `formatRutCL`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `m5-tier5-hardening.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Why does `Button` connect `Button` to `FiguraGuideBot.tsx`, `finance-core.ts`, `costs/page.tsx`, `public-site-shell.tsx`, `columns.tsx`, `utils.ts`, `header.tsx`, `Button`, `IndustryType`, `(dashboard)/layout.tsx`, `account-admin-client.tsx`, `motion-primitives.tsx`, `SupportWidget.tsx`, `database.ts`, `sidebar.tsx`, `client-quote-pdf-dialog.tsx`, `useWorkspaceConfig`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `vertical-modules.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08258258258258258 - nodes in this community are weakly interconnected._
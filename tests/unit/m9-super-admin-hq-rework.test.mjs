import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');

function readSource(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
}

test('M9.1 middleware selects organizations(*) on /api/* without hardcoded require_mfa, checks SUPER_ADMIN_EMAIL, and redirects HQ tenant routes to /saas-hq', () => {
  const src = readSource('src/middleware.ts');

  // API profile query must select organizations(*) and not hardcode require_mfa in the select projection
  assert.match(
    src,
    /\.select\('status,\s*role,\s*is_super_admin,\s*organization_id,\s*organizations\(\*\)'\)/,
    'middleware must select organizations(*) on /api/* profile lookup'
  );
  assert.doesNotMatch(
    src,
    /organizations\([^)]*require_mfa[^)]*\)/,
    'middleware must not hardcode require_mfa in organizations(...) select list'
  );

  // apiIsSuper must check SUPER_ADMIN_EMAIL
  assert.match(
    src,
    /const\s+apiIsSuper\s*=[\s\S]*?SUPER_ADMIN_EMAIL/,
    'apiIsSuper must check SUPER_ADMIN_EMAIL'
  );

  // HQ tenant routes (/dashboard, /events, /costs) redirect to /saas-hq when in figura-hq
  assert.match(src, /FIGURA_HQ_ORG_SLUG/, 'middleware must reference FIGURA_HQ_ORG_SLUG');
  assert.match(src, /['"]\/dashboard['"]/, 'middleware HQ tenant redirect list must include /dashboard');
  assert.match(src, /['"]\/events['"]/, 'middleware HQ tenant redirect list must include /events');
  assert.match(src, /['"]\/costs['"]/, 'middleware HQ tenant redirect list must include /costs');
  assert.match(
    src,
    /new URL\('\/saas-hq',\s*request\.url\)/,
    'middleware must redirect HQ tenant routes to /saas-hq'
  );
});

test('M9.2 sidebar renders zero duplicate /governance links and isolates HQ nav from tenant nav', () => {
  const src = readSource('src/components/layout/sidebar.tsx');

  // HQ nav is isolated in HqSidebarNav behind isHqMode ? ... : ...
  assert.match(
    src,
    /isHqMode\s*\?\s*\([\s\S]*?<HqSidebarNav\s*\/>[\s\S]*?\)\s*:\s*\(/,
    'sidebar must isolate HqSidebarNav behind isHqMode ternary'
  );

  // Count literal href="/governance" or href: '/governance' occurrences
  const exactGovHrefMatches = src.match(/href\s*[:=]\s*['"]\/governance['"]/g) || [];
  assert.equal(
    exactGovHrefMatches.length,
    1,
    `expected exactly 1 literal /governance link in sidebar.tsx (inside HqSidebarNav), found ${exactGovHrefMatches.length}`
  );

  // Ensure HqSidebarNav does not include tenant operational routes
  const hqFnMatch = src.match(/function\s+HqSidebarNav\([\s\S]*?\n\}/);
  assert.ok(hqFnMatch, 'HqSidebarNav function must exist');
  const hqFnSrc = hqFnMatch[0];
  assert.doesNotMatch(hqFnSrc, /\/dashboard/, 'HqSidebarNav must not link to /dashboard');
  assert.doesNotMatch(hqFnSrc, /\/events/, 'HqSidebarNav must not link to /events');
  assert.doesNotMatch(hqFnSrc, /\/costs/, 'HqSidebarNav must not link to /costs');
});

test('M9.3 dashboard layout does not mount FiguraGuideBot in isHqMode', () => {
  const src = readSource('src/app/(dashboard)/layout.tsx');

  assert.match(
    src,
    /!isHqMode[\s\S]{0,80}<FiguraGuideBot/,
    'DashboardLayout must gate <FiguraGuideBot /> with !isHqMode'
  );
});

test('M9.4 governance page filters clientCompanies excluding is_demo and figura-hq and surfaces API errors', () => {
  const src = readSource('src/app/(dashboard)/governance/page.tsx');

  // clientCompanies filter excludes is_demo and FIGURA_HQ_ORG_SLUG
  assert.match(
    src,
    /clientCompanies\s*=\s*[\s\S]*?!c\.is_demo\s*&&\s*c\.slug\s*!==\s*FIGURA_HQ_ORG_SLUG/,
    'governance page must filter clientCompanies excluding is_demo and FIGURA_HQ_ORG_SLUG'
  );

  // Surfaces API errors from companiesRes / usersRes instead of swallowing silently
  assert.match(
    src,
    /usersRes\.ok[\s\S]*?else\s*\{[\s\S]*?errorMessages\.push/,
    'governance page must handle !usersRes.ok and surface errors'
  );
  assert.match(
    src,
    /companiesRes\.ok[\s\S]*?else\s*\{[\s\S]*?errorMessages\.push/,
    'governance page must handle !companiesRes.ok and surface errors'
  );
  assert.match(
    src,
    /setFeedback\(\{\s*type:\s*'error'/,
    'governance page must surface API errors via setFeedback({ type: "error", ... })'
  );
});

test('M9.5 saas-hq page only shows Acceso Exclusivo Super Admin when !isSuperAdmin (not on API errors)', () => {
  const src = readSource('src/app/(dashboard)/saas-hq/page.tsx');

  // Access-denied block must be gated strictly on !isSuperAdmin (not on !data)
  assert.match(
    src,
    /if\s*\(\s*!userLoading\s*&&\s*!isSuperAdmin\s*\)\s*\{[\s\S]{0,600}Acceso Exclusivo Super Admin/,
    'saas-hq page must only render Acceso Exclusivo Super Admin when !userLoading && !isSuperAdmin'
  );

  // API/data load failure when isSuperAdmin must show diagnostic retry card
  assert.match(
    src,
    /Reintentar/,
    'saas-hq page must render a Reintentar button on API/load errors for Super Admin'
  );
});

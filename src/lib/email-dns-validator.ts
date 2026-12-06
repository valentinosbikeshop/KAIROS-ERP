import { resolveMx, resolveTxt } from 'node:dns/promises';

const HOSTNAME_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export interface EmailDnsResolver {
  resolveTxt: (hostname: string) => Promise<string[][]>;
  resolveMx: (hostname: string) => Promise<Array<{ exchange: string; priority: number }>>;
}

export interface DnsCheckStatus {
  ok: boolean;
  status: 'pass' | 'warn' | 'fail';
  host: string;
  record: string | null;
  detail: string;
}

export interface RecommendedDnsRecord {
  purpose: string;
  type: 'TXT' | 'MX';
  host: string;
  value: string;
  priority?: number;
}

export interface EmailDnsAuditReport {
  senderEmail: string | null;
  domain: string | null;
  rootDomain: string | null;
  isSandboxDomain: boolean;
  isDedicatedSubdomain: boolean;
  readyForProduction: boolean;
  scorePct: number;
  checks: {
    subdomain: DnsCheckStatus;
    spf: DnsCheckStatus;
    dkim: DnsCheckStatus;
    dmarc: DnsCheckStatus;
    returnPathMx: DnsCheckStatus;
  };
  recommendedRecords: RecommendedDnsRecord[];
}

export function extractEmailAndDomain(fromInput?: string | null): {
  email: string | null;
  domain: string | null;
} {
  const raw = String(fromInput ?? '').trim();
  if (!raw) return { email: null, domain: null };

  const angleMatch = raw.match(/<([^>]+)>/);
  const candidate = (angleMatch ? angleMatch[1] : raw).trim().toLowerCase();

  if (candidate.includes('@')) {
    const atIdx = candidate.lastIndexOf('@');
    const domain = candidate.slice(atIdx + 1).trim();
    if (HOSTNAME_RE.test(domain)) {
      return { email: candidate, domain };
    }
    return { email: null, domain: null };
  }

  if (HOSTNAME_RE.test(candidate)) {
    return { email: null, domain: candidate };
  }

  return { email: null, domain: null };
}

export function inferRootDomain(domain: string): string {
  const parts = domain.toLowerCase().split('.').filter(Boolean);
  if (parts.length <= 2) return domain.toLowerCase();
  // Para dominios .cl / .com / .org el apex suele ser las últimas 2 etiquetas (ej. figura.cl)
  // Salvo SLDs tipo .co.uk / .com.ar (3 etiquetas)
  const secondLast = parts[parts.length - 2];
  const multiLabelTlds = new Set(['co', 'com', 'net', 'org', 'gob', 'edu']);
  if (parts.length >= 3 && multiLabelTlds.has(secondLast) && parts[parts.length - 1].length === 2) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('DNS lookup timeout')), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function safeResolveTxt(
  resolver: EmailDnsResolver,
  host: string
): Promise<string[]> {
  try {
    const chunks = await withTimeout(resolver.resolveTxt(host), 4000);
    return chunks.map((parts) => parts.join(''));
  } catch {
    return [];
  }
}

async function safeResolveMx(
  resolver: EmailDnsResolver,
  host: string
): Promise<Array<{ exchange: string; priority: number }>> {
  try {
    return await withTimeout(resolver.resolveMx(host), 4000);
  } catch {
    return [];
  }
}

export function buildRecommendedDnsRecords(rootOrSubdomain: string): RecommendedDnsRecord[] {
  const root = inferRootDomain(rootOrSubdomain);
  const subdomain =
    rootOrSubdomain !== root && rootOrSubdomain.endsWith(`.${root}`)
      ? rootOrSubdomain
      : `notificaciones.${root}`;

  return [
    {
      purpose: 'SPF Return-Path (Resend / Amazon SES)',
      type: 'TXT',
      host: `send.${subdomain}`,
      value: 'v=spf1 include:amazonses.com ~all',
    },
    {
      purpose: 'Return-Path MX para rebotes (Resend)',
      type: 'MX',
      host: `send.${subdomain}`,
      value: 'feedback-smtp.us-east-1.amazonses.com',
      priority: 10,
    },
    {
      purpose: 'DKIM 2048-bit (copiar clave pública exacta desde panel Resend -> Domains)',
      type: 'TXT',
      host: `resend._domainkey.${subdomain}`,
      value: 'p=<CLAVE_PUBLICA_RSA_2048_BIT_GENERADA_POR_RESEND>',
    },
    {
      purpose: 'DMARC p=quarantine (y migrar a p=reject tras 14 días sin falsos positivos)',
      type: 'TXT',
      host: `_dmarc.${root}`,
      value: `v=DMARC1; p=quarantine; pct=100; adkim=r; aspf=r; rua=mailto:dmarc@${root}`,
    },
  ];
}

export async function validateEmailDomainDns(
  domainOrFrom?: string | null,
  customResolver?: EmailDnsResolver
): Promise<EmailDnsAuditReport> {
  const source =
    domainOrFrom?.trim() ||
    process.env.SAAS_ALERT_FROM_EMAIL?.trim() ||
    '';

  const { email, domain } = extractEmailAndDomain(source);
  const resolver: EmailDnsResolver = customResolver || { resolveTxt, resolveMx };

  if (!domain) {
    const recommended = buildRecommendedDnsRecords('tudominio.cl');
    return {
      senderEmail: email,
      domain: null,
      rootDomain: null,
      isSandboxDomain: false,
      isDedicatedSubdomain: false,
      readyForProduction: false,
      scorePct: 0,
      checks: {
        subdomain: {
          ok: false,
          status: 'fail',
          host: 'SAAS_ALERT_FROM_EMAIL',
          record: null,
          detail: 'Configure SAAS_ALERT_FROM_EMAIL con un subdominio dedicado (ej. notificaciones.tudominio.cl).',
        },
        spf: { ok: false, status: 'fail', host: '-', record: null, detail: 'Sin dominio configurado.' },
        dkim: { ok: false, status: 'fail', host: '-', record: null, detail: 'Sin dominio configurado.' },
        dmarc: { ok: false, status: 'fail', host: '-', record: null, detail: 'Sin dominio configurado.' },
        returnPathMx: { ok: false, status: 'fail', host: '-', record: null, detail: 'Sin dominio configurado.' },
      },
      recommendedRecords: recommended,
    };
  }

  const rootDomain = inferRootDomain(domain);
  const isSandboxDomain = domain === 'resend.dev' || domain.endsWith('.resend.dev');
  const isDedicatedSubdomain = !isSandboxDomain && domain !== rootDomain;
  const recommendedRecords = buildRecommendedDnsRecords(domain);

  if (isSandboxDomain) {
    return {
      senderEmail: email,
      domain,
      rootDomain,
      isSandboxDomain: true,
      isDedicatedSubdomain: false,
      readyForProduction: false,
      scorePct: 0,
      checks: {
        subdomain: {
          ok: false,
          status: 'fail',
          host: domain,
          record: domain,
          detail: 'resend.dev es solo para pruebas internas; use notificaciones.<dominio>.cl en producción.',
        },
        spf: { ok: false, status: 'fail', host: domain, record: null, detail: 'Dominio sandbox sin reputación propia.' },
        dkim: { ok: false, status: 'fail', host: domain, record: null, detail: 'Dominio sandbox sin DKIM propio.' },
        dmarc: { ok: false, status: 'fail', host: domain, record: null, detail: 'Dominio sandbox sin DMARC propio.' },
        returnPathMx: { ok: false, status: 'fail', host: domain, record: null, detail: 'Dominio sandbox.' },
      },
      recommendedRecords,
    };
  }

  const [sendTxt, domainTxt, dkimTxt, dmarcSubTxt, dmarcRootTxt, sendMx] = await Promise.all([
    safeResolveTxt(resolver, `send.${domain}`),
    safeResolveTxt(resolver, domain),
    safeResolveTxt(resolver, `resend._domainkey.${domain}`),
    safeResolveTxt(resolver, `_dmarc.${domain}`),
    domain !== rootDomain ? safeResolveTxt(resolver, `_dmarc.${rootDomain}`) : Promise.resolve([]),
    safeResolveMx(resolver, `send.${domain}`),
  ]);

  const subdomainCheck: DnsCheckStatus = isDedicatedSubdomain
    ? {
        ok: true,
        status: 'pass',
        host: domain,
        record: domain,
        detail: `Subdominio dedicado activo (${domain}) aislando la reputación transaccional de ${rootDomain}.`,
      }
    : {
        ok: false,
        status: 'warn',
        host: domain,
        record: domain,
        detail: `Usa dominio raíz (${domain}). Se recomienda subdominio dedicado notificaciones.${rootDomain}.`,
      };

  const spfHost = sendTxt.some((r) => /v=spf1/i.test(r)) ? `send.${domain}` : domain;
  const spfRecord =
    sendTxt.find((r) => /v=spf1/i.test(r)) ||
    domainTxt.find((r) => /v=spf1/i.test(r)) ||
    null;
  const spfValid = Boolean(spfRecord && /include:(?:amazonses\.com|_spf\.resend\.com)/i.test(spfRecord));
  const spfCheck: DnsCheckStatus = spfValid
    ? {
        ok: true,
        status: 'pass',
        host: spfHost,
        record: spfRecord,
        detail: 'SPF válido autorizando infraestructura de envío Resend/SES.',
      }
    : {
        ok: false,
        status: 'fail',
        host: `send.${domain}`,
        record: spfRecord,
        detail: spfRecord
          ? 'Registro SPF encontrado sin include:amazonses.com.'
          : `Falta registro TXT SPF en send.${domain}.`,
      };

  const dkimRecord = dkimTxt.find((r) => /p=[A-Za-z0-9+/=]+/.test(r)) || null;
  let dkimBytes = 0;
  if (dkimRecord) {
    const pMatch = dkimRecord.match(/p=([A-Za-z0-9+/=]+)/);
    if (pMatch?.[1]) {
      dkimBytes = Buffer.from(pMatch[1], 'base64').length;
    }
  }
  const dkimIs2048 = dkimBytes >= 256;
  const dkimCheck: DnsCheckStatus = dkimIs2048
    ? {
        ok: true,
        status: 'pass',
        host: `resend._domainkey.${domain}`,
        record: `${dkimRecord?.slice(0, 64)}...`,
        detail: `DKIM activo con clave RSA 2048-bit (${dkimBytes} bytes SPKI).`,
      }
    : {
        ok: false,
        status: dkimRecord ? 'warn' : 'fail',
        host: `resend._domainkey.${domain}`,
        record: dkimRecord ? `${dkimRecord.slice(0, 48)}...` : null,
        detail: dkimRecord
          ? `DKIM detectado pero longitud de clave inferior a 2048-bit (${dkimBytes} bytes).`
          : `Falta registro TXT DKIM en resend._domainkey.${domain}.`,
      };

  const dmarcHost = dmarcSubTxt.some((r) => /^v=DMARC1/i.test(r))
    ? `_dmarc.${domain}`
    : `_dmarc.${rootDomain}`;
  const dmarcRecord =
    dmarcSubTxt.find((r) => /^v=DMARC1/i.test(r)) ||
    dmarcRootTxt.find((r) => /^v=DMARC1/i.test(r)) ||
    null;
  const dmarcEnforced = Boolean(dmarcRecord && /\bp=(quarantine|reject)\b/i.test(dmarcRecord));
  const dmarcCheck: DnsCheckStatus = dmarcEnforced
    ? {
        ok: true,
        status: 'pass',
        host: dmarcHost,
        record: dmarcRecord,
        detail: 'Política DMARC activa (quarantine/reject) protegiendo contra suplantación.',
      }
    : {
        ok: false,
        status: dmarcRecord ? 'warn' : 'fail',
        host: dmarcHost,
        record: dmarcRecord,
        detail: dmarcRecord
          ? 'DMARC en p=none (solo monitoreo). Suba a p=quarantine para máxima entregabilidad.'
          : `Falta registro TXT DMARC en ${dmarcHost}.`,
      };

  const mxRecord =
    sendMx.find((m) => /amazonses\.com|resend/i.test(m.exchange)) || sendMx[0] || null;
  const mxValid = Boolean(mxRecord && /amazonses\.com|resend/i.test(mxRecord.exchange));
  const mxCheck: DnsCheckStatus = mxValid
    ? {
        ok: true,
        status: 'pass',
        host: `send.${domain}`,
        record: `${mxRecord?.priority} ${mxRecord?.exchange}`,
        detail: 'Return-Path MX configurado para captura automática de rebotes.',
      }
    : {
        ok: false,
        status: 'fail',
        host: `send.${domain}`,
        record: mxRecord ? `${mxRecord.priority} ${mxRecord.exchange}` : null,
        detail: `Falta MX de retorno en send.${domain} apuntando a feedback-smtp.*.amazonses.com.`,
      };

  const allChecks = [subdomainCheck, spfCheck, dkimCheck, dmarcCheck, mxCheck];
  const passedCount = allChecks.filter((c) => c.ok).length;
  const scorePct = Math.round((passedCount / allChecks.length) * 100);
  const readyForProduction = spfCheck.ok && dkimCheck.ok && dmarcCheck.ok && mxCheck.ok;

  return {
    senderEmail: email,
    domain,
    rootDomain,
    isSandboxDomain: false,
    isDedicatedSubdomain,
    readyForProduction,
    scorePct,
    checks: {
      subdomain: subdomainCheck,
      spf: spfCheck,
      dkim: dkimCheck,
      dmarc: dmarcCheck,
      returnPathMx: mxCheck,
    },
    recommendedRecords,
  };
}

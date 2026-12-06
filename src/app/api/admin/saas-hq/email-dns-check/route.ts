import { NextRequest, NextResponse } from 'next/server';
import { authorizeActiveSuperAdmin } from '@/lib/saas-hq-storage';
import { validateEmailDomainDns } from '@/lib/email-dns-validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!(await authorizeActiveSuperAdmin(req))) {
    return NextResponse.json(
      { error: 'Acceso restringido al Super Administrador de FIGURA.' },
      { status: 403 }
    );
  }

  const domainParam = req.nextUrl.searchParams.get('domain');
  const report = await validateEmailDomainDns(domainParam);
  return NextResponse.json(report);
}

export async function POST(req: NextRequest) {
  if (!(await authorizeActiveSuperAdmin(req))) {
    return NextResponse.json(
      { error: 'Acceso restringido al Super Administrador de FIGURA.' },
      { status: 403 }
    );
  }

  let domainInput: string | null = null;
  try {
    const body = await req.json().catch(() => null);
    if (body && typeof body.domain === 'string') {
      domainInput = body.domain.trim().slice(0, 180);
    }
  } catch {
    // fallback to SAAS_ALERT_FROM_EMAIL
  }

  const report = await validateEmailDomainDns(domainInput);
  return NextResponse.json(report);
}

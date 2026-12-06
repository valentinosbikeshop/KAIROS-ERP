import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_UF_RATE_CLP, DEFAULT_USD_RATE_CLP } from '@/lib/constants';
import { getDailyFxRates, getSantiagoDateString } from '@/lib/fx-rates';
import { getAuthenticatedContext } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const wantsRefresh =
    req.nextUrl.searchParams.get('refresh') === '1' ||
    req.nextUrl.searchParams.get('forceRefresh') === '1';

  let forceRefresh = false;
  if (wantsRefresh) {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = req.headers.get('authorization') || '';
    if (cronSecret && authHeader.startsWith('Bearer ')) {
      const expected = Buffer.from(`Bearer ${cronSecret}`);
      const actual = Buffer.from(authHeader);
      if (expected.length === actual.length && crypto.timingSafeEqual(expected, actual)) {
        forceRefresh = true;
      }
    }
    if (!forceRefresh) {
      const ctx = await getAuthenticatedContext(req);
      if (ctx?.profile?.status === 'active' && (ctx.profile.is_super_admin || ctx.profile.role === 'owner' || ctx.profile.role === 'admin')) {
        forceRefresh = true;
      }
    }
  }

  try {
    const rates = await getDailyFxRates({ forceRefresh });
    return NextResponse.json(rates, {
      status: 200,
      headers: {
        'Cache-Control': forceRefresh
          ? 'no-store'
          : 'public, s-maxage=900, stale-while-revalidate=3600',
      },
    });
  } catch {
    return NextResponse.json(
      {
        ufClp: DEFAULT_UF_RATE_CLP,
        usdClp: DEFAULT_USD_RATE_CLP,
        date: getSantiagoDateString(),
        source: 'default',
        stale: true,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  }
}

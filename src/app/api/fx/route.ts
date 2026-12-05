import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_UF_RATE_CLP, DEFAULT_USD_RATE_CLP } from '@/lib/constants';
import { getDailyFxRates, getSantiagoDateString } from '@/lib/fx-rates';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const forceRefresh =
    req.nextUrl.searchParams.get('refresh') === '1' ||
    req.nextUrl.searchParams.get('forceRefresh') === '1';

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

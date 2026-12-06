import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST() {
  return NextResponse.json(
    {
      error: 'Este endpoint legado fue retirado por seguridad. Reinicia el Sandbox Demo localmente desde /demo.',
    },
    { status: 410 }
  );
}

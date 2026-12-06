import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST() {
  return NextResponse.json(
    {
      error: 'Este endpoint legado fue retirado por seguridad. El Sandbox Demo opera de forma aislada en /demo.',
    },
    { status: 410 }
  );
}

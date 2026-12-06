import type { Metadata } from 'next';
import { fetchPlansAndAddonsServer } from '@/lib/saas-storage';
import { INDUSTRY_BLUEPRINTS } from '@/lib/industries';
import type { IndustryType } from '@/types/database';
import { PlanesPageClient } from '@/components/marketing/planes-page-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Planes en CLP Fijo Anual & Configurador Modular | FIGURA ERP Chile',
  description:
    'Planes claros en pesos chilenos con IVA incluido durante 12 meses (reajuste único anual por UF observada), carrusel comparativo y configurador Arma tu ERP.',
};

interface PlanesPageProps {
  searchParams?: Promise<{ industry?: string }>;
}

export default async function PlanesPage({ searchParams }: PlanesPageProps) {
  const { plans, addons } = await fetchPlansAndAddonsServer();
  const activePlans = plans.filter((p) => p.is_active !== false);
  const activeAddons = addons.filter((a) => a.is_active !== false);

  const resolvedSearch = await searchParams;
  const raw = resolvedSearch?.industry;
  const initialIndustry: IndustryType =
    raw && Object.prototype.hasOwnProperty.call(INDUSTRY_BLUEPRINTS, raw)
      ? (raw as IndustryType)
      : 'eventos_banqueteria';

  return (
    <PlanesPageClient
      initialPlans={activePlans}
      initialAddons={activeAddons}
      initialIndustry={initialIndustry}
    />
  );
}

import type { Metadata } from 'next';
import { INDUSTRY_BLUEPRINTS } from '@/lib/industries';
import type { IndustryType } from '@/types/database';
import { RubrosPageClient } from '@/components/marketing/rubros-page-client';

export const metadata: Metadata = {
  title: '9 Rubros Especializados & Sección /especialidad | FIGURA ERP Chile',
  description:
    'Explore los 5 módulos base universales y la 6ª sección especialista exclusiva (/especialidad) de FIGURA ERP para 9 industrias de proyectos en Chile.',
};

interface RubrosPageProps {
  searchParams?: Promise<{ industry?: string }>;
}

export default async function RubrosPage({ searchParams }: RubrosPageProps) {
  const resolvedSearch = await searchParams;
  const raw = resolvedSearch?.industry;
  const initialIndustry: IndustryType =
    raw && Object.prototype.hasOwnProperty.call(INDUSTRY_BLUEPRINTS, raw)
      ? (raw as IndustryType)
      : 'eventos_banqueteria';

  return <RubrosPageClient initialIndustry={initialIndustry} />;
}

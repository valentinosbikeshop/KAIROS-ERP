import type { Metadata } from 'next';
import { HomePageClient } from '@/components/marketing/home-page-client';

export const metadata: Metadata = {
  title: 'FIGURA ERP | Arquitectura Financiera, Cotizador Ejecutivo & Control SII F29 en Chile',
  description:
    'Plataforma de gestión financiera para 9 rubros de proyectos en Chile: cotizaciones PDF y Portal /q, módulo especialista por industria, margen ex-IVA y proyección F29.',
};

export default function HomePage() {
  return <HomePageClient />;
}

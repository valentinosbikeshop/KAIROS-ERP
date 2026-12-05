import type { Metadata } from 'next';
import { EmpresaPageClient } from '@/components/marketing/empresa-page-client';

export const metadata: Metadata = {
  title: 'Empresa, Seguridad RLS/2FA & Ingeniería Tributaria SII | FIGURA ERP',
  description:
    'Arquitectura institucional de FIGURA ERP en Chile: aislamiento Multi-Tenant PostgreSQL RLS, autenticación 2FA TOTP, soberanía de datos Soft-Lock e ingeniería tributaria SII.',
};

export default function EmpresaPage() {
  return <EmpresaPageClient />;
}

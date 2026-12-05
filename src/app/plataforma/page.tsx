import type { Metadata } from 'next';
import { PlataformaPageClient } from '@/components/marketing/plataforma-page-client';

export const metadata: Metadata = {
  title: 'Plataforma: Cotizador PDF /q, Motor SII F29, IA OCR & RBAC | FIGURA ERP',
  description:
    'Arquitectura técnica de FIGURA ERP: cotizador PDF y Portal /q, consolidación padre/hijo, motor tributario SII (IVA 19%, exento, retención 15,25%, F29), IA OCR y gobernanza RBAC.',
};

export default function PlataformaPage() {
  return <PlataformaPageClient />;
}

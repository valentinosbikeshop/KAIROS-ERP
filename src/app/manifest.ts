import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FIGURA · Arquitectura Financiera & ERP',
    short_name: 'FIGURA',
    description:
      'Plataforma SaaS Multi-Empresa de arquitectura financiera, cotizador IA OCR y control tributario SII F29 en Chile.',
    start_url: '/',
    display: 'standalone',
    background_color: '#06070A',
    theme_color: '#06070A',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/figura-logo.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };
}

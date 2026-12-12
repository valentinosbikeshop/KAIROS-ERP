import type { MetadataRoute } from 'next';
import { resolveCanonicalSiteUrl } from '@/lib/constants';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = resolveCanonicalSiteUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/plataforma', '/rubros', '/planes', '/empresa', '/demo', '/terms', '/privacy'],
        disallow: [
          '/api/',
          '/dashboard',
          '/events',
          '/costs',
          '/treasury',
          '/analytics',
          '/account',
          '/billing',
          '/governance',
          '/saas-hq',
          '/security',
          '/onboarding',
          '/especialidad',
          '/mfa-challenge',
          '/pending',
          '/reset-password',
          '/q/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

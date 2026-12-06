import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://figura-erp.cl').replace(/\/$/, '');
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
          '/q/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

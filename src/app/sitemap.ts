import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://figura-erp.cl').replace(/\/$/, '');
  const now = new Date();
  const routes = [
    '',
    '/plataforma',
    '/rubros',
    '/planes',
    '/empresa',
    '/demo',
    '/terms',
    '/privacy',
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === '' || route === '/planes' ? 'weekly' : 'monthly',
    priority: route === '' ? 1 : route === '/planes' || route === '/plataforma' ? 0.9 : 0.7,
  }));
}

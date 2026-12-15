import type { MetadataRoute } from 'next';
import { POPULAR_ROUTES } from '@/lib/routes';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://nutag-ub.vercel.app';

  const routeUrls: MetadataRoute.Sitemap = POPULAR_ROUTES.map((route) => ({
    url: `${baseUrl}/${route.slug}`,
    lastModified: new Date(),
    changeFrequency: 'hourly',
    priority: 0.8,
  }));

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'always',
      priority: 1,
    },
    ...routeUrls,
  ];
}

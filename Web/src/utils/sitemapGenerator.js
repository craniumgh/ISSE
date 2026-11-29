import { writeFileSync } from 'fs';
import { resolve } from 'path';

/**
 * Generate a dynamic sitemap.xml file for ISSE
 */
export async function generateDynamicSitemap() {
    try {
        const baseUrl = 'https://isse-global.org';
        const currentDate = new Date().toISOString();

        // Static pages for ISSE
        const staticPages = [
            { url: '', priority: '1.0', changefreq: 'daily' },
            { url: '/about-isse', priority: '0.8', changefreq: 'monthly' },
            { url: '/programs', priority: '0.9', changefreq: 'weekly' },
            { url: '/countries', priority: '0.8', changefreq: 'monthly' },
            { url: '/courses', priority: '0.9', changefreq: 'weekly' },
            { url: '/partnerships', priority: '0.8', changefreq: 'monthly' },
            { url: '/research-policy', priority: '0.8', changefreq: 'monthly' },
            { url: '/contact-us', priority: '0.7', changefreq: 'monthly' },
        ];

        const allPages = [...staticPages];

        // Generate XML
        const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allPages
                .map(
                    (page) => `  <url>
    <loc>${baseUrl}${page.url}</loc>
    <lastmod>${currentDate}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`
                )
                .join('\n')}
</urlset>`;

        // Write to public directory
        const sitemapPath = resolve(process.cwd(), 'public', 'sitemap.xml');
        writeFileSync(sitemapPath, sitemapXml, 'utf-8');

        return {
            success: true,
            totalUrls: allPages.length,
            staticPages: staticPages.length,
            blogPages: 0,
            sitemapPath,
        };
    } catch (error) {
        console.error('Error generating sitemap:', error);
        return {
            success: false,
            error: error.message,
            totalUrls: 0,
        };
    }
}

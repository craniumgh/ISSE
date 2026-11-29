#!/usr/bin/env node

// Build script to generate dynamic sitemap
// This script runs during the build process to generate an updated sitemap.xml

import { generateDynamicSitemap } from '../src/utils/sitemapGenerator.js';

async function main() {
    console.log('🚀 Starting dynamic sitemap generation...');

    try {
        const result = await generateDynamicSitemap();

        if (result.success) {
            console.log('✅ Sitemap generated successfully!');
            console.log(`📊 Total URLs: ${result.totalUrls}`);
            console.log(`📄 Static pages: ${result.staticPages}`);
            console.log(`📝 Blog pages: ${result.blogPages}`);
            console.log(`📁 Saved to: ${result.sitemapPath}`);
        } else {
            console.log('⚠️  Sitemap generated with fallback data');
            console.log(`📊 Total URLs: ${result.totalUrls}`);
            console.log(`❌ Error: ${result.error}`);
        }

        process.exit(0);
    } catch (error) {
        console.error('❌ Failed to generate sitemap:', error);
        process.exit(1);
    }
}

// Run the script
main(); 
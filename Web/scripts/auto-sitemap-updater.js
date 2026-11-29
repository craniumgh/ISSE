#!/usr/bin/env node

// Automated Sitemap Updater
// This script can be run as a cron job to automatically update the sitemap
// Usage: node scripts/auto-sitemap-updater.js

import { generateDynamicSitemap } from '../src/utils/sitemapGenerator.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const CONFIG = {
    logFile: path.join(process.cwd(), 'logs', 'sitemap-updates.log'),
    maxRetries: 3,
    retryDelay: 5000, // 5 seconds
    backupSitemap: true
};

// Ensure logs directory exists
const logsDir = path.dirname(CONFIG.logFile);
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

// Logging function
const log = (message, level = 'INFO') => {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${level}] ${message}`;

    console.log(logMessage);

    // Append to log file
    fs.appendFileSync(CONFIG.logFile, logMessage + '\n');
};

// Backup existing sitemap
const backupSitemap = () => {
    try {
        const sitemapPath = path.join(process.cwd(), 'public', 'sitemap.xml');
        const backupPath = path.join(process.cwd(), 'public', `sitemap.backup.${Date.now()}.xml`);

        if (fs.existsSync(sitemapPath)) {
            fs.copyFileSync(sitemapPath, backupPath);
            log(`Sitemap backed up to: ${backupPath}`);
            return backupPath;
        }
    } catch (error) {
        log(`Failed to backup sitemap: ${error.message}`, 'WARN');
    }
    return null;
};

// Clean up old backup files (keep only last 5)
const cleanupOldBackups = () => {
    try {
        const publicDir = path.join(process.cwd(), 'public');
        const files = fs.readdirSync(publicDir);
        const backupFiles = files
            .filter(file => file.startsWith('sitemap.backup.'))
            .map(file => ({
                name: file,
                path: path.join(publicDir, file),
                time: fs.statSync(path.join(publicDir, file)).mtime.getTime()
            }))
            .sort((a, b) => b.time - a.time);

        // Keep only the last 5 backup files
        if (backupFiles.length > 5) {
            const filesToDelete = backupFiles.slice(5);
            filesToDelete.forEach(file => {
                fs.unlinkSync(file.path);
                log(`Deleted old backup: ${file.name}`);
            });
        }
    } catch (error) {
        log(`Failed to cleanup old backups: ${error.message}`, 'WARN');
    }
};

// Main update function with retry logic
const updateSitemap = async (retryCount = 0) => {
    try {
        log(`Starting sitemap update (attempt ${retryCount + 1}/${CONFIG.maxRetries})`);

        // Backup existing sitemap if enabled
        if (CONFIG.backupSitemap) {
            backupSitemap();
        }

        // Generate new sitemap
        const result = await generateDynamicSitemap();

        if (result.success) {
            log(`✅ Sitemap updated successfully!`);
            log(`📊 Total URLs: ${result.totalUrls}`);
            log(`📄 Static pages: ${result.staticPages}`);
            log(`📝 Blog pages: ${result.blogPages}`);
            log(`📁 Saved to: ${result.sitemapPath}`);

            // Clean up old backups
            cleanupOldBackups();

            return result;
        } else {
            throw new Error(result.error || 'Unknown error occurred');
        }

    } catch (error) {
        log(`❌ Sitemap update failed: ${error.message}`, 'ERROR');

        if (retryCount < CONFIG.maxRetries - 1) {
            log(`🔄 Retrying in ${CONFIG.retryDelay / 1000} seconds...`);
            await new Promise(resolve => setTimeout(resolve, CONFIG.retryDelay));
            return updateSitemap(retryCount + 1);
        } else {
            log(`💥 Max retries reached. Sitemap update failed.`, 'ERROR');
            throw error;
        }
    }
};

// Health check function
const healthCheck = () => {
    try {
        const sitemapPath = path.join(process.cwd(), 'public', 'sitemap.xml');

        if (!fs.existsSync(sitemapPath)) {
            log('❌ Sitemap file not found', 'ERROR');
            return false;
        }

        const stats = fs.statSync(sitemapPath);
        const fileSize = stats.size;
        const lastModified = stats.mtime;
        const hoursSinceUpdate = (Date.now() - lastModified.getTime()) / (1000 * 60 * 60);

        log(`📊 Sitemap health check:`);
        log(`   - File size: ${fileSize} bytes`);
        log(`   - Last modified: ${lastModified.toISOString()}`);
        log(`   - Hours since update: ${hoursSinceUpdate.toFixed(2)}`);

        if (fileSize === 0) {
            log('❌ Sitemap file is empty', 'ERROR');
            return false;
        }

        if (hoursSinceUpdate > 24) {
            log('⚠️  Sitemap is older than 24 hours', 'WARN');
        }

        return true;
    } catch (error) {
        log(`❌ Health check failed: ${error.message}`, 'ERROR');
        return false;
    }
};

// Main execution
const main = async () => {
    const startTime = Date.now();

    log('🚀 Starting automated sitemap update process');
    log(`📅 Started at: ${new Date().toISOString()}`);

    try {
        // Perform health check first
        log('🔍 Performing health check...');
        const isHealthy = healthCheck();

        if (!isHealthy) {
            log('⚠️  Health check failed, proceeding with update anyway');
        }

        // Update sitemap
        const result = await updateSitemap();

        // Final health check
        log('🔍 Performing final health check...');
        const finalHealth = healthCheck();

        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        log(`✅ Sitemap update process completed in ${duration} seconds`);

        if (finalHealth) {
            log('🎉 All checks passed! Sitemap is ready for use.');
        } else {
            log('⚠️  Final health check failed, but update completed', 'WARN');
        }

        process.exit(0);

    } catch (error) {
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        log(`💥 Sitemap update process failed after ${duration} seconds`, 'ERROR');
        log(`Error details: ${error.message}`, 'ERROR');
        process.exit(1);
    }
};

// Handle command line arguments
const args = process.argv.slice(2);
if (args.includes('--health-check')) {
    log('🔍 Running health check only...');
    const isHealthy = healthCheck();
    process.exit(isHealthy ? 0 : 1);
} else if (args.includes('--help')) {
    console.log(`
Automated Sitemap Updater

Usage:
  node scripts/auto-sitemap-updater.js [options]

Options:
  --health-check    Run health check only
  --help           Show this help message

Examples:
  node scripts/auto-sitemap-updater.js
  node scripts/auto-sitemap-updater.js --health-check

Cron job example (update every 6 hours):
  0 */6 * * * cd /path/to/your/project && node scripts/auto-sitemap-updater.js

Logs are saved to: logs/sitemap-updates.log
    `);
    process.exit(0);
} else {
    main();
} 
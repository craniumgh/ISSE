import db from '../config/db.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigration(migrationFile) {
    try {
        console.log(`\n📝 Running migration: ${migrationFile}`);

        const migrationPath = path.join(__dirname, '..', 'migrations', migrationFile);
        if (!fs.existsSync(migrationPath)) {
            console.log(`⚠️ Migration file not found, skipping: ${migrationFile}`);
            return;
        }

        const sql = fs.readFileSync(migrationPath, 'utf8');

        // Split by semicolons and filter out empty statements
        const statements = sql
            .split(';')
            .map(s => s.trim())
            .filter(s => s.length > 0 && !s.startsWith('--'));

        for (const statement of statements) {
            if (!statement) continue;
            try {
                await db.query(statement);
            } catch (err) {
                // Ignore safe errors (duplicate columns, table exists, duplicate indexes/keys)
                const ignorableCodes = [
                    'ER_DUP_FIELDNAME',
                    'ER_TABLE_EXISTS_ERROR',
                    'ER_DUP_KEYNAME',
                    'ER_FK_DUP_NAME',
                    'ER_CANT_DROP_FIELD_OR_KEY',
                    1060, 1050, 1061, 1091, 1826
                ];
                if (ignorableCodes.includes(err.code) || ignorableCodes.includes(err.errno)) {
                    console.log(`   ℹ️ [Ignored Safe Error]: ${err.sqlMessage || err.message}`);
                } else {
                    throw err;
                }
            }
        }

        console.log(`✅ Migration completed: ${migrationFile}`);
    } catch (error) {
        console.error(`❌ Migration failed: ${migrationFile}`);
        console.error(error);
        throw error;
    }
}

async function renameTableIfPresent(oldTableName, newTableName) {
    const [legacyTable] = await db.query(
        "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? LIMIT 1",
        [oldTableName]
    );
    const [newTable] = await db.query(
        "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? LIMIT 1",
        [newTableName]
    );

    if (!legacyTable || newTable) return;

    await db.query(`RENAME TABLE \`${oldTableName}\` TO \`${newTableName}\``);
    console.log(`   Renamed ${oldTableName} -> ${newTableName}`);
}

async function runCoreTerminologyTableRenames() {
    console.log("\nRunning core Client/Yaar table renames");
    await renameTableIfPresent("tbl_employer", "tbl_clients");
    await renameTableIfPresent("tbl_freelancers", "tbl_yaars");
    await renameTableIfPresent("tbl_freelancer_categories", "tbl_yaar_categories");
    await renameTableIfPresent("tbl_customer_wallets", "tbl_client_wallets");
    await renameTableIfPresent("tbl_customer_wallet_transactions", "tbl_client_wallet_transactions");
    await renameTableIfPresent("tbl_customer_refund_requests", "tbl_client_refund_requests");
}

async function main() {
    try {
        console.log('🚀 Starting database migrations...\n');

        await runCoreTerminologyTableRenames();
        await runMigration('create_admin_table.sql');
        await runMigration('create_audit_tables.sql');
        await runMigration('create_settings_table.sql');
        await runMigration('support_chat.sql');
        await runMigration('create_invoices_table.sql');
        await runMigration('add_admin_token_hash.sql');
        await runMigration('add_permissions_to_admin.sql');
        await runMigration('add_verification_attempts.sql');
        await runMigration('add_category_hierarchy.sql');
        await runMigration('rename_expert_codes_from_f_to_e.sql');

        console.log('\n✅ All migrations completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('\n❌ Migration process failed:', error);
        process.exit(1);
    }
}

main();

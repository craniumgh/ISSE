import db from '../config/db.js';

async function listCategories() {
  const categories = await db.query(
    "SELECT _id, name, slug, parentId, priority, status FROM tbl_categories WHERE parentId IS NULL AND status <> 'deleted' ORDER BY priority ASC, name ASC"
  );
  console.log('--- ALL ROOT CATEGORIES ---');
  console.table(categories);
  process.exit(0);
}

listCategories().catch(console.error);

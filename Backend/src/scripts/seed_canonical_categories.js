import db from '../config/db.js';
import crypto from 'crypto';
import { deleteCacheByPrefix } from '../utils/cacheService.js';

const generateId = () => crypto.randomBytes(12).toString('hex');

const canonicalTaxonomy = [
  {
    rank: 1,
    name: 'Explore',
    slug: 'explore',
    priorityType: 'Hero',
    priority: 1,
    image: '/uploads/categories/explore.jpg',
    description: 'City Tour, City Walk, Local Places, Hidden Gems, Heritage, Museums & Photo Walks',
    subCategories: [
      { name: 'City Tour', slug: 'city-tour' },
      { name: 'City Walk', slug: 'city-walk' },
      { name: 'Local Places', slug: 'local-places' },
      { name: 'Hidden Gems', slug: 'hidden-gems' },
      { name: 'Heritage', slug: 'heritage' },
      { name: 'Museums', slug: 'museums' },
      { name: 'Photo Walks', slug: 'photo-walks' },
    ]
  },
  {
    rank: 2,
    name: 'Food & Dinner',
    slug: 'food-dinner',
    priorityType: 'Hero',
    priority: 2,
    image: '/uploads/categories/food-dinner.jpg',
    description: 'Dining Out, Food Walk, Café/Hangout, Street Food, Fine Dining & Brunch',
    subCategories: [
      { name: 'Dining Out', slug: 'dining-out' },
      { name: 'Food Walk', slug: 'food-walk' },
      { name: 'Café/Hangout', slug: 'cafe-hangout' },
      { name: 'Street Food', slug: 'street-food' },
      { name: 'Fine Dining', slug: 'fine-dining' },
      { name: 'Brunch', slug: 'brunch' },
    ]
  },
  {
    rank: 3,
    name: 'Sports',
    slug: 'sports',
    priorityType: 'Hero',
    priority: 3,
    image: '/uploads/categories/sports.jpg',
    description: 'Badminton, Cricket, Football, Fitness & Gym, Running, Tennis & Cycling',
    subCategories: [
      { name: 'Badminton', slug: 'badminton' },
      { name: 'Cricket', slug: 'cricket' },
      { name: 'Football', slug: 'football' },
      { name: 'Fitness & Gym', slug: 'fitness-gym' },
      { name: 'Running', slug: 'running' },
      { name: 'Tennis', slug: 'tennis' },
      { name: 'Cycling', slug: 'cycling' },
    ]
  },
  {
    rank: 4,
    name: 'Shopping',
    slug: 'shopping',
    priorityType: 'Hero',
    priority: 4,
    image: '/uploads/categories/shopping.jpg',
    description: 'Shopping Assistance, Mall Shopping, Local Street Markets, Fashion & Styling',
    subCategories: [
      { name: 'Shopping Assistance', slug: 'shopping-assistance' },
      { name: 'Mall Shopping', slug: 'mall-shopping' },
      { name: 'Local Markets', slug: 'local-markets' },
      { name: 'Fashion & Styling', slug: 'fashion-styling' },
      { name: 'Thrift & Flea Markets', slug: 'thrift-flea-markets' },
    ]
  },
  {
    rank: 5,
    name: 'Movies',
    slug: 'movies',
    priorityType: 'Core',
    priority: 5,
    image: '/uploads/categories/movies.jpg',
    description: 'Cinema & Theater, Movie Companion, Film Plans & Film Festivals',
    subCategories: [
      { name: 'Cinema & Theater', slug: 'cinema-theater' },
      { name: 'Movie Companion', slug: 'movie-companion' },
      { name: 'Film Plans', slug: 'film-plans' },
      { name: 'Film Festivals', slug: 'film-festivals' },
    ]
  },
  {
    rank: 6,
    name: 'Gaming & Play',
    slug: 'gaming-play',
    priorityType: 'Core',
    priority: 6,
    image: '/uploads/categories/gaming-play.jpg',
    description: 'Board Games, Gaming & Esports, Pool & Snooker, Bowling, Arcade & VR',
    subCategories: [
      { name: 'Board Games', slug: 'board-games' },
      { name: 'Gaming & Esports', slug: 'gaming-esports' },
      { name: 'Pool & Snooker', slug: 'pool-snooker' },
      { name: 'Bowling', slug: 'bowling' },
      { name: 'Arcade & VR', slug: 'arcade-vr' },
    ]
  },
  {
    rank: 7,
    name: 'Events',
    slug: 'events',
    priorityType: 'Core',
    priority: 7,
    image: '/uploads/categories/events.jpg',
    description: 'Concerts & Live Music, Exhibitions & Art, Festivals & Fairs, Parties, Local Events',
    subCategories: [
      { name: 'Concerts & Live Music', slug: 'concerts-live-music' },
      { name: 'Exhibitions & Art', slug: 'exhibitions-art' },
      { name: 'Festivals & Fairs', slug: 'festivals-fairs' },
      { name: 'Parties & Socials', slug: 'parties-socials' },
      { name: 'Local Events', slug: 'local-events' },
    ]
  },
  {
    rank: 8,
    name: 'Coffee & Conversation',
    slug: 'coffee-conversation',
    priorityType: 'Core / carefully positioned',
    priority: 8,
    image: '/uploads/categories/coffee-conversation.jpg',
    description: 'Coffee Meet, Casual Conversation, Catch-up, Workspace Work & Chat, Book Reading',
    subCategories: [
      { name: 'Coffee Meet', slug: 'coffee-meet' },
      { name: 'Casual Conversation', slug: 'casual-conversation' },
      { name: 'Catch-up', slug: 'catch-up' },
      { name: 'Workspace Work & Chat', slug: 'workspace-work-chat' },
      { name: 'Book Reading & Discussion', slug: 'book-reading-discussion' },
    ]
  }
];

async function seedCanonicalTaxonomy() {
  console.log('🚀 Starting Clean Canonical Taxonomy Re-Seed...');
  
  const retainedParentIds = new Set();
  const retainedSubIds = new Set();

  for (const hero of canonicalTaxonomy) {
    // Check if category exists by slug or name
    let existing = await db.query(
      "SELECT _id FROM tbl_categories WHERE slug = ? OR name = ? OR (parentId IS NULL AND name LIKE ?)",
      [hero.slug, hero.name, `%${hero.name.split(' ')[0]}%`]
    );

    let parentId;
    if (existing.length > 0) {
      parentId = existing[0]._id;
      await db.query(
        "UPDATE tbl_categories SET name = ?, slug = ?, description = ?, image = ?, priority = ?, status = 'active', updated_at = NOW() WHERE _id = ?",
        [hero.name, hero.slug, hero.description, hero.image, hero.priority, parentId]
      );
      console.log(`✅ [Rank ${hero.rank}] Updated Parent Category: ${hero.name} (${parentId})`);
    } else {
      parentId = generateId();
      await db.query(
        "INSERT INTO tbl_categories (_id, name, slug, description, image, priority, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'active', NOW(), NOW())",
        [parentId, hero.name, hero.slug, hero.description, hero.image, hero.priority]
      );
      console.log(`✨ [Rank ${hero.rank}] Created Parent Category: ${hero.name} (${parentId})`);
    }

    retainedParentIds.add(parentId);

    // Insert / Update Sub-categories
    let subPriority = 1;
    for (const sub of hero.subCategories) {
      const existingSub = await db.query(
        "SELECT _id FROM tbl_categories WHERE (slug = ? OR name = ?) AND parentId = ?",
        [sub.slug, sub.name, parentId]
      );

      let subId;
      if (existingSub.length > 0) {
        subId = existingSub[0]._id;
        await db.query(
          "UPDATE tbl_categories SET name = ?, slug = ?, priority = ?, image = ?, status = 'active', updated_at = NOW() WHERE _id = ?",
          [sub.name, sub.slug, subPriority, hero.image, subId]
        );
      } else {
        subId = generateId();
        await db.query(
          "INSERT INTO tbl_categories (_id, name, slug, description, image, parentId, priority, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', NOW(), NOW())",
          [subId, sub.name, sub.slug, `${sub.name} in ${hero.name}`, hero.image, parentId, subPriority]
        );
      }
      retainedSubIds.add(subId);
      subPriority++;
    }
  }

  // Remove / delete legacy orphaned categories that don't belong to the canonical 8
  const parentIdArray = Array.from(retainedParentIds);
  const subIdArray = Array.from(retainedSubIds);
  const allRetainedIds = [...parentIdArray, ...subIdArray];

  const placeholders = allRetainedIds.map(() => '?').join(',');
  const deleteResult = await db.query(
    `DELETE FROM tbl_categories WHERE _id NOT IN (${placeholders})`,
    allRetainedIds
  );
  console.log(`🧹 Removed ${deleteResult?.affectedRows || 0} legacy/obsolete categories from tbl_categories.`);

  // Verify and reassign active yaars in tbl_yaar_categories to canonical categories
  const yaars = await db.query("SELECT _id FROM tbl_yaars WHERE status <> 'deleted'");
  const parentIds = Array.from(retainedParentIds);
  
  for (let i = 0; i < yaars.length; i++) {
    const yaar = yaars[i];
    const catId = parentIds[i % parentIds.length];
    
    // Check if yaar category relation exists
    const existingRel = await db.query(
      "SELECT id FROM tbl_yaar_categories WHERE freelancerId = ? AND categoryId IN (" + parentIds.map(() => '?').join(',') + ")",
      [yaar._id, ...parentIds]
    );

    if (existingRel.length === 0) {
      await db.query(
        "INSERT INTO tbl_yaar_categories (freelancerId, categoryId, created_at) VALUES (?, ?, NOW())",
        [yaar._id, catId]
      );
    }
  }

  // Clean any invalid tbl_yaar_categories references
  await db.query(
    `DELETE FROM tbl_yaar_categories WHERE categoryId NOT IN (${placeholders})`,
    allRetainedIds
  );

  // Clear category caches
  try {
    deleteCacheByPrefix('category:');
  } catch (e) {
    // ignore
  }

  const totalHeroes = await db.query("SELECT COUNT(*) as cnt FROM tbl_categories WHERE parentId IS NULL AND status = 'active'");
  const totalSubs = await db.query("SELECT COUNT(*) as cnt FROM tbl_categories WHERE parentId IS NOT NULL AND status = 'active'");
  console.log(`\n🎉 Taxonomy Seed Complete!`);
  console.log(`• Top-Level Parent Categories: ${totalHeroes[0]?.cnt || 0}`);
  console.log(`• Child Subcategories: ${totalSubs[0]?.cnt || 0}`);

  const rows = await db.query("SELECT priority, name, slug, image FROM tbl_categories WHERE parentId IS NULL ORDER BY priority ASC");
  console.log("\n--- Active Canonical Categories ---");
  console.table(rows);
  
  process.exit(0);
}

seedCanonicalTaxonomy().catch(err => {
  console.error('❌ Failed to seed canonical taxonomy:', err);
  process.exit(1);
});

import { getDb } from '../src/db/index.js';

async function migrate() {
    console.log("🛠  Migrating Database for Business Scraper...");
    const db = await getDb();

    try {
        await db.exec(`
            CREATE TABLE IF NOT EXISTS business_leads (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT,
                url TEXT UNIQUE,
                phone TEXT,
                whatsapp TEXT,
                email TEXT,
                address TEXT,
                location TEXT,
                niche TEXT,
                source_query TEXT,
                status TEXT DEFAULT 'new',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log("✅ Table 'business_leads' created successfully.");
    } catch (e) {
        console.error("❌ Migration failed:", e.message);
    }
}

migrate();

import { getDb } from '../src/db/index.js';

async function migrate() {
    console.log("🛠  Migrating Database...");
    const db = await getDb();

    try {
        await db.exec(`ALTER TABLE leads ADD COLUMN interaction_status TEXT DEFAULT 'Not Sent'`);
        console.log("✅ Column 'interaction_status' added successfully.");
    } catch (e) {
        if (e.message.includes('duplicate column')) {
            console.log("ℹ️  Column 'interaction_status' already exists.");
        } else {
            console.error("❌ Migration failed:", e.message);
        }
    }
}

migrate();

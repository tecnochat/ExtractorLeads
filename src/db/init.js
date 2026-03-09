import { getDb } from './index.js';
import { SCHEMA } from './schema.js';

async function initDb() {
    console.log("🛠  Initializing SQLite Database...");
    const db = await getDb();

    // Split schema by semicolon to run multiple statements
    const statements = SCHEMA.split(';').filter(s => s.trim() !== '');

    for (const stmt of statements) {
        await db.exec(stmt);
    }

    console.log("✅ Database initialized (Tables: leads, search_history).");
}

initDb().catch(console.error);

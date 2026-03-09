import fs from 'fs';
import path from 'path';
import { getDb } from '../src/db/index.js';

const DATA_DIR = path.join(process.cwd(), 'data');
const PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');
const HISTORY_FILE = path.join(DATA_DIR, 'search_history.json');

async function migrate() {
    console.log("📦 Starting Migration: JSON -> SQLite");
    const db = await getDb();

    // 1. Migrate History
    if (fs.existsSync(HISTORY_FILE)) {
        const history = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
        console.log(`   - Found ${history.length} history items.`);

        const stmt = await db.prepare('INSERT OR IGNORE INTO search_history (query) VALUES (?)');

        let count = 0;
        for (const q of history) {
            await stmt.run(q);
            count++;
        }
        await stmt.finalize();
        console.log(`   ✅ Imported ${count} queries into 'search_history'.`);
    }

    // 2. Migrate Profiles
    if (fs.existsSync(PROFILES_FILE)) {
        const profiles = JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf8'));
        console.log(`   - Found ${profiles.length} profiles.`);

        // Basic Niche/Location extractor from query if needed, 
        // but for now we store raw data. 
        // We will try to infer niche/location from query string since json didn't have it explicitly separate often.
        // Query format example: 'site:linkedin.com/in/ "Clinicas Odontologicas" Director Madrid'

        const stmt = await db.prepare(`
            INSERT OR IGNORE INTO leads (name, title, url, query, niche, location) 
            VALUES (?, ?, ?, ?, ?, ?)
        `);

        let count = 0;
        for (const p of profiles) {
            // Attempt to parse query for metadata
            let niche = "Unknown";
            let location = "Unknown";

            if (p.query) {
                // simple heuristic: query string usually contains "Niche" Title Location
                // This is loose, but better than nothing for legacy data.
                // Regex to find content in quotes
                const quoteMatch = p.query.match(/"([^"]+)"/);
                if (quoteMatch) niche = quoteMatch[1];

                // Location is usually the last word or two, but it's hard to be precise without the original arrays.
                // We'll leave location vague or parse from end of string.
                const parts = p.query.split(' ');
                location = parts[parts.length - 1];
            }

            await stmt.run(p.name, p.title, p.url, p.query, niche, location);
            count++;
        }
        await stmt.finalize();
        console.log(`   ✅ Imported ${count} profiles into 'leads'.`);
    }

    console.log("🎉 Migration Complete.");
}

// Ensure DB is init first
import '../src/db/init.js'; // This runs init then we wait a bit
setTimeout(migrate, 1000);

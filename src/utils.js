import fs from 'fs';
import path from 'path';
import { createObjectCsvWriter } from 'csv-writer';
import { getDb } from './db/index.js';

const DATA_DIR = path.join(process.cwd(), 'data');
const CSV_FILE = path.join(DATA_DIR, 'profiles_export.csv');

// Load Data from SQLite
export async function loadDatabase() {
    const db = await getDb();

    // Get History strings
    const historyRows = await db.all('SELECT query FROM search_history');
    const history = historyRows.map(row => row.query);

    // Get Profiles count (no need to load all into memory)
    const countRow = await db.get('SELECT COUNT(*) as count FROM leads');

    return {
        history,
        profilesCount: countRow.count
    };
}

// Save data to SQLite
export async function saveDatabase(executedQueries, newProfiles) {
    const db = await getDb();

    // 1. Save History
    if (executedQueries.length > 0) {
        const stmt = await db.prepare('INSERT OR IGNORE INTO search_history (query) VALUES (?)');
        for (const q of executedQueries) {
            await stmt.run(q);
        }
        await stmt.finalize();
    }

    // 2. Save New Profiles
    let countNew = 0;
    if (newProfiles.length > 0) {
        const stmt = await db.prepare(`
            INSERT OR IGNORE INTO leads (name, title, url, query, niche, location, interaction_status) 
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        for (const p of newProfiles) {
            // Attempt to extract Niche/Location from query if not provided
            let niche = "Unknown";
            let location = "Unknown";

            if (p.query) {
                const quoteMatch = p.query.match(/"([^"]+)"/);
                if (quoteMatch) niche = quoteMatch[1];
                const parts = p.query.split(' ');
                location = parts[parts.length - 1];
            }

            const result = await stmt.run(p.name, p.title, p.url, p.query, niche, location, 'Conectar');
            if (result.changes > 0) countNew++;
        }
        await stmt.finalize();
    }

    console.log(`💾 DB Update: ${executedQueries.length} queries history, +${countNew} new leads.`);

    // 3. Export to CSV (Fetch all from DB)
    await exportToCSV();
}

async function exportToCSV() {
    const db = await getDb();
    const leads = await db.all('SELECT name, title, url, query, niche, location FROM leads');

    const csvWriter = createObjectCsvWriter({
        path: CSV_FILE,
        header: [
            { id: 'name', title: 'NAME' },
            { id: 'title', title: 'TITLE' },
            { id: 'url', title: 'LINKEDIN_URL' },
            { id: 'niche', title: 'NICHE' },
            { id: 'location', title: 'LOCATION' },
            { id: 'query', title: 'SOURCE_QUERY' }
        ]
    });

    try {
        await csvWriter.writeRecords(leads);
        console.log(`✅ CSV Exported: ${leads.length} records.`);
    } catch (e) {
        console.error("⚠️ Failed to export CSV (file busy?)", e.message);
    }
}

export function generateQueries(config) {
    const queries = [];

    // Support both single niche (legacy) and array of niches
    const niches = config.niches || [config.niche];

    niches.forEach(niche => {
        config.jobTitles.forEach(title => {
            config.locations.forEach(loc => {
                // Build: site:linkedin.com/in/ "Clinica" CEO Madrid
                const q = `${config.site} ${niche} ${title} ${loc}`;
                queries.push(q);
            });
        });
    });

    return queries;
}

export const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export const randomDelay = (min, max) => {
    return delay(Math.floor(Math.random() * (max - min + 1)) + min);
};

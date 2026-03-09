import fs from 'fs';
import path from 'path';
import { createObjectCsvWriter } from 'csv-writer';

const DATA_DIR = path.join(process.cwd(), 'data');
const RESULTS_FILE = path.join(DATA_DIR, 'profiles.json');
const CSV_FILE = path.join(DATA_DIR, 'profiles_export.csv');

async function cleanData() {
    console.log("🧹 Starting database cleanup...");

    if (!fs.existsSync(RESULTS_FILE)) {
        console.log("❌ No database found.");
        return;
    }

    // 1. Load Data
    const profiles = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));
    const initialCount = profiles.length;

    // 2. Filter Bad URLs
    const cleanProfiles = profiles.filter(p => {
        const url = p.url.toLowerCase();
        // Remove if it is a google search link or not a linkedin link
        if (url.includes('google.com')) return false;
        if (url.includes('/search?')) return false;
        if (!url.includes('linkedin.com/in/')) return false;

        return true;
    });

    const removedCount = initialCount - cleanProfiles.length;

    // 3. Save JSON
    fs.writeFileSync(RESULTS_FILE, JSON.stringify(cleanProfiles, null, 2));

    // 4. Regenerate CSV
    const csvWriter = createObjectCsvWriter({
        path: CSV_FILE,
        header: [
            { id: 'name', title: 'NAME' },
            { id: 'title', title: 'TITLE' },
            { id: 'url', title: 'LINKEDIN_URL' },
            { id: 'query', title: 'SOURCE_QUERY' }
        ]
    });

    await csvWriter.writeRecords(cleanProfiles);

    console.log(`✅ Cleanup Complete.`);
    console.log(`   - URLs Removed: ${removedCount}`);
    console.log(`   - Remaining Profiles: ${cleanProfiles.length}`);
}

cleanData();

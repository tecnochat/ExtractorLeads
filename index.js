import { generateQueries } from './src/utils.js';
import { loadDatabase, saveDatabase } from './src/utils.js';
import { runBatch } from './src/scraper.js';
import { CONFIG } from './src/config.js';

async function main() {
    console.log("🚀 Starting LinkedIn Zero-Cost Scraper (SQLite Edition)...");

    // 1. Data Prep
    const { history, profilesCount } = await loadDatabase();
    const allQueries = generateQueries(CONFIG);

    console.log(`📊 Stats: ${profilesCount} Profiles in DB | ${history.length}/${allQueries.length} Queries Completed`);

    // 2. Filter Pending Queries
    // Queries are strings, so simple includes check works fast enough for history < 100k
    // For massive scale, might need Set but Array.includes is fine for now.
    const historySet = new Set(history);
    const pendingQueries = allQueries.filter(q => !historySet.has(q));

    if (pendingQueries.length === 0) {
        console.log("✅ All searches completed! No new queries to run.");
        return;
    }

    console.log(`🎯 Target: Running next ${CONFIG.settings.batchSize} of ${pendingQueries.length} pending queries.`);

    // 3. Run Batch
    const { profiles: newProfiles, lastIndex } = await runBatch(pendingQueries);

    // 4. Save Data
    const executedQueries = pendingQueries.slice(0, lastIndex).map(q => q);

    await saveDatabase(executedQueries, newProfiles);

    console.log("✅ Session Done.");
}

main();

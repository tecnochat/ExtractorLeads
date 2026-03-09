import { getDb } from './src/db/index.js';

(async () => {
    try {
        const db = await getDb();
        const rows = await db.all('SELECT * FROM business_leads');
        console.log(`Total Business Leads: ${rows.length}`);
        if (rows.length > 0) {
            console.log('Last 5 leads:');
            console.log(rows.slice(-5));
        }
    } catch (e) {
        console.error(e);
    }
})();

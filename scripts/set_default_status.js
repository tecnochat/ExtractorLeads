import { getDb } from '../src/db/index.js';

async function updateDefaults() {
    console.log("🛠  Updating Status Defaults...");
    const db = await getDb();

    try {
        // Update NULLs, 'Not Sent', 'No Enviado' to 'Conectar'
        const result = await db.run(`
            UPDATE leads 
            SET interaction_status = 'Conectar' 
            WHERE interaction_status IS NULL 
               OR interaction_status = 'Not Sent' 
               OR interaction_status = 'No Enviado'
        `);
        console.log(`✅ Updated ${result.changes} leads to 'Conectar'.`);
    } catch (e) {
        console.error("❌ Update failed:", e.message);
    }
}

updateDefaults();

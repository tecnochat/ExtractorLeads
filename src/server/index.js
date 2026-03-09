import express from 'express';
import cors from 'cors';
import { getDb } from '../db/index.js';
import { spawn } from 'child_process';
import path from 'path';

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

let scraperProcess = null;

// 1. GET Leads (Paginated & Filtered)
app.get('/api/leads', async (req, res) => {
    try {
        const db = await getDb();
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        const search = req.query.search || '';

        // Build Query
        let sql = 'SELECT * FROM leads';
        let countSql = 'SELECT COUNT(*) as total FROM leads';
        const params = [];

        if (search) {
            const condition = ' WHERE name LIKE ? OR title LIKE ? OR niche LIKE ? OR location LIKE ?';
            const bind = `%${search}%`;
            sql += condition;
            countSql += condition;
            params.push(bind, bind, bind, bind);
        }

        sql += ` ORDER BY id DESC LIMIT ? OFFSET ?`;

        // Execute
        const [rows, countResult] = await Promise.all([
            db.all(sql, [...params, limit, offset]),
            db.get(countSql, params)
        ]);

        res.json({
            data: rows,
            total: countResult.total,
            page,
            totalPages: Math.ceil(countResult.total / limit)
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

// 2. GET Stats
app.get('/api/stats', async (req, res) => {
    try {
        const db = await getDb();

        const totalLeads = await db.get('SELECT COUNT(*) as count FROM leads');
        const historyCount = await db.get('SELECT COUNT(*) as count FROM search_history');

        // Group by Niche
        const byNiche = await db.all('SELECT niche, COUNT(*) as count FROM leads GROUP BY niche ORDER BY count DESC LIMIT 10');

        // Group by Location
        const byLocation = await db.all('SELECT location, COUNT(*) as count FROM leads GROUP BY location ORDER BY count DESC LIMIT 10');

        res.json({
            totalLeads: totalLeads.count,
            queriesRun: historyCount.count,
            byNiche,
            byLocation,
            isScraping: !!scraperProcess
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// 3. POST Control Scraper
app.post('/api/scan', (req, res) => {
    const { action } = req.body; // 'start' or 'stop'

    if (action === 'start') {
        if (scraperProcess) {
            return res.status(400).json({ message: 'Scraper already running.' });
        }

        console.log("🚀 Server starting scraper process...");
        const scriptPath = path.join(process.cwd(), 'index.js');

        // Spawn independent process
        scraperProcess = spawn('node', [scriptPath], { stdio: 'inherit' });

        scraperProcess.on('close', (code) => {
            console.log(`🏁 Scraper process exited with code ${code}`);
            scraperProcess = null;
        });

        return res.json({ message: 'Scraper started', status: 'running' });
    }

    if (action === 'stop') {
        if (!scraperProcess) {
            return res.status(400).json({ message: 'Scraper is not running.' });
        }

        scraperProcess.kill('SIGINT'); // Polite kill
        scraperProcess = null;
        return res.json({ message: 'Scraper stopped', status: 'stopped' });
    }

    res.status(400).json({ message: 'Invalid action' });
});

// 5. POST Score Leads
app.post('/api/leads/score', (req, res) => {
    const { leadIds } = req.body; // Expects array [1, 2, 5]

    if (!leadIds || !Array.isArray(leadIds) || leadIds.length === 0) {
        return res.status(400).json({ message: 'Invalid lead IDs' });
    }

    if (scraperProcess) {
        return res.status(400).json({ message: 'System busy (Scraper running). Stop it first.' });
    }

    console.log(`🚀 Starting audit for leads: ${leadIds.join(', ')}`);
    const scriptPath = path.join(process.cwd(), 'src', 'scorer.js');

    // Pass IDs as generic command line argument "1,2,3"
    const idsArg = leadIds.join(',');

    scraperProcess = spawn('node', [scriptPath, idsArg], { stdio: 'inherit' });

    scraperProcess.on('close', (code) => {
        console.log(`🏁 Scoring process exited with code ${code}`);
        scraperProcess = null;
    });

    return res.json({ message: 'Audit started', status: 'running' });
});

// 6. PUT Update Lead
app.put('/api/leads/:id', async (req, res) => {
    const { id } = req.params;
    const { interaction_status } = req.body;

    try {
        const db = await getDb();
        await db.run('UPDATE leads SET interaction_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [interaction_status, id]);
        res.json({ message: 'Updated', id, interaction_status });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

// 4. GET Export CSV
app.get('/api/leads/export', async (req, res) => {
    try {
        const db = await getDb();
        const leads = await db.all('SELECT name, title, url, niche, location, score, query, interaction_status FROM leads');

        // CSV Header
        let csv = 'NAME,TITLE,LINKEDIN_URL,NICHE,LOCATION,SCORE,SOURCE_QUERY,STATUS\n';

        // CSV Rows
        leads.forEach(l => {
            // Escape quotes and commas
            const escape = (txt) => `"${(txt || '').toString().replace(/"/g, '""')}"`;

            csv += [
                escape(l.name),
                escape(l.title),
                escape(l.url),
                escape(l.niche),
                escape(l.location),
                l.score,
                escape(l.query),
                escape(l.interaction_status || 'Conectar')
            ].join(',') + '\n';
        });

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="leads_export.csv"');
        res.send(csv);

    } catch (e) {
        console.error(e);
        res.status(500).send("Error exporting CSV");
    }
});

// --- BUSINESS LEADS ENDPOINTS ---

// 1. GET Business Leads (Paginated + Filtered)
app.get('/api/business', async (req, res) => {
    try {
        const db = await getDb();
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 25;
        const offset = (page - 1) * limit;
        const search = req.query.search || '';

        let sql = 'SELECT * FROM business_leads';
        let countSql = 'SELECT COUNT(*) as total FROM business_leads';
        const params = [];

        if (search) {
            const condition = ' WHERE name LIKE ? OR url LIKE ? OR phone LIKE ? OR email LIKE ? OR source_query LIKE ?';
            sql += condition;
            countSql += condition;
            const s = `%${search}%`;
            params.push(s, s, s, s, s);
        }

        const countParams = [...params];
        sql += ' ORDER BY id DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const leads = await db.all(sql, params);
        const countRow = await db.get(countSql, countParams);
        const totalPages = Math.ceil(countRow.total / limit);

        res.json({ data: leads, total: countRow.total, page, totalPages });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// 2. CSV Export Business
app.get('/api/business/export', async (req, res) => {
    try {
        const db = await getDb();
        const leads = await db.all('SELECT * FROM business_leads');

        // CSV Header
        let csv = 'NAME,URL,PHONE,WHATSAPP,EMAIL,LOCATION,NICHE,SOURCE_QUERY\n';

        leads.forEach(l => {
            const escape = (txt) => `"${(txt || '').toString().replace(/"/g, '""')}"`;
            csv += [
                escape(l.name),
                escape(l.url),
                escape(l.phone),
                escape(l.whatsapp),
                escape(l.email),
                escape(l.location),
                escape(l.niche),
                escape(l.source_query)
            ].join(',') + '\n';
        });

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="business_leads.csv"');
        res.send(csv);
    } catch (e) {
        res.status(500).send("Error exporting");
    }
});

// 3. POST Scan Business
app.post('/api/business/scan', (req, res) => {
    const { query, limit } = req.body;

    if (scraperProcess) {
        return res.status(400).json({ message: 'System busy. Stop current scraper first.' });
    }

    console.log(`🚀 Starting BUSINESS scraper for: ${query} (Limit: ${limit || 50})`);
    const scriptPath = path.join(process.cwd(), 'src', 'webScraper.js');

    // Spawn src/webScraper.js "Query String" "Limit"
    scraperProcess = spawn('node', [scriptPath, query, limit || 50], { stdio: 'inherit' });

    scraperProcess.on('close', (code) => {
        console.log(`🏁 Business Scraper process exited with code ${code}`);
        scraperProcess = null;
    });

    return res.json({ message: 'Business Scraper started', status: 'running' });
});

app.listen(PORT, () => {
    console.log(`
    🌐 Server running on http://localhost:${PORT}
    📡 API at http://localhost:${PORT}/api/leads
    `);
});

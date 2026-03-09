import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import { getDb } from './db/index.js';
import { delay, randomDelay } from './utils.js';
import path from 'path';

puppeteer.use(StealthPlugin());

async function scoreLeads(leadIds) {
    console.log(`🕵️‍♂️ Starting Audit for ${leadIds.length} leads...`);
    const db = await getDb();

    // Fetch full details
    const placeholders = leadIds.map(() => '?').join(',');
    const leads = await db.all(`SELECT * FROM leads WHERE id IN (${placeholders})`, leadIds);

    // Launch Browser Persistence
    const userDataDir = path.join(process.cwd(), 'chrome_data');
    console.log(`📂 Using Chrome Data Dir: ${userDataDir}`);

    const browser = await puppeteer.launch({
        headless: false,
        userDataDir: userDataDir,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--start-maximized'],
        defaultViewport: null
    });

    const page = await browser.newPage();

    // Check Login State (Simple check)
    try {
        await page.goto('https://www.linkedin.com/feed/', { waitUntil: 'networkidle2', timeout: 30000 });
    } catch (e) {
        console.log("Timeout checking feed, might be already logged in or slow.");
    }

    if (page.url().includes('login') || page.url().includes('signup')) {
        console.log("⚠️  User NOT logged in. Waiting 60s for MANUAL LOGIN by user...");
        await delay(60000); // Give user time to login
    } else {
        console.log("✅ Detected active session (or public view). Proceeding...");
    }

    for (const lead of leads) {
        console.log(`   👉 Auditing: ${lead.name} (${lead.url})`);

        try {
            await page.goto(lead.url, { waitUntil: 'domcontentloaded' });
            await randomDelay(3000, 6000);

            // SCORING ALGORITHM
            let points = 0;
            const checks = {
                hasPhoto: false,
                isDecisionMaker: false,
                hasConnections: false,
                validData: true
            };

            // 1. Check Photo
            const photo = await page.$('img.pv-top-card-profile-picture__image');
            const ghostPhoto = await page.$('img[class*="ghost-person"]');
            if (photo && !ghostPhoto) {
                points += 25;
                checks.hasPhoto = true;
            }

            // 2. Job Title Verification
            const titleEl = await page.$('div.text-body-medium');
            const titleText = titleEl ? await page.evaluate(el => el.innerText, titleEl) : '';

            const decisionKeywords = ['ceo', 'dueño', 'owner', 'fundador', 'founder', 'director', 'gerente', 'president'];
            const isDecision = decisionKeywords.some(kw => titleText.toLowerCase().includes(kw));
            if (isDecision) {
                points += 35;
                checks.isDecisionMaker = true;
            }

            // 3. Connections
            const connectionsText = await page.evaluate(() => document.body.innerText);
            if (connectionsText.includes('500+ connections') || connectionsText.includes('500+ contactos')) {
                points += 25;
                checks.hasConnections = true;
            } else if (connectionsText.includes('connections') || connectionsText.includes('contactos')) {
                points += 10;
            }

            // 4. Data Validity
            if (connectionsText.includes("Profile not found") || connectionsText.includes("Perfil no encontrado")) {
                points = 0;
                checks.validData = false;
            } else {
                points += 15;
            }

            const finalScore = Math.min(100, points);
            console.log(`      ⭐ Score: ${finalScore}/100`, checks);

            // UPDATE DB
            await db.run('UPDATE leads SET score = ?, status = ? WHERE id = ?', [finalScore, 'audited', lead.id]);

        } catch (e) {
            console.error(`      ❌ Error visiting ${lead.url}:`, e.message);
        }
    }

    console.log("✅ Audit Complete.");
    await browser.close();
}

// Allow CLI usage: node src/scorer.js 1,2,3
if (process.argv[2]) {
    const ids = process.argv[2].split(',').map(n => parseInt(n));
    scoreLeads(ids);
}

export { scoreLeads };

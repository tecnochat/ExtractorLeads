import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';
import { getDb } from './db/index.js';
import { randomDelay, delay } from './utils.js';

puppeteer.use(StealthPlugin());

// Configuration
let BATCH_SIZE = 50; // Default
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// Override config from CLI args
if (process.argv[3]) {
    BATCH_SIZE = parseInt(process.argv[3]);
    console.log(`🎯 Configured Batch Size: ${BATCH_SIZE}`);
}

async function checkForCaptcha(page) {
    let isCaptcha = await page.$('form[action*="Captcha"]');
    if (!isCaptcha) isCaptcha = await page.$('iframe[src*="recaptcha"]');
    if (!isCaptcha) isCaptcha = await page.$('#captcha-form');
    // Also check for "About this page" text which indicates IP block
    if (!isCaptcha) {
        const text = await page.evaluate(() => document.body.innerText).catch(() => "");
        if (text.includes('Our systems have detected unusual traffic')) isCaptcha = true;
    }

    if (isCaptcha) {
        console.log("🚨 CAPTCHA OR IP BLOCK DETECTED! 🚨");
        console.log("⏸️  Execution PAUSED. Please solve the CAPTCHA manually in the browser.");
        console.log("    (If it's an IP block, try changing IP or waiting)");

        while (isCaptcha) {
            await delay(5000);
            isCaptcha = await page.$('form[action*="Captcha"]');
            if (!isCaptcha) isCaptcha = await page.$('iframe[src*="recaptcha"]');
            // Check text again
            if (!isCaptcha) {
                const text = await page.evaluate(() => document.body.innerText).catch(() => "");
                if (text.includes('Our systems have detected unusual traffic')) isCaptcha = true;
            }

            if (isCaptcha) process.stdout.write(".");
            else {
                console.log("\n✅ CAPTCHA Solved! Waiting for results...");
                await delay(3000);
            }
        }
    }
}

async function scrapeGenericResults(query, browser) {
    const page = await browser.newPage();
    const allLinks = [];

    try {
        console.log(`🔍 Web Searching: ${query}`);
        await page.setUserAgent(USER_AGENT);
        await page.setViewport({ width: 1366, height: 768 });

        await page.goto('https://www.google.com', { waitUntil: 'networkidle2' });
        await checkForCaptcha(page);

        // Handle Cookie Consent
        try {
            const consentBtn = await page.$x("//button[contains(., 'Aceptar') or contains(., 'Agree')]");
            if (consentBtn.length > 0) await consentBtn[0].click();
        } catch (e) { }

        await page.type('textarea[name="q"]', query, { delay: 100 });
        await page.keyboard.press('Enter');

        try {
            await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 });
        } catch (e) {
            console.log("   ⚠️ Navigation timeout after search, checking if results loaded anyway...");
        }

        await checkForCaptcha(page);

        // Wait for results to actually appear
        try {
            await page.waitForSelector('.g', { timeout: 10000 });
        } catch (e) {
            console.log("   ⚠️  No results selector (.g) found. Might be blocked or no results.");
            await checkForCaptcha(page); // Check one last time
        }

        // Pagination Loop
        while (allLinks.length < BATCH_SIZE) {
            // Extract Links using broader strategy
            const newLinks = await page.evaluate(() => {
                const items = [];
                // Strategy 1: Standard .g container
                const results = document.querySelectorAll('.g');
                results.forEach(el => {
                    const a = el.querySelector('a');
                    const h3 = el.querySelector('h3');
                    if (a && h3 && a.href.startsWith('http')) {
                        items.push({ title: h3.innerText, url: a.href });
                    }
                });

                // Strategy 2: If finding nothing, try looking for H3s directly
                if (items.length === 0) {
                    const h3s = document.querySelectorAll('h3');
                    h3s.forEach(h3 => {
                        const a = h3.closest('a');
                        if (a && a.href.startsWith('http')) {
                            items.push({ title: h3.innerText, url: a.href });
                        }
                    });
                }

                return items;
            });

            // Filter duplicates and blocked domains
            const filteredLinks = newLinks.filter(l => {
                const blocked = ['linkedin.com', 'facebook.com', 'instagram.com', 'twitter.com', 'yellowpages', 'paginasamarillas', 'yelp', 'tripadvisor', 'google.com'];
                return !blocked.some(b => l.url.includes(b));
            });

            filteredLinks.forEach(l => {
                if (!allLinks.some(existing => existing.url === l.url)) {
                    allLinks.push(l);
                }
            });

            // DEBUG: Save HTML if still 0
            if (newLinks.length === 0 && allLinks.length === 0) {
                console.log("   ⚠️  Results still 0. Saving debug_google.html...");
                const html = await page.content();
                fs.writeFileSync('debug_google.html', html);
                console.log("   📸 HTML snapshot saved to debug_google.html");
            }

            console.log(`   📄 Page scraped. Found ${newLinks.length} raw items -> ${filteredLinks.length} valid. Total unique: ${allLinks.length}/${BATCH_SIZE}`);

            if (allLinks.length >= BATCH_SIZE) break;

            // Go to Next Page
            try {
                const nextButton = await page.$('#pnnext');
                if (nextButton) {
                    console.log("   ➡️  Clicking Next Page...");
                    await Promise.all([
                        page.waitForNavigation({ waitUntil: 'networkidle2' }),
                        nextButton.click(),
                    ]);
                    await checkForCaptcha(page);
                    await randomDelay(3000, 6000); // Human delay
                } else {
                    console.log("   ⚠️  No more pages found.");
                    break;
                }
            } catch (e) {
                console.log("   ⚠️  Error navigating next:", e.message);
                break;
            }
        }

        return allLinks.slice(0, BATCH_SIZE);

    } catch (e) {
        console.error("Error searching:", e.message);
        return allLinks;
    } finally {
        await page.close();
    }
}

async function extractContacts(url, browser) {
    const page = await browser.newPage();
    const data = { phone: '', whatsapp: '', email: '', address: '' };

    try {
        await page.setUserAgent(USER_AGENT);
        console.log(`   🌐 Visiting: ${url}`);

        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
        await delay(2000);

        const content = await page.content();
        const innerText = await page.evaluate(() => document.body.innerText);

        // 1. WhatsApp Extraction
        const waLink = await page.evaluate(() => {
            const anchors = Array.from(document.querySelectorAll('a[href*="wa.me"], a[href*="api.whatsapp.com"]'));
            return anchors.length > 0 ? anchors[0].href : null;
        });
        if (waLink) data.whatsapp = waLink;

        // 2. Email Extraction
        const emailRegex = /[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}/g;
        const emails = content.match(emailRegex);
        if (emails) {
            const unique = [...new Set(emails)].filter(e => !e.includes('.png') && !e.includes('.jpg'));
            if (unique.length > 0) data.email = unique[0];
        }

        // 3. Phone Extraction
        const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
        const phones = innerText.match(phoneRegex);
        if (phones) {
            data.phone = phones[0];
        }

    } catch (e) {
        console.log(`   ❌ Failed to load/scrape ${url}: ${e.message}`);
    } finally {
        await page.close();
    }

    return data;
}

export async function runBusinessScraper(queries) {
    const userDataDir = path.join(process.cwd(), 'chrome_data');
    console.log("🚀 Starting Business Scraper...");

    const browser = await puppeteer.launch({
        headless: false,
        userDataDir: userDataDir,
        defaultViewport: null,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--start-maximized']
    });

    const db = await getDb();

    for (const q of queries) {
        console.log(`\n📂 Processing Query: ${q}`);

        const results = await scrapeGenericResults(q, browser);

        if (results.length === 0) {
            console.log("   ❌ No results found. Google might be blocking or query is too specific.");
            continue;
        }

        console.log(`   👉 Found ${results.length} websites. Visiting them now...`);

        for (const site of results) {
            try {
                const exists = await db.get('SELECT id FROM business_leads WHERE url = ?', site.url);
                if (exists) {
                    console.log(`   ⏭️  Skipping existing: ${site.title}`);
                    continue;
                }

                const contacts = await extractContacts(site.url, browser);

                await db.run(`
                    INSERT INTO business_leads (name, url, phone, whatsapp, email, location, niche, source_query)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    site.title,
                    site.url,
                    contacts.phone || '',
                    contacts.whatsapp || '',
                    contacts.email || '',
                    "Unknown",
                    "Unknown",
                    q
                ]);

                console.log(`   ✅ Saved: ${site.title} [Ph: ${contacts.phone ? 'Yes' : 'No'} | Em: ${contacts.email ? 'Yes' : 'No'}]`);
            } catch (err) {
                console.error(`   ❌ DB Error saving ${site.title}: ${err.message}`);
            }

            await randomDelay(2000, 5000);
        }
    }

    console.log("🏁 Business Scraper Complete.");
    await browser.close();
}

if (process.argv[2]) {
    runBusinessScraper([process.argv[2]]);
}

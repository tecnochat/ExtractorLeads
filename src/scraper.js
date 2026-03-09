import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import { CONFIG } from './config.js';
import { randomDelay, delay } from './utils.js';

puppeteer.use(StealthPlugin());

export async function scrapeGoogleResults(query, browser) {
    const page = await browser.newPage();
    const results = [];

    try {
        // Randomize viewport slightly
        await page.setViewport({ width: 1366 + Math.floor(Math.random() * 100), height: 768 + Math.floor(Math.random() * 100) });

        console.log(`🔍 Searching: ${query}`);
        await page.goto('https://www.google.com', { waitUntil: 'networkidle2' });

        // Type query like a human
        await page.type('textarea[name="q"]', query, { delay: 100 }); // 'q' or textarea selector varies, usually textarea[name="q"] now
        await page.keyboard.press('Enter');
        await page.waitForNavigation({ waitUntil: 'networkidle2' });

        // Scrape X pages (defined in config, usually top 3 pages is safe)
        // Simple implementation: Just Scroll and scrape Page 1 for now to be safe, 
        // OR implement pagination click. Let's do 1 page deeply for stability first 
        // as Google Infinite Scroll is sometimes active.

        // Wait for results or captcha - specific for LinkedIn links
        try {
            await page.waitForSelector('a[href*="linkedin.com/in/"]', { timeout: 15000 });
        } catch (e) {
            console.log("   ⚠️  Timeout waiting for LinkedIn links. checks for Captcha or empty page...");
        }

        // Extract using Link-First Strategy (More Robust)
        const links = await page.evaluate(() => {
            const items = [];
            // Find all anchors pointing to linkedin profiles
            const anchors = Array.from(document.querySelectorAll('a[href*="linkedin.com/in/"]'));

            const seenUrls = new Set();

            anchors.forEach(a => {
                const url = a.href;
                if (!url.startsWith('http')) return;
                // EXCLUDE Google's own search links that happen to contain the query string
                if (url.includes('google.com') || url.includes('/search?')) return;

                if (seenUrls.has(url)) return;
                seenUrls.add(url);

                // Try to find the title/name
                let title = "";

                // Strategy 1: Look for h3 inside the anchor
                const innerH3 = a.querySelector('h3');
                if (innerH3) title = innerH3.innerText;

                // Strategy 2: Look for h3 in the parent container
                if (!title) {
                    let parent = a.parentElement;
                    let foundH3 = null;
                    // Go up to 5 levels to find the container holding the h3
                    for (let i = 0; i < 5; i++) {
                        if (!parent) break;
                        foundH3 = parent.querySelector('h3');
                        if (foundH3) break;
                        parent = parent.parentElement;
                    }
                    if (foundH3) title = foundH3.innerText;
                }

                // Strategy 3: Fallback to anchor text
                if (!title) title = a.innerText;

                if (title && url) {
                    // Simple cleanup
                    let cleanName = title.split('|')[0].split('-')[0].split('–')[0].trim();
                    items.push({
                        name: cleanName,
                        title: title.replace(/\n/g, ' ').trim(),
                        url: url
                    });
                }
            });
            return items;
        });

        // Add Query metadata
        links.forEach(l => {
            results.push({ ...l, query });
        });

        console.log(`   ✅ Found ${links.length} results.`);

        // Check for CAPTCHA/Bots
        let isCaptcha = await page.$('form[action*="Captcha"]');
        if (!isCaptcha) isCaptcha = await page.$('iframe[src*="recaptcha"]');
        if (!isCaptcha) isCaptcha = await page.$('#captcha-form');

        if (isCaptcha) {
            console.log("🚨 CAPTCHA DETECTED! 🚨");
            console.log("⏸️  Execution PAUSED. Please solve the CAPTCHA in the browser window.");

            // Loop until CAPTCHA is gone (User solves it)
            while (isCaptcha) {
                await delay(5000); // Check every 5 seconds
                isCaptcha = await page.$('form[action*="Captcha"]');
                if (!isCaptcha) isCaptcha = await page.$('iframe[src*="recaptcha"]');
                if (!isCaptcha) isCaptcha = await page.$('#captcha-form');

                if (isCaptcha) {
                    process.stdout.write("."); // Indication of waiting
                } else {
                    console.log("\n✅ CAPTCHA Solved! Resuming...");
                }
            }
        }

    } catch (e) {
        console.error(`   ❌ Error scraping query "${query}":`, e.message);
    } finally {
        await page.close();
    }

    return results;
}

export async function runBatch(queries, startIndex = 0) {
    const userDataDir = path.join(process.cwd(), 'chrome_data');
    console.log(`📂 Using Chrome Data Dir for Scraper: ${userDataDir}`);

    const browser = await puppeteer.launch({
        headless: false, // Show browser so user can see/solve captcha
        userDataDir: userDataDir,
        defaultViewport: null,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--start-maximized']
    });

    const collectedProfiles = [];
    let count = 0;

    for (let i = startIndex; i < queries.length; i++) {
        const q = queries[i];

        // Stop if batch size reached
        if (count >= CONFIG.settings.batchSize) {
            console.log(`🛑 Batch limit of ${CONFIG.settings.batchSize} reached. Stopping.`);
            break;
        }

        const newProfiles = await scrapeGoogleResults(q, browser);
        collectedProfiles.push(...newProfiles);
        count++;

        // Random delay between queries to avoid ban
        const waitTime = Math.floor(Math.random() * (CONFIG.settings.maxDelay - CONFIG.settings.minDelay + 1) + CONFIG.settings.minDelay);
        console.log(`⏳ Waiting ${waitTime / 1000}s...`);
        await delay(waitTime);
    }

    await browser.close();
    return { profiles: collectedProfiles, lastIndex: startIndex + count };
}

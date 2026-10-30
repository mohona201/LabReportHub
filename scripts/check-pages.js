import puppeteer from 'puppeteer';

async function check() {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: ['--no-sandbox']
  });
  const page = await browser.newPage();
  page.on('console', msg => console.log('BROWSER LOG:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('BROWSER UNCAUGHT ERROR:', err.message));

  await page.goto('http://localhost:5188/design-pdf', { waitUntil: 'networkidle0' });
  
  console.log('Current URL in browser:', page.url());
  const count = await page.$$eval('.pdf-page', els => els.length);
  console.log('Number of .pdf-page elements found in DOM:', count);

  const titles = await page.$$eval('.pdf-page-screen-badge', els => els.map(e => e.innerText));
  console.log('Detected pages:', titles);

  await browser.close();
}

check();

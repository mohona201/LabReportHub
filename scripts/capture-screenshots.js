import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';

async function captureScreenshots() {
  const outputDir = path.resolve('public/screenshots');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  console.log('Launching Chrome to capture high-res screenshots...');
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });

  const routes = [
    { name: '01_welcome', path: '/' },
    { name: '02_signup', path: '/signup' },
    { name: '03_login', path: '/login' },
    { name: '04_dashboard', path: '/dashboard' },
    { name: '05_upload', path: '/upload' },
    { name: '06_reports', path: '/reports' },
    { name: '07_report_details', path: '/reports/rep-001' },
    { name: '08_compare_setup', path: '/compare' },
    { name: '09_compare_table', path: '/compare/table' },
    { name: '10_compare_graph', path: '/compare/graph' },
    { name: '11_vaccines', path: '/vaccines' },
    { name: '12_share', path: '/share' },
    { name: '13_profile', path: '/profile' },
    { name: '14_settings', path: '/settings' },
    { name: '15_notifications', path: '/notifications' },
    { name: '16_empty_states', path: '/states' }
  ];

  for (const route of routes) {
    const url = `http://localhost:5188${route.path}`;
    console.log(`Capturing ${route.name} from ${url}...`);
    await page.goto(url, { waitUntil: ['networkidle0', 'domcontentloaded'], timeout: 30000 });
    await new Promise(r => setTimeout(r, 600));

    const filePath = path.join(outputDir, `${route.name}.png`);
    await page.screenshot({ path: filePath, fullPage: false });
    console.log(`Saved screenshot: ${filePath}`);
  }

  await browser.close();
  console.log('All 16 screenshots successfully captured!');
}

captureScreenshots().catch(err => {
  console.error('Screenshot capture error:', err);
  process.exit(1);
});

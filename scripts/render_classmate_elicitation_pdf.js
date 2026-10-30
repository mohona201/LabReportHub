/**
 * Render ClassMate AI Requirements Elicitation Document to PDF via Puppeteer
 */
import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function renderPdf() {
  const rootDir = path.resolve(__dirname, '..');
  const htmlPath = path.join(rootDir, 'documentation', 'ClassMate_AI_Requirements_Elicitation_print.html');
  const pdfPath = path.join(rootDir, 'ClassMate_AI_Requirements_Elicitation_Document.pdf');

  if (!fs.existsSync(htmlPath)) {
    console.error(`HTML file not found: ${htmlPath}`);
    process.exit(1);
  }

  console.log('Launching browser for PDF export...');
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 1600, deviceScaleFactor: 2 });
  
  const fileUrl = `file:///${htmlPath.replace(/\\/g, '/')}`;
  console.log('Navigating to:', fileUrl);
  await page.goto(fileUrl, { waitUntil: ['load', 'networkidle0'], timeout: 60000 });

  await new Promise(r => setTimeout(r, 1000));

  console.log('Rendering PDF to:', pdfPath);
  await page.pdf({
    path: pdfPath,
    format: 'A4',
    landscape: false,
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<div style="font-size: 8.5pt; font-family: \'Times New Roman\', serif; color: #333; width: 100%; text-align: right; padding-right: 20mm;">ClassMate AI | Requirements Elicitation Document</div>',
    footerTemplate: '<div style="font-size: 8.5pt; font-family: \'Times New Roman\', serif; color: #333; width: 100%; text-align: center;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
    margin: { top: '24mm', bottom: '24mm', left: '20mm', right: '20mm' }
  });

  await browser.close();
  console.log('PDF export completed successfully:', pdfPath);
}

renderPdf().catch(err => {
  console.error('Puppeteer rendering error:', err);
  process.exit(1);
});


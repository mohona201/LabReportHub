import puppeteer from 'puppeteer';

async function generatePdf() {
  console.log('Launching headless browser to generate 16-page presentation PDF...');
  
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-gpu',
      '--font-render-hinting=medium'
    ]
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1018, deviceScaleFactor: 2 });
  
  console.log('Navigating to http://localhost:5188/design-pdf...');
  await page.goto('http://localhost:5188/design-pdf', {
    waitUntil: ['networkidle0', 'load', 'domcontentloaded'],
    timeout: 60000
  });

  // Allow webfonts and SVGs to settle
  await new Promise(resolve => setTimeout(resolve, 3000));

  const pdfPath = 'f:/Code/LabReportHub/LabReportHub_HighFidelity_Design_Presentation.pdf';
  console.log(`Exporting PDF to: ${pdfPath}`);

  await page.pdf({
    path: pdfPath,
    format: 'A4',
    landscape: true,
    printBackground: true,
    margin: {
      top: '0mm',
      bottom: '0mm',
      left: '0mm',
      right: '0mm'
    },
    displayHeaderFooter: false,
    preferCSSPageSize: true
  });

  await browser.close();
  console.log('16-Page High-Fidelity PDF successfully created at: ' + pdfPath);
}

generatePdf().catch(err => {
  console.error('PDF generation error:', err);
  process.exit(1);
});

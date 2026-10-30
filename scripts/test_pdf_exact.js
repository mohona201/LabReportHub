import puppeteer from 'puppeteer';

async function testPdf() {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
  });

  const page = await browser.newPage();
  
  const htmlContent = `
  <!DOCTYPE html>
  <html>
  <head>
    <style>
      @page {
        size: A4 portrait;
        margin: 0;
      }
      body {
        margin: 0;
        padding: 0;
        background: #fff;
        font-family: "Times New Roman", Times, serif;
      }
      .page {
        width: 210mm;
        height: 297mm;
        box-sizing: border-box;
        padding: 18mm;
        page-break-after: always;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .page:last-child {
        page-break-after: avoid;
      }
      h1 { font-size: 16pt; margin: 0 0 10px 0; }
      p { font-size: 10pt; line-height: 1.3; margin: 0 0 8px 0; }
    </style>
  </head>
  <body>
    <div class="page">
      <div>
        <h1>Page 1: Title Page</h1>
        <p>This is test page 1.</p>
      </div>
      <div>Footer 1</div>
    </div>
    <div class="page">
      <div>
        <h1>Page 2: Document Control</h1>
        <p>This is test page 2.</p>
      </div>
      <div>Footer 2</div>
    </div>
  </body>
  </html>
  `;

  await page.setContent(htmlContent, { waitUntil: 'load' });
  await page.pdf({
    path: 'f:/Code/LabReportHub/test_2pages.pdf',
    format: 'A4',
    landscape: false,
    printBackground: true,
    margin: { top: 0, bottom: 0, left: 0, right: 0 }
  });

  await browser.close();
  console.log('Saved test_2pages.pdf');
}

testPdf();

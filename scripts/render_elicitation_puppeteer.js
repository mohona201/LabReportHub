
    import puppeteer from 'puppeteer';

    async function run() {
      const browser = await puppeteer.launch({
        headless: true,
        executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
      });

      const page = await browser.newPage();
      await page.setViewport({ width: 1200, height: 1600, deviceScaleFactor: 2 });
      
      const fileUrl = "file:///f:/Code/LabReportHub/documentation/LabReportHub_Requirements_Elicitation_print.html";
      console.log('Navigating to:', fileUrl);
      await page.goto(fileUrl, { waitUntil: ['load', 'networkidle0'], timeout: 60000 });

      await new Promise(r => setTimeout(r, 1000));

      console.log('Printing PDF to:', "f:/Code/LabReportHub/documentation/LabReportHub_Requirements_Elicitation.pdf");
      await page.pdf({
        path: "f:/Code/LabReportHub/documentation/LabReportHub_Requirements_Elicitation.pdf",
        format: 'A4',
        landscape: false,
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<div style="font-size: 8.5pt; font-family: Times New Roman, serif; color: #666; width: 100%; text-align: right; padding-right: 18mm;">LabReportHub | Requirements Elicitation Document</div>',
        footerTemplate: '<div style="font-size: 8.5pt; font-family: Times New Roman, serif; color: #666; width: 100%; text-align: center;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
        margin: { top: '22mm', bottom: '22mm', left: '18mm', right: '18mm' }
      });

      await browser.close();
      console.log('Puppeteer PDF export completed.');
    }

    run().catch(err => {
      console.error('Puppeteer error:', err);
      process.exit(1);
    });
    
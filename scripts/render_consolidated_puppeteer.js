
    import puppeteer from 'puppeteer';

    async function run() {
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
      await page.setViewport({ width: 1200, height: 1600, deviceScaleFactor: 2 });
      
      const fileUrl = "file:///f:/Code/LabReportHub/LabReportHub_Consolidated_SRS_print.html";
      console.log('Navigating to:', fileUrl);
      await page.goto(fileUrl, { waitUntil: ['load', 'networkidle0'], timeout: 60000 });

      await new Promise(r => setTimeout(r, 1500));

      console.log('Printing PDF to:', "f:/Code/LabReportHub/scripts/temp_consolidated_srs.pdf");
      await page.pdf({
        path: "f:/Code/LabReportHub/scripts/temp_consolidated_srs.pdf",
        format: 'A4',
        landscape: false,
        printBackground: true,
        margin: { top: 0, bottom: 0, left: 0, right: 0 }
      });

      await browser.close();
      console.log('Puppeteer PDF export completed successfully.');
    }

    run().catch(err => {
      console.error('Puppeteer error:', err);
      process.exit(1);
    });
    
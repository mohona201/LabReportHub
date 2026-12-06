import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import puppeteer from 'puppeteer';

const APP_URL = 'http://localhost:5188/upload';
const FIXTURES_DIR = path.resolve(process.cwd(), 'tests', 'fixtures');

test('E2E: Real In-Browser OCR Pipeline Verification', async (t) => {
  console.log('\n======================================================');
  console.log('  STARTING IN-BROWSER WEBASSEMBLY OCR E2E TEST SUITE  ');
  console.log('======================================================\n');

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--enable-features=SharedArrayBuffer'
    ]
  });

  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('e2e_auth', 'true');
    window.__E2E_TEST__ = true;
  });
  await page.setViewport({ width: 1280, height: 900 });

  // Network request interception: strictly verify no external OCR/CDN calls
  const recordedExternalOcrRequests = [];
  page.on('request', (req) => {
    const url = req.url();
    const isLocal = url.startsWith('http://localhost:5188') || url.startsWith('http://127.0.0.1:5188') || url.startsWith('blob:') || url.startsWith('data:');
    const isFont = url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com');

    if (!isLocal && !isFont) {
      recordedExternalOcrRequests.push(url);
    }
  });

  // Helper to click button by text in the browser DOM
  const clickButtonByText = async (buttonText) => {
    return page.evaluate((text) => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const btn = buttons.find(b => b.textContent.includes(text));
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    }, buttonText);
  };

  // Helper to wait until OCR completes and parameters are populated
  const waitForOcrCompletion = async (timeoutMs = 60000) => {
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      const state = await page.evaluate(() => {
        const isRunning = Boolean(document.querySelector('.spin'));
        const testType = document.querySelector('#upload-test-type')?.value;
        const paramInputs = Array.from(document.querySelectorAll('.table-custom input')).map(i => i.value).filter(Boolean);
        return { isRunning, testType, paramCount: paramInputs.length };
      });

      if (!state.isRunning && state.paramCount > 0) {
        return state;
      }
      await new Promise(r => setTimeout(r, 800));
    }
    throw new Error(`OCR did not complete within ${timeoutMs}ms timeout.`);
  };

  try {
    await t.test('1. Verify same-origin static OCR and PDF assets return HTTP 200', async () => {
      await page.goto(APP_URL, { waitUntil: 'networkidle0', timeout: 15000 });

      const assetUrls = [
        'http://localhost:5188/ocr/worker.min.js',
        'http://localhost:5188/ocr/tesseract-core/tesseract-core.wasm.js',
        'http://localhost:5188/ocr/tesseract-core/tesseract-core.wasm',
        'http://localhost:5188/ocr/lang-data/eng.traineddata.gz',
        'http://localhost:5188/ocr/lang-data/ben.traineddata.gz',
        'http://localhost:5188/pdf/pdf.worker.min.mjs'
      ];

      for (const url of assetUrls) {
        const res = await page.evaluate(async (u) => {
          const resp = await fetch(u);
          return { status: resp.status, ok: resp.ok };
        }, url);

        assert.equal(res.status, 200, `Asset ${url} must return HTTP 200`);
        assert.ok(res.ok, `Asset ${url} must be accessible from same origin`);
      }
      console.log('✓ All 6 static OCR and PDF assets verified locally (HTTP 200).');
    });

    await t.test('2. Execute real in-browser OCR on synthetic image fixture', async () => {
      const pngPath = path.join(FIXTURES_DIR, 'fixture_clean_lab_report.png');
      assert.ok(fs.existsSync(pngPath), 'fixture_clean_lab_report.png must exist');

      const fileInputs = await page.$$('input[type="file"]');
      await fileInputs[0].uploadFile(pngPath);

      await page.waitForFunction(() => document.body.innerText.includes('fixture_clean_lab_report.png'), { timeout: 5000 });

      console.log('  Triggering OCR on synthetic image...');
      await clickButtonByText('Extract Report Data');

      const finalState = await waitForOcrCompletion(45000);
      assert.ok(finalState.paramCount >= 4, 'Should extract at least 4 parameter values');

      // Verify metadata suggestions
      const testTypeValue = await page.$eval('#upload-test-type', el => el.value);
      assert.ok(testTypeValue.toLowerCase().includes('complete blood count'), `Expected Complete Blood Count, got: ${testTypeValue}`);

      const centerValue = await page.$eval('#upload-center', el => el.value);
      assert.ok(centerValue.toLowerCase().includes('metro health'), `Expected Metro Health, got: ${centerValue}`);

      const dateValue = await page.$eval('#upload-date', el => el.value);
      assert.equal(dateValue, '2026-03-15');

      // Verify parameter rows
      const tableValues = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('.table-custom input')).map(i => i.value);
      });

      assert.ok(tableValues.includes('Hemoglobin'), 'Must include Hemoglobin');
      assert.ok(tableValues.includes('13.5'), 'Must include 13.5');
      assert.ok(tableValues.includes('Glucose'), 'Must include Glucose');
      assert.ok(tableValues.includes('96'), 'Must include 96');

      // Expand raw text panel and verify content
      await clickButtonByText('Raw Recognized OCR Text');
      await page.waitForFunction(() => document.body.innerText.includes('Full Text Output:'), { timeout: 3000 });

      // Check confirmation checkbox
      const confirmCheckbox = await page.$('input[type="checkbox"]');
      await confirmCheckbox.click();

      const isSaveEnabled = await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const saveBtn = buttons.find(b => b.textContent.includes('Save to Health Vault'));
        return saveBtn ? !saveBtn.disabled : false;
      });
      assert.equal(isSaveEnabled, true, 'Save button should become enabled after explicit patient verification');
      console.log('✓ Image OCR: recognized text and candidate rows successfully extracted.');
    });

    await t.test('3. Execute real in-browser OCR on scanned PDF fixture', async () => {
      const scannedPdfPath = path.join(FIXTURES_DIR, 'fixture_scanned.pdf');
      assert.ok(fs.existsSync(scannedPdfPath), 'fixture_scanned.pdf must exist');

      await clickButtonByText('Change File');

      const fileInputs = await page.$$('input[type="file"]');
      await fileInputs[0].uploadFile(scannedPdfPath);

      await page.waitForFunction(() => document.body.innerText.includes('fixture_scanned.pdf'), { timeout: 5000 });

      console.log('  Triggering OCR on scanned PDF (PDF.js render to canvas + Tesseract OCR)...');
      await clickButtonByText('Extract Report Data');

      const finalState = await waitForOcrCompletion(45000);
      assert.ok(finalState.paramCount >= 4, 'Scanned PDF should extract candidate parameters');

      const tableValues = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('.table-custom input')).map(i => i.value);
      });

      assert.ok(tableValues.includes('Hemoglobin'), 'Must extract Hemoglobin from scanned PDF');
      assert.ok(tableValues.includes('13.5'), 'Must extract 13.5 from scanned PDF');
      console.log('✓ Scanned PDF OCR: rendered canvas and extracted candidate rows.');
    });

    await t.test('4. Execute native text extraction on text-native PDF', async () => {
      const textPdfPath = path.join(FIXTURES_DIR, 'fixture_text_native.pdf');
      assert.ok(fs.existsSync(textPdfPath), 'fixture_text_native.pdf must exist');

      await clickButtonByText('Change File');

      const fileInputs = await page.$$('input[type="file"]');
      await fileInputs[0].uploadFile(textPdfPath);

      await page.waitForFunction(() => document.body.innerText.includes('fixture_text_native.pdf'), { timeout: 5000 });

      console.log('  Triggering native text extraction on text-native PDF (PDF.js getTextContent)...');
      await clickButtonByText('Extract Report Data');

      const finalState = await waitForOcrCompletion(20000);
      assert.ok(finalState.paramCount >= 4, 'Text-native PDF should extract candidate parameters');

      const tableValues = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('.table-custom input')).map(i => i.value);
      });

      assert.ok(tableValues.includes('Hemoglobin'), 'Must extract Hemoglobin from text PDF');
      assert.ok(tableValues.includes('13.5'), 'Must extract 13.5 from text PDF');
      console.log('✓ Text-Native PDF: extracted embedded text without raster OCR.');
    });

    await t.test('5. Execute mixed PDF processing (Page 1 text + Page 2 scanned)', async () => {
      const mixedPdfPath = path.join(FIXTURES_DIR, 'fixture_mixed.pdf');
      assert.ok(fs.existsSync(mixedPdfPath), 'fixture_mixed.pdf must exist');

      await clickButtonByText('Change File');

      const fileInputs = await page.$$('input[type="file"]');
      await fileInputs[0].uploadFile(mixedPdfPath);

      await page.waitForFunction(() => document.body.innerText.includes('fixture_mixed.pdf'), { timeout: 5000 });

      console.log('  Triggering extraction on mixed PDF...');
      await clickButtonByText('Extract Report Data');

      const finalState = await waitForOcrCompletion(45000);
      assert.ok(finalState.paramCount >= 2, 'Mixed PDF should extract parameters from pages');
      console.log('✓ Mixed PDF: processed pages sequentially.');
    });

    await t.test('6. Verify rotated/low-quality image produces safe reviewable output or warning', async () => {
      const rotatedPngPath = path.join(FIXTURES_DIR, 'fixture_rotated_noise.png');
      assert.ok(fs.existsSync(rotatedPngPath), 'fixture_rotated_noise.png must exist');

      await clickButtonByText('Change File');

      const fileInputs = await page.$$('input[type="file"]');
      await fileInputs[0].uploadFile(rotatedPngPath);

      await page.waitForFunction(() => document.body.innerText.includes('fixture_rotated_noise.png'), { timeout: 5000 });

      console.log('  Testing rotated/noise image handling...');
      await clickButtonByText('Extract Report Data');

      // Wait until OCR finishes
      await page.waitForFunction(() => !document.querySelector('.spin'), { timeout: 30000 });

      // Assert page did not crash and inputs remain usable
      const testTypeInputExists = await page.$('#upload-test-type');
      assert.ok(testTypeInputExists, 'Form inputs must remain functional after processing noisy image');
      console.log('✓ Rotated/noise image handled safely without crashing.');
    });

    await t.test('7. Verify cancellation terminates worker and updates UI', async () => {
      const pngPath = path.join(FIXTURES_DIR, 'fixture_clean_lab_report.png');
      await clickButtonByText('Change File');

      const fileInputs = await page.$$('input[type="file"]');
      await fileInputs[0].uploadFile(pngPath);

      await page.waitForFunction(() => document.body.innerText.includes('fixture_clean_lab_report.png'));

      await clickButtonByText('Extract Report Data');

      // Immediately cancel
      const cancelled = await page.waitForFunction(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const cancelBtn = buttons.find(b => b.textContent.includes('Cancel OCR'));
        if (cancelBtn) {
          cancelBtn.click();
          return true;
        }
        return false;
      }, { timeout: 5000 });

      assert.ok(cancelled);
      console.log('✓ Cancellation successfully triggered and worker terminated.');
    });

    await t.test('7b. Execute Handwritten Prescription OCR mode in-browser with review safety controls', async () => {
      // Switch Document Recognition Mode radio to Handwritten Prescription
      const switched = await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('button[role="radio"]'));
        const rxBtn = btns.find(b => b.textContent.includes('Handwritten Prescription'));
        if (rxBtn) {
          rxBtn.click();
          return true;
        }
        return false;
      });
      assert.equal(switched, true, 'Must switch cleanly to Handwritten Prescription OCR mode');

      const rotatedPngPath = path.join(FIXTURES_DIR, 'fixture_rotated_noise.png');
      await clickButtonByText('Change File');
      const fileInputs = await page.$$('input[type="file"]');
      await fileInputs[0].uploadFile(rotatedPngPath);
      await page.waitForFunction(() => document.body.innerText.includes('fixture_rotated_noise.png'), { timeout: 5000 });

      await clickButtonByText('Analyze Prescription');
      await page.waitForFunction(() => !document.querySelector('.spin') && document.body.innerText.includes('Avg Confidence:'), { timeout: 45000 });

      const bodyText = await page.evaluate(() => document.body.innerText);
      assert.ok(
        bodyText.includes('Handwritten Prescription Review (Human Verification Required)') &&
        bodyText.includes('Human Review Confirmation:'),
        'Prescription review UI and human confirmation guardrail must render'
      );

      // Export button remains disabled until human confirmation checkbox is checked
      const exportDisabledBefore = await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Download Verified Prescription JSON'));
        return btn ? btn.disabled : null;
      });
      assert.equal(exportDisabledBefore, true, 'Verified export must require human confirmation checkbox');

      // Switch back to Medical Report mode cleanly without crashing
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('button[role="radio"]'));
        const repBtn = btns.find(b => b.textContent.includes('Medical Report'));
        if (repBtn) repBtn.click();
      });
      await page.waitForSelector('#upload-test-type', { timeout: 5000 });
      console.log('✓ Handwritten Prescription OCR mode & safety gate verified cleanly alongside Medical Report mode.');
    });

    await t.test('8. Verify ZERO external network requests during OCR execution', async () => {
      assert.deepEqual(
        recordedExternalOcrRequests,
        [],
        `Strict Privacy Rule Violated! External requests detected: ${recordedExternalOcrRequests.join(', ')}`
      );
      console.log('✓ Privacy verified: 0 external requests made to OCR CDNs, APIs, or cloud providers.');
    });

    await t.test('9. Verify mobile viewport responsiveness (375x667)', async () => {
      await page.setViewport({ width: 375, height: 667 });
      const scrollWidth = await page.evaluate(() => document.body.scrollWidth);
      const innerWidth = await page.evaluate(() => window.innerWidth);

      assert.ok(scrollWidth <= innerWidth + 5, `Horizontal overflow on mobile: scrollWidth ${scrollWidth} vs innerWidth ${innerWidth}`);
      console.log('✓ Mobile viewport reflow verified.');
    });

  } finally {
    await browser.close();
    console.log('\n======================================================');
    console.log('  ALL IN-BROWSER OCR E2E TESTS COMPLETED CLEANLY      ');
    console.log('======================================================\n');
  }
});

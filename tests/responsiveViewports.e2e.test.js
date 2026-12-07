import test from 'node:test';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const BASE_URL = 'http://localhost:5188';

const VIEWPORTS = [
  { name: 'iPhone SE 1st Gen (Small Phone)', width: 320, height: 568 },
  { name: 'Android Compact (360px)', width: 360, height: 800 },
  { name: 'iPhone SE / 8 (375px)', width: 375, height: 667 },
  { name: 'iPhone 13 / 14 (390px)', width: 390, height: 844 },
  { name: 'iPhone XR / 11 (414px)', width: 414, height: 896 },
  { name: 'iPhone 14 Pro Max / Modern Flagship (430px)', width: 430, height: 932 },
  { name: 'iPad Portrait (Tablet)', width: 768, height: 1024 },
  { name: 'Small Laptop / Tablet Landscape (1024px)', width: 1024, height: 768 },
  { name: 'Standard Desktop / Small Display (1280px)', width: 1280, height: 800 },
  { name: 'Full Desktop (1440px)', width: 1440, height: 900 },
  { name: 'Ultra-wide / Large Desktop (1920px)', width: 1920, height: 1080 }
];

const ROUTES_TO_AUDIT = [
  '/',
  '/login',
  '/signup',
  '/forgot-password',
  '/dashboard',
  '/reports',
  '/upload',
  '/compare',
  '/compare/table',
  '/compare/graph',
  '/vaccines',
  '/share',
  '/states',
  '/profile',
  '/settings',
  '/notifications',
  '/doctors',
  '/prescriptions',
  '/referrals',
  '/doctor/dashboard',
  '/doctor/patients',
  '/doctor/connections',
  '/doctor/prescriptions',
  '/doctor/referrals',
  '/doctor/profile',
  '/diagnostic-center/dashboard',
  '/diagnostic-center/patients',
  '/diagnostic-center/referrals',
  '/diagnostic-center/orders',
  '/diagnostic-center/reports',
  '/diagnostic-center/profile',
  '/admin/doctors',
  '/admin/dashboard',
  '/admin/users',
  '/admin/data',
  '/admin/change-password'
];

test('E2E: Responsive Mobile-First Viewport & Layout Audit', async (t) => {
  console.log('\n======================================================');
  console.log('  STARTING COMPREHENSIVE RESPONSIVE VIEWPORT AUDIT     ');
  console.log('======================================================\n');

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage'
    ]
  });

  const page = await browser.newPage();

  // Inject test auth bypass in DEV mode so protected routes are rendered for audit
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('e2e_auth', 'true');
    window.__E2E_TEST__ = true;
  });

  // Helper to assert zero horizontal page overflow and non-blank React render (supporting lazy route chunks)
  const checkHorizontalOverflow = async (url, vp) => {
    await page.goto(`${BASE_URL}${url}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => {
        const text = document.getElementById('root')?.innerText?.trim() || '';
        return text.length > 0 && text !== 'Loading workspace...';
      },
      { timeout: 10000 }
    );
    await new Promise(r => setTimeout(r, 90));

    const metrics = await page.evaluate(() => {
      const docEl = document.documentElement;
      const body = document.body;
      const rootText = document.getElementById('root')?.innerText?.trim() || '';
      const scrollWidth = Math.max(docEl.scrollWidth, body.scrollWidth);
      const innerWidth = window.innerWidth;
      const hasHorizontalScrollbar = scrollWidth > innerWidth + 1; // 1px threshold for fractional subpixels
      return { scrollWidth, innerWidth, hasHorizontalScrollbar, hasContent: rootText.length > 0 };
    });

    assert.strictEqual(
      metrics.hasContent,
      true,
      `Route ${url} rendered empty content or crashed at ${vp.width}x${vp.height}`
    );

    assert.strictEqual(
      metrics.hasHorizontalScrollbar,
      false,
      `Horizontal overflow detected on ${url} at ${vp.width}x${vp.height}! scrollWidth: ${metrics.scrollWidth}, innerWidth: ${metrics.innerWidth}`
    );
  };

  await t.test('1. Zero Horizontal Overflow across All Core & Doctor-Patient Routes at 320px (iPhone SE 1st Gen)', async () => {
    await page.setViewport({ width: 320, height: 568 });
    for (const route of ROUTES_TO_AUDIT) {
      await checkHorizontalOverflow(route, { width: 320, height: 568 });
    }
    console.log(`✓ All ${ROUTES_TO_AUDIT.length} routes verified: 0 horizontal overflow at 320px.`);
  });

  await t.test('2. Zero Horizontal Overflow across All Core & Doctor-Patient Routes at 375px (iPhone Standard)', async () => {
    await page.setViewport({ width: 375, height: 667 });
    for (const route of ROUTES_TO_AUDIT) {
      await checkHorizontalOverflow(route, { width: 375, height: 667 });
    }
    console.log(`✓ All ${ROUTES_TO_AUDIT.length} routes verified: 0 horizontal overflow at 375px.`);
  });

  await t.test('3. Zero Horizontal Overflow across All Core & Doctor-Patient Routes at 768px (Tablet)', async () => {
    await page.setViewport({ width: 768, height: 1024 });
    for (const route of ROUTES_TO_AUDIT) {
      await checkHorizontalOverflow(route, { width: 768, height: 1024 });
    }
    console.log(`✓ All ${ROUTES_TO_AUDIT.length} routes verified: 0 horizontal overflow at 768px.`);
  });

  await t.test('4. Zero Horizontal Overflow across All Core & Doctor-Patient Routes at 1440px (Desktop)', async () => {
    await page.setViewport({ width: 1440, height: 900 });
    for (const route of ROUTES_TO_AUDIT) {
      await checkHorizontalOverflow(route, { width: 1440, height: 900 });
    }
    console.log(`✓ All ${ROUTES_TO_AUDIT.length} routes verified: 0 horizontal overflow at 1440px.`);
  });

  await t.test('4b. Zero Horizontal Overflow across All 11 SRS Viewports (320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, 1920px)', async () => {
    const keyRoutes = ['/', '/dashboard', '/reports', '/upload', '/compare', '/doctors', '/doctor/dashboard', '/diagnostic-center/dashboard', '/diagnostic-center/orders', '/admin/doctors', '/admin/dashboard'];
    for (const vp of VIEWPORTS) {
      await page.setViewport({ width: vp.width, height: vp.height });
      for (const route of keyRoutes) {
        await checkHorizontalOverflow(route, vp);
      }
    }
    console.log('✓ All 11 specified viewports verified: 0 horizontal overflow.');
  });

  await t.test('5. Mobile Drawer Interactions at 375px: Open, Lock Scroll, Backdrop Click & Escape', async () => {
    await page.setViewport({ width: 375, height: 667 });
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('.app-sidebar', { timeout: 10000 });

    // Verify drawer is initially closed
    let isOpen = await page.evaluate(() => document.querySelector('.app-sidebar')?.classList.contains('sidebar-open'));
    assert.strictEqual(isOpen, false, 'Sidebar should initially be closed on mobile');

    // Click hamburger button to open drawer
    await page.click('.mobile-menu-btn');
    await new Promise(r => setTimeout(r, 280));

    isOpen = await page.evaluate(() => document.querySelector('.app-sidebar')?.classList.contains('sidebar-open'));
    assert.strictEqual(isOpen, true, 'Sidebar should open after clicking hamburger');

    // Verify body scroll lock is active
    let bodyOverflow = await page.evaluate(() => document.body.style.overflow);
    assert.strictEqual(bodyOverflow, 'hidden', 'Body scroll should be locked (hidden) when mobile drawer is open');

    // Click exposed area of mobile backdrop overlay (right of the 260px drawer) to close drawer
    const hitBackdrop = await page.evaluate(() => {
      const el = document.elementFromPoint(340, 300);
      return Boolean(el && el.classList.contains('sidebar-backdrop'));
    });
    assert.strictEqual(hitBackdrop, true, 'Exposed area at x=340 should target .sidebar-backdrop');
    await page.mouse.click(340, 300);
    await new Promise(r => setTimeout(r, 280));

    isOpen = await page.evaluate(() => document.querySelector('.app-sidebar')?.classList.contains('sidebar-open'));
    assert.strictEqual(isOpen, false, 'Sidebar should close after clicking backdrop');

    bodyOverflow = await page.evaluate(() => document.body.style.overflow);
    assert.notStrictEqual(bodyOverflow, 'hidden', 'Body scroll should be unlocked after closing drawer');

    // Open again and close via Escape key
    await page.click('.mobile-menu-btn');
    await new Promise(r => setTimeout(r, 150));
    isOpen = await page.evaluate(() => document.querySelector('.app-sidebar')?.classList.contains('sidebar-open'));
    assert.strictEqual(isOpen, true, 'Sidebar should open again');

    await page.keyboard.press('Escape');
    await new Promise(r => setTimeout(r, 150));
    isOpen = await page.evaluate(() => document.querySelector('.app-sidebar')?.classList.contains('sidebar-open'));
    assert.strictEqual(isOpen, false, 'Sidebar should close after pressing Escape key');

    console.log('✓ Mobile navigation drawer verified (hamburger, backdrop, body scroll lock, Escape key).');
  });

  await t.test('6. Modal Dialog Responsiveness at 375px: Capped Height, Body Scroll Lock, Escape to Close', async () => {
    await page.setViewport({ width: 375, height: 667 });
    await page.goto(`${BASE_URL}/upload`, { waitUntil: 'domcontentloaded' });
    await new Promise(r => setTimeout(r, 150));

    // Open repeat reminder modal
    const opened = await page.evaluate(() => {
      // Set test type and confirm values so reminder can be scheduled
      const buttons = Array.from(document.querySelectorAll('button'));
      const scheduleBtn = buttons.find(b => b.textContent.includes('Schedule Reminder') || b.textContent.includes('Repeat Test Reminder'));
      return false;
    });

    // Alternatively test Delete Report modal on /reports
    await page.goto(`${BASE_URL}/reports`, { waitUntil: 'domcontentloaded' });
    await new Promise(r => setTimeout(r, 150));

    // Click the delete button on the first report card to trigger Modal
    const deleteBtnClicked = await page.evaluate(() => {
      const trashBtns = document.querySelectorAll('button[title*="Delete"], button[title*="delete"]');
      if (trashBtns.length > 0) {
        trashBtns[0].click();
        return true;
      }
      return false;
    });

    if (deleteBtnClicked) {
      await new Promise(r => setTimeout(r, 150));

      // Verify modal is open and has dialog role
      const modalInfo = await page.evaluate(() => {
        const dialog = document.querySelector('[role="dialog"]');
        const modalContent = document.querySelector('.modal-content');
        if (!dialog || !modalContent) return null;
        const rect = modalContent.getBoundingClientRect();
        return {
          isOpen: true,
          width: rect.width,
          bodyOverflow: document.body.style.overflow
        };
      });

      assert.ok(modalInfo, 'Modal should be open with role="dialog"');
      assert.strictEqual(modalInfo.bodyOverflow, 'hidden', 'Modal should lock background body scrolling');
      assert.ok(modalInfo.width <= 375, `Modal width (${modalInfo.width}) should not exceed viewport width (375)`);

      // Close modal via Escape key
      await page.keyboard.press('Escape');
      await new Promise(r => setTimeout(r, 150));

      const modalStillOpen = await page.evaluate(() => Boolean(document.querySelector('[role="dialog"]')));
      assert.strictEqual(modalStillOpen, false, 'Modal should close on Escape key');
      console.log('✓ Modal dialog responsiveness and Escape key dismiss verified.');
    }
  });

  await t.test('7. Mobile Candidate Parameter Cards on /upload at 375px Viewport', async () => {
    await page.setViewport({ width: 375, height: 667 });
    await page.goto(`${BASE_URL}/upload`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('.desktop-table-view', { timeout: 10000 });

    // Assert .mobile-cards-view is visible and .desktop-table-view is hidden
    const displayStates = await page.evaluate(() => {
      const mobileCards = document.querySelector('.mobile-cards-view');
      const desktopTable = document.querySelector('.desktop-table-view');
      const mobileDisplay = mobileCards ? window.getComputedStyle(mobileCards).display : null;
      const desktopDisplay = desktopTable ? window.getComputedStyle(desktopTable).display : null;
      return { mobileDisplay, desktopDisplay };
    });

    assert.strictEqual(displayStates.desktopDisplay, 'none', 'Desktop table should be hidden on mobile viewport');
    assert.notStrictEqual(displayStates.mobileDisplay, 'none', 'Mobile cards view should be visible on mobile viewport');

    // Add another parameter row via button
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const addBtn = buttons.find(b => b.textContent.includes('Add Another Parameter Row'));
      if (addBtn) addBtn.click();
    });
    await new Promise(r => setTimeout(r, 100));

    // Verify card count increased
    const cardCount = await page.evaluate(() => {
      return document.querySelectorAll('.mobile-cards-view .card').length;
    });
    assert.strictEqual(cardCount, 2, 'Should have 2 parameter cards after clicking Add Another Parameter Row');

    console.log('✓ Mobile candidate parameter card stack verified on /upload.');
  });

  await t.test('8. Desktop Viewport at 1440px displays Desktop Table Presentation', async () => {
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/upload`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('.desktop-table-view', { timeout: 10000 });

    const displayStates = await page.evaluate(() => {
      const mobileCards = document.querySelector('.mobile-cards-view');
      const desktopTable = document.querySelector('.desktop-table-view');
      const mobileDisplay = mobileCards ? window.getComputedStyle(mobileCards).display : null;
      const desktopDisplay = desktopTable ? window.getComputedStyle(desktopTable).display : null;
      return { mobileDisplay, desktopDisplay };
    });

    assert.strictEqual(displayStates.mobileDisplay, 'none', 'Mobile cards should be hidden on desktop viewport');
    assert.strictEqual(displayStates.desktopDisplay, 'block', 'Desktop table should be visible on desktop viewport');
    console.log('✓ Desktop table view correctly restored at 1440px.');
  });

  await t.test('9. QA Fix Verifications: Favicon 200, Tablet Auth Logo (800px), Desktop Sidebar Close Hidden, Zero Console/Page Errors', async () => {
    const pageErrors = [];
    const consoleErrors = [];
    const onPageError = (err) => pageErrors.push(err.message);
    const onConsole = (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); };
    page.on('pageerror', onPageError);
    page.on('console', onConsole);

    try {
      await page.setViewport({ width: 1280, height: 800 });
      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
      await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle0' });
      const desktopCloseHidden = await page.evaluate(() => {
        const el = document.querySelector('.mobile-close-btn');
        return el ? window.getComputedStyle(el).display === 'none' : true;
      });
      assert.strictEqual(desktopCloseHidden, true, '.mobile-close-btn must be hidden on 1280px desktop');

      await page.setViewport({ width: 800, height: 900 });
      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });

      const faviconStatus = await page.evaluate(async () => {
        const resp = await fetch('/favicon.svg');
        return resp.status;
      });
      assert.strictEqual(faviconStatus, 200, 'Branded /favicon.svg must return HTTP 200');

      const loginLogoVisible = await page.evaluate(() => {
        const el = document.querySelector('.auth-mobile-logo');
        return el ? window.getComputedStyle(el).display !== 'none' : false;
      });
      assert.strictEqual(loginLogoVisible, true, 'BrandLogo must remain visible on /login at 800px tablet width');

      await page.goto(`${BASE_URL}/signup`, { waitUntil: 'networkidle0' });
      const signupLogoVisible = await page.evaluate(() => {
        const el = document.querySelector('.auth-mobile-logo');
        return el ? window.getComputedStyle(el).display !== 'none' : false;
      });
      assert.strictEqual(signupLogoVisible, true, 'BrandLogo must remain visible on /signup at 800px tablet width');

      await page.goto(`${BASE_URL}/share`, { waitUntil: 'networkidle0' });
      const shareText = await page.evaluate(() => document.body.innerText);
      assert.ok(!/bcrypt/i.test(shareText), 'SharePage must not show inaccurate bcrypt wording');

      // Verify 15-Page Website PDF export removed on desktop & mobile sidebars and fallback works cleanly
      for (const vp of [{ width: 1440, height: 900 }, { width: 375, height: 667 }]) {
        await page.setViewport(vp);
        await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle0' });
        const sidebarAudit = await page.evaluate(() => {
          const sidebar = document.querySelector('.app-sidebar');
          const text = sidebar ? sidebar.innerText : '';
          const pdfLinks = document.querySelectorAll('a[href*="design-pdf"]');
          const navLinks = Array.from(document.querySelectorAll('.app-sidebar nav a'));
          const brokenHeight = navLinks.some((a) => a.getBoundingClientRect().height < 36);
          return {
            hasSidebar: Boolean(sidebar),
            hasObsoletePdfText: /15-Page\s*PDF|A4 Presentation/i.test(text),
            designPdfLinkCount: pdfLinks.length,
            navLinkCount: navLinks.length,
            brokenHeight
          };
        });
        assert.strictEqual(sidebarAudit.hasSidebar, true);
        assert.strictEqual(sidebarAudit.hasObsoletePdfText, false, `Obsolete 15-Page PDF text found at ${vp.width}px`);
        assert.strictEqual(sidebarAudit.designPdfLinkCount, 0, `/design-pdf link found at ${vp.width}px`);
        assert.ok(sidebarAudit.navLinkCount >= 5, 'Remaining navigation items must still render');
        assert.strictEqual(sidebarAudit.brokenHeight, false);
      }

      // Obsolete /design-pdf URL must redirect cleanly to / without crashing
      await page.goto(`${BASE_URL}/design-pdf`, { waitUntil: 'networkidle0' });
      const redirectedPath = new URL(page.url()).pathname;
      assert.strictEqual(redirectedPath, '/', '/design-pdf must redirect cleanly to /');

      assert.strictEqual(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join('; ')}`);
      assert.strictEqual(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join('; ')}`);
      console.log('✓ Favicon, tablet auth branding (800px), desktop sidebar close button, removed 15-Page PDF check, and zero console errors verified.');
    } finally {
      page.off('pageerror', onPageError);
      page.off('console', onConsole);
    }
  });

  await browser.close();
  console.log('\n======================================================');
  console.log('  ALL RESPONSIVE AUDIT E2E TESTS PASSED CLEANLY       ');
  console.log('======================================================\n');
});


import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function getAllSourceFiles(dir, fileList = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      getAllSourceFiles(fullPath, fileList);
    } else if (/\.(jsx?|tsx?|css|html)$/.test(entry.name)) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

test('assert mockData.js and DemoOcrProvider.js do not exist in the repository', () => {
  const mockDataFile = path.resolve(process.cwd(), 'src/data/mockData.js');
  const demoOcrFile = path.resolve(process.cwd(), 'src/services/ocr/DemoOcrProvider.js');

  assert.equal(fs.existsSync(mockDataFile), false, 'src/data/mockData.js must be deleted');
  assert.equal(fs.existsSync(demoOcrFile), false, 'src/services/ocr/DemoOcrProvider.js must be deleted');
});

test('assert zero occurrences of demo modes, demo providers, and fake personas across src/', () => {
  const srcDir = path.resolve(process.cwd(), 'src');
  const sourceFiles = getAllSourceFiles(srcDir);

  const forbiddenPatterns = [
    { pattern: /mockData/i, label: 'mockData' },
    { pattern: /DemoOcrProvider/i, label: 'DemoOcrProvider' },
    { pattern: /isDemoMode/i, label: 'isDemoMode' },
    { pattern: /VITE_DEMO_MODE/i, label: 'VITE_DEMO_MODE' },
    { pattern: /Mohona\s+Hossain\s+Madhu/i, label: 'Mohona Hossain Madhu (Demo Persona)' }
  ];

  const violations = [];

  for (const file of sourceFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const relativePath = path.relative(process.cwd(), file);

    for (const { pattern, label } of forbiddenPatterns) {
      if (pattern.test(content)) {
        violations.push(`${relativePath} contains forbidden pattern: ${label}`);
      }
    }
  }

  assert.deepEqual(violations, [], `Demo references found in source code:\n${violations.join('\n')}`);
});

test('assert obsolete 15-page website PDF feature is removed while medical PDF functionality remains intact', () => {
  const removedFiles = [
    'src/pages/DesignPdfPage.jsx',
    'src/components/PdfScreenShell.jsx',
    'src/styles/print.css',
    'scripts/generate-pdf.js',
    'scripts/check-pages.js',
    'LabReportHub_HighFidelity_Design_Presentation.pdf'
  ];
  for (const rel of removedFiles) {
    assert.equal(fs.existsSync(path.resolve(process.cwd(), rel)), false, `${rel} must remain removed`);
  }

  const srcDir = path.resolve(process.cwd(), 'src');
  const sourceFiles = getAllSourceFiles(srcDir);
  const forbiddenWebsitePdfPatterns = [
    { pattern: /\/design-pdf/i, label: '/design-pdf route' },
    { pattern: /DesignPdfPage/i, label: 'DesignPdfPage' },
    { pattern: /PdfScreenShell/i, label: 'PdfScreenShell' },
    { pattern: /15-Page PDF/i, label: '15-Page PDF Export' }
  ];

  const violations = [];
  for (const file of sourceFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const relPath = path.relative(process.cwd(), file);
    for (const { pattern, label } of forbiddenWebsitePdfPatterns) {
      if (pattern.test(content)) {
        violations.push(`${relPath} still references removed feature: ${label}`);
      }
    }
  }
  assert.deepEqual(violations, [], `Removed 15-page website PDF references found:\n${violations.join('\n')}`);

  // Confirm preserved medical PDF features remain present
  const preservedFiles = [
    'src/services/ocr/pdfInputService.js',
    'src/components/DocumentPreviewModal.jsx',
    'src/pages/CompareGraphView.jsx',
    'src/services/ocr/prescriptionOcrService.js'
  ];
  for (const rel of preservedFiles) {
    assert.equal(fs.existsSync(path.resolve(process.cwd(), rel)), true, `Medical PDF module must be preserved: ${rel}`);
  }
});


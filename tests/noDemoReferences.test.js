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


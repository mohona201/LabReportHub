import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';

const rootDir = process.cwd();
const ocrDir = path.join(rootDir, 'public', 'ocr');
const coreDir = path.join(ocrDir, 'tesseract-core');
const langDir = path.join(ocrDir, 'lang-data');
const pdfDir = path.join(rootDir, 'public', 'pdf');

fs.mkdirSync(coreDir, { recursive: true });
fs.mkdirSync(langDir, { recursive: true });
fs.mkdirSync(pdfDir, { recursive: true });

// 1. Copy Tesseract worker
const tesseractWorkerSrc = path.join(rootDir, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js');
if (fs.existsSync(tesseractWorkerSrc)) {
  fs.copyFileSync(tesseractWorkerSrc, path.join(ocrDir, 'worker.min.js'));
  console.log('✓ Copied worker.min.js');
}

// 2. Copy Tesseract-core files
const tesseractCoreSrcDir = path.join(rootDir, 'node_modules', 'tesseract.js-core');
if (fs.existsSync(tesseractCoreSrcDir)) {
  const files = fs.readdirSync(tesseractCoreSrcDir).filter(f => f.startsWith('tesseract-core'));
  for (const f of files) {
    fs.copyFileSync(path.join(tesseractCoreSrcDir, f), path.join(coreDir, f));
  }
  console.log(`✓ Copied ${files.length} tesseract-core files`);
}

// 3. Copy PDF.js worker
const pdfWorkerSrc = path.join(rootDir, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs');
if (fs.existsSync(pdfWorkerSrc)) {
  fs.copyFileSync(pdfWorkerSrc, path.join(pdfDir, 'pdf.worker.min.mjs'));
  console.log('✓ Copied pdf.worker.min.mjs');
}

// 4. Download language files if missing
function downloadLangFile(langCode) {
  const dest = path.join(langDir, `${langCode}.traineddata.gz`);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 100000) {
    console.log(`✓ ${langCode}.traineddata.gz already exists`);
    return Promise.resolve();
  }

  const url = `https://tessdata.projectnaptha.com/4.0.0/${langCode}.traineddata.gz`;
  console.log(`Downloading ${url}...`);

  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        fs.unlink(dest, () => {});
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      res.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log(`✓ Finished downloading ${langCode}.traineddata.gz`);
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
}

await downloadLangFile('eng');
await downloadLangFile('ben');
console.log('OCR static assets verified successfully.');


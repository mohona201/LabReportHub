/**
 * Client-Side Image and Document File Preprocessing
 * Validates magic bytes, enforces 10 MB limits, and prepares clean canvases for OCR.
 */

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const SUPPORTED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
export const SUPPORTED_EXTENDED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.bmp', '.gif'];
export const SUPPORTED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/jpg'
];
export const SUPPORTED_EXTENDED_MIME_TYPES = [
  ...SUPPORTED_MIME_TYPES,
  'image/webp',
  'image/bmp',
  'image/gif'
];

/**
 * Validates file size, extension, and magic bytes.
 */
export async function validateDocumentFile(file, options = {}) {
  const { allowExtendedImages = false } = options;
  const allowedExts = allowExtendedImages ? SUPPORTED_EXTENDED_EXTENSIONS : SUPPORTED_EXTENSIONS;
  const allowedMimes = allowExtendedImages ? SUPPORTED_EXTENDED_MIME_TYPES : SUPPORTED_MIME_TYPES;

  if (!file) {
    throw new Error('No file provided for inspection.');
  }

  // 1. Size check
  if (file.size > MAX_FILE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(`File size (${sizeMb} MB) exceeds the 10 MB limit.`);
  }

  // 2. Extension check
  const lowerName = (file.name || '').toLowerCase();
  const hasValidExt = allowedExts.some(ext => lowerName.endsWith(ext));
  if (!hasValidExt) {
    throw new Error('Unsupported file extension. Please select a PDF, JPG, JPEG, or PNG file.');
  }

  // 3. MIME type check
  const mimeType = (file.type || '').toLowerCase();
  if (mimeType && !allowedMimes.includes(mimeType)) {
    throw new Error(`Unsupported MIME type: ${mimeType}. Expected PDF or image.`);
  }

  // 4. Inspect magic bytes where FileReader is available
  if (typeof FileReader !== 'undefined') {
    const headerBuffer = await readFileHeader(file, 12);
    const signatureType = detectSignature(headerBuffer, { allowExtendedImages });
    if (!signatureType) {
      throw new Error('File contents do not match a valid PDF, JPEG, or PNG signature.');
    }
    return {
      isValid: true,
      fileType: signatureType,
      fileName: file.name,
      fileSize: file.size
    };
  }

  // Fallback for non-browser unit tests
  const detectedType = lowerName.endsWith('.pdf') ? 'pdf' : 'image';
  return {
    isValid: true,
    fileType: detectedType,
    fileName: file.name,
    fileSize: file.size
  };
}

/**
 * Reads the first N bytes of a file.
 */
function readFileHeader(file, byteCount = 8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const slice = file.slice(0, byteCount);
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file signature.'));
    reader.readAsArrayBuffer(slice);
  });
}

/**
 * Detects format from magic bytes.
 */
export function detectSignature(bytes, options = {}) {
  const { allowExtendedImages = false } = options;
  if (!bytes || bytes.length < 3) return null;

  // PDF: %PDF (0x25, 0x50, 0x44, 0x46)
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'pdf';
  }

  // JPEG: 0xFF, 0xD8, 0xFF
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
    return 'image';
  }

  // PNG: 0x89, 0x50, 0x4E, 0x47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
    return 'image';
  }

  if (allowExtendedImages) {
    // WEBP: RIFF....WEBP
    if (
      bytes.length >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    ) {
      return 'image';
    }
    // GIF: GIF8
    if (bytes.length >= 4 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
      return 'image';
    }
    // BMP: BM
    if (bytes[0] === 0x42 && bytes[1] === 0x4D) {
      return 'image';
    }
  }

  return null;
}

/**
 * Decodes image file to an HTML Canvas with safe dimension capping and contrast enhancement.
 * Ensures the original file is not modified.
 */
export async function prepareImageCanvas(imageFile) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('prepareImageCanvas requires a browser DOM environment.');
  }

  let imageBitmap = null;
  if (typeof createImageBitmap !== 'undefined') {
    try {
      imageBitmap = await createImageBitmap(imageFile);
    } catch {
      // Fallback to Image element if createImageBitmap is unavailable or fails
    }
  }

  let sourceWidth = 0;
  let sourceHeight = 0;
  let sourceElement = imageBitmap;

  if (!imageBitmap) {
    sourceElement = await loadImageElement(imageFile);
    sourceWidth = sourceElement.naturalWidth || sourceElement.width;
    sourceHeight = sourceElement.naturalHeight || sourceElement.height;
  } else {
    sourceWidth = imageBitmap.width;
    sourceHeight = imageBitmap.height;
  }

  if (!sourceWidth || !sourceHeight) {
    throw new Error('Unable to determine image dimensions for OCR preprocessing.');
  }

  // Calculate target dimensions:
  // Cap at 3000px maximum to avoid mobile browser GPU/memory exhaustion.
  // Upscale if smaller than 1200px to improve OCR character edge clarity.
  const MAX_DIMENSION = 3000;
  const MIN_TARGET_DIMENSION = 1400;

  let targetWidth = sourceWidth;
  let targetHeight = sourceHeight;

  const maxEdge = Math.max(sourceWidth, sourceHeight);
  const minEdge = Math.min(sourceWidth, sourceHeight);

  if (maxEdge > MAX_DIMENSION) {
    const scale = MAX_DIMENSION / maxEdge;
    targetWidth = Math.round(sourceWidth * scale);
    targetHeight = Math.round(sourceHeight * scale);
  } else if (minEdge < 800) {
    const scale = Math.min(2.5, MIN_TARGET_DIMENSION / minEdge);
    targetWidth = Math.round(sourceWidth * scale);
    targetHeight = Math.round(sourceHeight * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Failed to acquire 2D rendering context for OCR canvas.');
  }

  // Fill canvas with clean white background in case of PNG transparency
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(sourceElement, 0, 0, targetWidth, targetHeight);

  // Apply mild contrast stretching to sharpen dark characters on light background
  try {
    enhanceContrast(ctx, targetWidth, targetHeight);
  } catch (err) {
    // If pixel manipulation fails due to security or canvas limits, fallback to standard draw
    console.warn('Contrast enhancement skipped:', err.message);
  }

  const cleanup = () => {
    if (imageBitmap && typeof imageBitmap.close === 'function') {
      imageBitmap.close();
    }
    canvas.width = 0;
    canvas.height = 0;
  };

  return {
    canvas,
    width: targetWidth,
    height: targetHeight,
    cleanup
  };
}

/**
 * Fallback image loader using standard Image element.
 */
function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image document.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Mild contrast and luminance normalization for OCR legibility.
 */
function enhanceContrast(ctx, width, height) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const len = data.length;

  for (let i = 0; i < len; i += 4) {
    // Standard human eye perceived luminance: Y = 0.299R + 0.587G + 0.114B
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    // Gentle linear contrast stretch
    const enhanced = gray > 200 ? 255 : (gray < 70 ? Math.max(0, gray * 0.8) : gray);
    data[i] = enhanced;
    data[i + 1] = enhanced;
    data[i + 2] = enhanced;
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Assesses brightness, contrast, and low-resolution risk on a canvas for prescription review warnings.
 */
export function assessCanvasQuality(ctx, width, height) {
  const imgData = ctx.getImageData(0, 0, width, height).data;
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  const stride = Math.max(1, Math.floor((width * height) / 45000));

  for (let i = 0; i < imgData.length; i += 4 * stride) {
    const gray = 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
    sum += gray;
    sumSq += gray * gray;
    count++;
  }

  const meanBrightness = count > 0 ? sum / count : 128;
  const variance = count > 0 ? Math.max(0, sumSq / count - meanBrightness * meanBrightness) : 0;
  const contrastStd = Math.sqrt(variance);
  const warnings = [];

  if (Math.min(width, height) < 500) {
    warnings.push('Low resolution image: handwritten dosages and drug names may require manual zooming.');
  }
  if (meanBrightness < 90) {
    warnings.push('Image is dimly lit or underexposed; normalized contrast applied for legibility.');
  }
  if (contrastStd < 24) {
    warnings.push('Faint pen contrast detected against background paper.');
  }

  return {
    width,
    height,
    meanBrightness: Math.round(meanBrightness * 10) / 10,
    contrastStd: Math.round(contrastStd * 10) / 10,
    warnings
  };
}

/**
 * Prescription-specialized illumination normalization: reduces shadows while preserving thin cursive ink strokes.
 */
function normalizePrescriptionCanvasLighting(ctx, width, height) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const totalPixels = width * height;
  const lum = new Float32Array(totalPixels);

  let minL = 255;
  let maxL = 0;
  for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
    const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    lum[p] = g;
    if (g < minL) minL = g;
    if (g > maxL) maxL = g;
  }

  const range = maxL - minL;
  const scale = range > 18 ? 255 / range : 1;

  for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
    const stretched = Math.min(255, Math.max(0, (lum[p] - minL) * scale));
    // Gentle paper lift without deleting light pen strokes
    const val = stretched > 215 ? 255 : stretched;
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Decodes and prepares a prescription image canvas with quality assessment and shadow-safe normalization.
 */
export async function preparePrescriptionCanvas(imageFile) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('preparePrescriptionCanvas requires a browser DOM environment.');
  }

  let imageBitmap = null;
  if (typeof createImageBitmap !== 'undefined') {
    try {
      imageBitmap = await createImageBitmap(imageFile);
    } catch {
      // Fallback below
    }
  }

  let sourceElement = imageBitmap;
  let sourceWidth = 0;
  let sourceHeight = 0;
  if (!imageBitmap) {
    sourceElement = await loadImageElement(imageFile);
    sourceWidth = sourceElement.naturalWidth || sourceElement.width;
    sourceHeight = sourceElement.naturalHeight || sourceElement.height;
  } else {
    sourceWidth = imageBitmap.width;
    sourceHeight = imageBitmap.height;
  }

  if (!sourceWidth || !sourceHeight) {
    throw new Error('Unable to read image dimensions for prescription OCR.');
  }

  const MAX_DIMENSION = 2400;
  const MIN_TARGET_DIMENSION = 1200;
  let targetWidth = sourceWidth;
  let targetHeight = sourceHeight;

  const maxEdge = Math.max(sourceWidth, sourceHeight);
  const minEdge = Math.min(sourceWidth, sourceHeight);
  if (maxEdge > MAX_DIMENSION) {
    const ratio = MAX_DIMENSION / maxEdge;
    targetWidth = Math.round(sourceWidth * ratio);
    targetHeight = Math.round(sourceHeight * ratio);
  } else if (minEdge < 800) {
    const ratio = Math.min(2.2, MIN_TARGET_DIMENSION / minEdge);
    targetWidth = Math.round(sourceWidth * ratio);
    targetHeight = Math.round(sourceHeight * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Failed to create rendering context for prescription canvas.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(sourceElement, 0, 0, targetWidth, targetHeight);

  const quality = assessCanvasQuality(ctx, targetWidth, targetHeight);
  try {
    normalizePrescriptionCanvasLighting(ctx, targetWidth, targetHeight);
  } catch (err) {
    console.warn('Prescription lighting normalization skipped:', err.message);
  }

  return {
    canvas,
    width: targetWidth,
    height: targetHeight,
    quality,
    cleanup: () => {
      if (imageBitmap && typeof imageBitmap.close === 'function') {
        imageBitmap.close();
      }
      canvas.width = 0;
      canvas.height = 0;
    }
  };
}


import { parseAndSanitizeSVG, wrapRasterAsTileSource } from './parser';
import { TileSource } from './types';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

type DetectedKind = 'svg' | 'png' | 'jpeg' | 'webp' | null;

function matchBytes(bytes: Uint8Array, offset: number, sig: number[]): boolean {
  if (bytes.length < offset + sig.length) return false;
  for (let i = 0; i < sig.length; i += 1) {
    if (bytes[offset + i] !== sig[i]) return false;
  }
  return true;
}

export async function detectFileContentType(file: File): Promise<DetectedKind> {
  const headerBuf = await file.slice(0, 512).arrayBuffer();
  const bytes = new Uint8Array(headerBuf);

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (matchBytes(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'png';
  }

  // JPEG: FF D8 FF
  if (matchBytes(bytes, 0, [0xff, 0xd8, 0xff])) {
    return 'jpeg';
  }

  // WebP: RIFF....WEBP
  if (
    matchBytes(bytes, 0, [0x52, 0x49, 0x46, 0x46]) &&
    matchBytes(bytes, 8, [0x57, 0x45, 0x42, 0x50])
  ) {
    return 'webp';
  }

  // SVG: text check for <svg or <?xml / <!DOCTYPE svg
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const headText = decoder.decode(bytes).replace(/^\uFEFF/, '').trimStart();
  if (
    headText.startsWith('<svg') ||
    headText.startsWith('<?xml') ||
    headText.startsWith('<!DOCTYPE svg') ||
    /<svg[\s>]/i.test(headText)
  ) {
    return 'svg';
  }

  // Also check if entire file is small text SVG with leading comments
  if (file.size < 256 * 1024) {
    const fullText = await file.text();
    if (/<svg[\s>]/i.test(fullText)) {
      return 'svg';
    }
  }

  return null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function measureRasterImage(
  dataUrl: string,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      } else {
        reject(new Error('Corrupt image: dimensions are zero.'));
      }
    };
    img.onerror = () =>
      reject(new Error('Corrupt image file: browser could not decode image data.'));
    img.src = dataUrl;
  });
}

export async function processUploadedFile(file: File): Promise<TileSource> {
  if (file.size === 0) {
    throw new Error('The selected file is empty.');
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(`File is too large (${mb} MB). Maximum allowed size is 10 MB.`);
  }

  const detected = await detectFileContentType(file);
  if (!detected) {
    throw new Error(
      'Unsupported file format. Please upload a valid SVG, PNG, JPEG, or WebP image.',
    );
  }

  if (detected === 'svg') {
    const text = await file.text();
    return parseAndSanitizeSVG(text, file.name, file.size);
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  // Normalize MIME prefix in data URL based on actual content signature
  const mime =
    detected === 'png'
      ? 'image/png'
      : detected === 'jpeg'
        ? 'image/jpeg'
        : 'image/webp';
  const base64Part = rawDataUrl.split(',')[1] ?? '';
  const normalizedDataUrl = `data:${mime};base64,${base64Part}`;
  const { width, height } = await measureRasterImage(normalizedDataUrl);

  return wrapRasterAsTileSource({
    dataUrl: normalizedDataUrl,
    pixelWidth: width,
    pixelHeight: height,
    filename: file.name,
    fileSizeBytes: file.size,
  });
}

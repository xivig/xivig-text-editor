import path from 'node:path';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';

/**
 * Extracts a target file or folder path from command-line arguments (process.argv).
 * Skips the executable, electron flags (--...), and relative root pointers ('.').
 */
export function extractPathFromArgv(argv: string[]): string | null {
  if (!Array.isArray(argv) || argv.length <= 1) return null;
  for (let i = 1; i < argv.length; i++) {
    const candidate = argv[i];
    if (!candidate) continue;
    if (
      candidate.startsWith('--') ||
      candidate.startsWith('-') ||
      candidate === '.' ||
      candidate === './' ||
      candidate === '.\\'
    ) {
      continue;
    }
    try {
      const resolved = path.resolve(candidate);
      if (fsSync.existsSync(resolved)) {
        return resolved;
      }
    } catch {}
  }
  return null;
}

export type SupportedEncoding = 'UTF-8' | 'UTF-8 with BOM' | 'UTF-16 LE' | 'Windows 1252';

// Windows-1252 bytes 0x80–0x9F mapped to Unicode code points
const CP1252_EXTRA_TO_UNICODE: Record<number, number> = {
  0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x0192, 0x84: 0x201e, 0x85: 0x2026,
  0x86: 0x2020, 0x87: 0x2021, 0x88: 0x02c6, 0x89: 0x2030, 0x8a: 0x0160,
  0x8b: 0x2039, 0x8c: 0x0152, 0x8e: 0x017d, 0x91: 0x2018, 0x92: 0x2019,
  0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014,
  0x98: 0x02dc, 0x99: 0x2122, 0x9a: 0x0161, 0x9b: 0x203a, 0x9c: 0x0153,
  0x9e: 0x017e, 0x9f: 0x0178,
};

const UNICODE_TO_CP1252_EXTRA: Record<number, number> = Object.fromEntries(
  Object.entries(CP1252_EXTRA_TO_UNICODE).map(([b, cp]) => [cp, Number(b)])
);

export function normalizeEncoding(encoding?: string): SupportedEncoding | undefined {
  if (!encoding) return undefined;
  const norm = encoding.trim().toLowerCase();
  if (norm === 'utf-8' || norm === 'utf8') return 'UTF-8';
  if (norm === 'utf-8 with bom' || norm === 'utf8bom') return 'UTF-8 with BOM';
  if (norm === 'utf-16 le' || norm === 'utf16le' || norm === 'utf-16le') return 'UTF-16 LE';
  if (norm === 'windows 1252' || norm === 'windows-1252' || norm === 'cp1252') return 'Windows 1252';
  return undefined;
}

export function detectBufferEncoding(buffer: Buffer): SupportedEncoding {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return 'UTF-8 with BOM';
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return 'UTF-16 LE';
  }
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return 'UTF-8';
  } catch {
    return 'Windows 1252';
  }
}

export function decodeFileBuffer(
  buffer: Buffer,
  requestedEncoding?: string
): { content: string; encoding: SupportedEncoding } {
  const encoding = normalizeEncoding(requestedEncoding) || detectBufferEncoding(buffer);
  switch (encoding) {
    case 'UTF-8 with BOM': {
      const sliced =
        buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf
          ? buffer.subarray(3)
          : buffer;
      return { content: sliced.toString('utf-8'), encoding };
    }
    case 'UTF-16 LE': {
      const sliced =
        buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe
          ? buffer.subarray(2)
          : buffer;
      return { content: sliced.toString('utf16le'), encoding };
    }
    case 'Windows 1252': {
      let out = '';
      for (let i = 0; i < buffer.length; i++) {
        const b = buffer[i];
        out += String.fromCharCode(CP1252_EXTRA_TO_UNICODE[b] ?? b);
      }
      return { content: out, encoding };
    }
    case 'UTF-8':
    default:
      return { content: buffer.toString('utf-8'), encoding: 'UTF-8' };
  }
}

export function encodeFileString(content: string, requestedEncoding?: string): Buffer {
  const encoding = normalizeEncoding(requestedEncoding) || 'UTF-8';
  switch (encoding) {
    case 'UTF-8 with BOM':
      return Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(content, 'utf-8')]);
    case 'UTF-16 LE':
      return Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(content, 'utf16le')]);
    case 'Windows 1252': {
      const bytes = new Uint8Array(content.length);
      for (let i = 0; i < content.length; i++) {
        const cp = content.charCodeAt(i);
        if (cp <= 0x7f || (cp >= 0xa0 && cp <= 0xff)) {
          bytes[i] = cp;
        } else {
          bytes[i] = UNICODE_TO_CP1252_EXTRA[cp] ?? 0x3f; // '?' for unrepresentable chars
        }
      }
      return Buffer.from(bytes);
    }
    case 'UTF-8':
    default:
      return Buffer.from(content, 'utf-8');
  }
}

/**
 * Reads file contents safely, encoding binary images (PNG, JPG, GIF, WebP, BMP, ICO)
 * into Base64 Data URLs so the renderer can display them natively in image viewers.
 * Detects or decodes text files using the requested encoding.
 */
export async function readFileContent(
  filePath: string,
  requestedEncoding?: string
): Promise<{ content: string; isBinary?: boolean; dataUrl?: string; encoding?: SupportedEncoding }> {
  const ext = path.extname(filePath).toLowerCase();
  const isBinaryImage = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.ico'].includes(ext);

  const buffer = await fs.readFile(filePath);

  if (isBinaryImage) {
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : ext === '.gif'
        ? 'image/gif'
        : ext === '.webp'
        ? 'image/webp'
        : ext === '.bmp'
        ? 'image/bmp'
        : ext === '.ico'
        ? 'image/x-icon'
        : 'application/octet-stream';

    const dataUrl = `data:${mime};base64,${buffer.toString('base64')}`;
    return { content: dataUrl, isBinary: true, dataUrl };
  }

  const decoded = decodeFileBuffer(buffer, requestedEncoding);
  return { content: decoded.content, isBinary: false, encoding: decoded.encoding };
}

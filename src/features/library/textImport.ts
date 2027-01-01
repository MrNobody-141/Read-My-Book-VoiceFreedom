export type ImportedSentence = {
  id: string;
  text: string;
  index: number;
};

export type ImportLimits = {
  maxCharacters: number;
  maxSentences: number;
};

export const DEFAULT_IMPORT_LIMITS: ImportLimits = {
  maxCharacters: 12 * 1024 * 1024,
  maxSentences: 250_000,
};

function stableHash(value: string): string {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) {
    const characterCode = value.charCodeAt(index);
    hash = Math.imul(hash, 33) + characterCode;
  }
  return (hash < 0 ? -hash : hash).toString(36);
}

export function cleanMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[^]*?```/g, (block) => block.replace(/```[^\n]*\n?|```/g, ''))
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/gm, '')
    .replace(/(^|\n)\s*[-*+]\s+/g, '$1')
    .replace(/(^|\n)\s*\d+[.)]\s+/g, '$1')
    .replace(/[*_~`]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function splitTextIntoSentences(
  text: string,
  limits: ImportLimits = DEFAULT_IMPORT_LIMITS,
): ImportedSentence[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];
  if (normalized.length > limits.maxCharacters) {
    throw new Error(`Text exceeds the ${limits.maxCharacters}-character import limit.`);
  }

  const segments = normalized
    .replace(/\n{2,}/g, '\n')
    .match(/[^.!?\n]+(?:[.!?]+(?=\s|$)|(?=$)|\n)/g) ?? [];

  const sentences: ImportedSentence[] = [];
  for (const segment of segments) {
    const clean = segment.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) continue;

    const index = sentences.length;
    sentences.push({
      id: `sentence-${stableHash(clean)}-${index}`,
      text: clean,
      index,
    });

    if (sentences.length >= limits.maxSentences) {
      throw new Error(`Text exceeds the ${limits.maxSentences}-sentence import limit.`);
    }
  }

  return sentences;
}

/* eslint-disable no-bitwise -- UTF-8/UTF-16 decoding requires byte masking. */
function decodeUtf16(bytes: Uint8Array, littleEndian: boolean): string {
  let result = '';
  for (let index = 0; index + 1 < bytes.length; index += 2) {
    const codeUnit = littleEndian
      ? bytes[index] | (bytes[index + 1] * 256)
      : (bytes[index] * 256) | bytes[index + 1];
    result += String.fromCharCode(codeUnit);
  }
  return result;
}

function decodeUtf8(bytes: Uint8Array): string {
  let result = '';
  let index = 0;

  while (index < bytes.length) {
    const first = bytes[index++];

    if (first < 0x80) {
      result += String.fromCharCode(first);
      continue;
    }

    if (first >= 0xc0 && first < 0xe0 && index < bytes.length) {
      const second = bytes[index++];
      result += String.fromCharCode(((first & 0x1f) * 64) + (second & 0x3f));
      continue;
    }

    if (first >= 0xe0 && first < 0xf0 && index + 1 < bytes.length) {
      const second = bytes[index++];
      const third = bytes[index++];
      result += String.fromCharCode(
        ((first & 0x0f) * 4096) + ((second & 0x3f) * 64) + (third & 0x3f),
      );
      continue;
    }

    if (first >= 0xf0 && index + 2 < bytes.length) {
      const second = bytes[index++];
      const third = bytes[index++];
      const fourth = bytes[index++];
      const codePoint =
        ((first & 0x07) * 262144) +
        ((second & 0x3f) * 4096) +
        ((third & 0x3f) * 64) +
        (fourth & 0x3f);
      const adjusted = codePoint - 0x10000;
      result += String.fromCharCode(
        0xd800 + (adjusted / 1024),
        0xdc00 + (adjusted % 1024),
      );
      continue;
    }

    result += '\uFFFD';
  }

  return result;
}

export function decodeTextBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);

  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return decodeUtf8(bytes.subarray(3));
  }

  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return decodeUtf16(bytes.subarray(2), true);
  }

  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return decodeUtf16(bytes.subarray(2), false);
  }

  return decodeUtf8(bytes);
}

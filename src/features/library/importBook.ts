import { Platform } from 'react-native';
import {
  pick,
  keepLocalCopy,
  types,
} from '@react-native-documents/picker';
import { cleanMarkdownForSpeech, decodeTextBuffer, splitTextIntoSentences } from './textImport';
import type { LocalBook, SupportedBookFormat } from './types';

export type PickedBookResult = {
  book: LocalBook;
  text: string;
};

const MAX_IMPORT_BYTES = 12 * 1024 * 1024;

function formatFromName(name: string): SupportedBookFormat | null {
  const extension = name.split('.').pop()?.toLowerCase();
  if (extension === 'txt') return 'txt';
  if (extension === 'md' || extension === 'markdown') return 'md';
  if (extension === 'epub') return 'epub';
  if (extension === 'pdf') return 'pdf';
  if (extension === 'docx') return 'docx';
  return null;
}

function createBookId(fileName: string, uri: string): string {
  const source = `${fileName}:${uri}:${Date.now()}`;
  let hash = 5381;
  for (let index = 0; index < source.length; index += 1) {
    hash = Math.imul(hash, 33) + source.charCodeAt(index);
  }
  return `book-${(hash < 0 ? -hash : hash).toString(36)}`;
}

export async function pickAndImportPlainText(): Promise<PickedBookResult | null> {
  if (Platform.OS !== 'android') {
    throw new Error('Local document import is currently available on Android only.');
  }

  try {
    const picked = await pick({
      mode: 'import',
      allowMultiSelection: false,
      type: [types.plainText, 'text/markdown'],
      allowVirtualFiles: false,
    });

    const file = picked[0];
    const fileName = file.name ?? 'Untitled.txt';
    if (file.error) {
      throw new Error(file.error);
    }
    if (file.size != null && file.size > MAX_IMPORT_BYTES) {
      throw new Error('The selected file is larger than the 12 MB import limit.');
    }
    const format = formatFromName(fileName);

    if (format !== 'txt' && format !== 'md') {
      if (format === 'epub' || format === 'pdf' || format === 'docx') {
        throw new Error(`${format.toUpperCase()} extraction is still in development. TXT and Markdown are available now.`);
      }
      throw new Error('Choose a .txt or .md file for this version.');
    }

    const copies = await keepLocalCopy({
      files: [{ uri: file.uri, fileName }],
      destination: 'documentDirectory',
    });

    const copy = copies[0];
    if (copy.status !== 'success') {
      throw new Error(copy.copyError ?? 'The selected file could not be copied locally.');
    }

    const response = await fetch(copy.localUri);
    if (!response.ok) {
      throw new Error('The copied file could not be read.');
    }

    const contentLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_IMPORT_BYTES) {
      throw new Error('The selected file is larger than the 12 MB import limit.');
    }

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_IMPORT_BYTES) {
      throw new Error('The selected file is larger than the 12 MB import limit.');
    }

    const decoded = format === 'md'
      ? cleanMarkdownForSpeech(decodeTextBuffer(buffer))
      : decodeTextBuffer(buffer);

    const sentences = splitTextIntoSentences(decoded);
    if (sentences.length === 0) {
      throw new Error('The selected file contains no readable text.');
    }

    const now = Date.now();
    const title = fileName.replace(/\.(txt|md|markdown)$/i, '').trim() || 'Untitled book';

    return {
      text: decoded,
      book: {
        id: createBookId(fileName, copy.localUri),
        title,
        format,
        fileName,
        fileUri: copy.localUri,
        createdAt: now,
        updatedAt: now,
        currentSentenceIndex: 0,
        sentenceCount: sentences.length,
      },
    };
  } catch (error) {
    // The Android document picker reports cancellation through a platform
    // cancellation message. Treat it as an intentional no-op, not an import error.
    const message = error instanceof Error ? error.message : String(error);
    if (/cancel/i.test(message)) return null;
    throw error;
  }
}

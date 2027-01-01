import { open, type DB } from '@op-engineering/op-sqlite';
import type { LocalBook, BookSentence, SupportedBookFormat } from './types';

const memoryBooks = new Map<string, LocalBook>();
const memorySentences = new Map<string, BookSentence[]>();

let database: DB | null = null;
let initialization: Promise<void> | null = null;

type BookRow = {
  id: string;
  title: string;
  format: SupportedBookFormat;
  file_name: string;
  file_uri: string;
  created_at: number;
  updated_at: number;
  current_sentence_index: number;
  sentence_count: number;
};

function rowToBook(row: BookRow): LocalBook {
  return {
    id: row.id,
    title: row.title,
    format: row.format,
    fileName: row.file_name,
    fileUri: row.file_uri,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    currentSentenceIndex: Number(row.current_sentence_index),
    sentenceCount: Number(row.sentence_count),
  };
}

export async function initializeLibraryStore(): Promise<void> {
  if (initialization) return initialization;

  initialization = (async () => {
    try {
      database = open({ name: 'read-my-book.db' });
      await database.execute('PRAGMA journal_mode = WAL');
      await database.execute(`CREATE TABLE IF NOT EXISTS books (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        format TEXT NOT NULL,
        file_name TEXT NOT NULL,
        file_uri TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        current_sentence_index INTEGER NOT NULL,
        sentence_count INTEGER NOT NULL
      )`);
      await database.execute(`CREATE TABLE IF NOT EXISTS sentences (
        id TEXT PRIMARY KEY,
        book_id TEXT NOT NULL,
        sentence_index INTEGER NOT NULL,
        text TEXT NOT NULL,
        FOREIGN KEY(book_id) REFERENCES books(id) ON DELETE CASCADE
      )`);
      await database.execute(
        'CREATE INDEX IF NOT EXISTS idx_sentences_book_index ON sentences(book_id, sentence_index)',
      );
    } catch {
      // Jest, web, and unavailable native modules use the in-memory fallback.
      // Android production builds use SQLite for restart persistence.
      database = null;
    }
  })();

  return initialization;
}

export async function listLocalBooks(): Promise<LocalBook[]> {
  await initializeLibraryStore();

  if (!database) {
    return [...memoryBooks.values()].sort((left, right) => right.updatedAt - left.updatedAt);
  }

  const result = await database.execute(
    'SELECT * FROM books ORDER BY updated_at DESC',
  );
  return (result.rows as unknown as BookRow[]).map(rowToBook);
}

export async function addLocalBook(
  book: LocalBook,
  sentences: BookSentence[],
): Promise<LocalBook> {
  await initializeLibraryStore();

  memoryBooks.set(book.id, book);
  memorySentences.set(book.id, [...sentences]);

  if (!database) return book;

  const batch: Array<[string, Array<string | number>]> = [
    ['DELETE FROM sentences WHERE book_id = ?', [book.id]],
    ['DELETE FROM books WHERE id = ?', [book.id]],
    [
      `INSERT INTO books (
        id, title, format, file_name, file_uri, created_at, updated_at,
        current_sentence_index, sentence_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        book.id,
        book.title,
        book.format,
        book.fileName,
        book.fileUri,
        book.createdAt,
        book.updatedAt,
        book.currentSentenceIndex,
        book.sentenceCount,
      ],
    ],
  ];

  for (const sentence of sentences) {
    batch.push([
      'INSERT INTO sentences (id, book_id, sentence_index, text) VALUES (?, ?, ?, ?)',
      [sentence.id, book.id, sentence.index, sentence.text],
    ]);
  }

  // Chunk writes so importing a large book does not create one enormous bridge call.
  for (let index = 0; index < batch.length; index += 500) {
    await database.executeBatch(batch.slice(index, index + 500));
  }

  return book;
}

export async function getLocalBook(bookId: string): Promise<LocalBook | undefined> {
  await initializeLibraryStore();

  if (!database) return memoryBooks.get(bookId);

  const result = await database.execute('SELECT * FROM books WHERE id = ?', [bookId]);
  const row = result.rows[0] as unknown as BookRow | undefined;
  return row ? rowToBook(row) : undefined;
}

export async function getBookSentences(bookId: string): Promise<BookSentence[]> {
  await initializeLibraryStore();

  if (!database) return [...(memorySentences.get(bookId) ?? [])];

  const result = await database.execute(
    'SELECT id, sentence_index, text FROM sentences WHERE book_id = ? ORDER BY sentence_index ASC',
    [bookId],
  );

  return result.rows.map((row) => ({
    id: String(row.id),
    index: Number(row.sentence_index),
    text: String(row.text),
  }));
}

export async function updateBookProgress(
  bookId: string,
  sentenceIndex: number,
): Promise<void> {
  await initializeLibraryStore();

  const memoryBook = memoryBooks.get(bookId);
  if (memoryBook) {
    memoryBook.currentSentenceIndex = Math.max(
      0,
      Math.min(sentenceIndex, Math.max(0, memoryBook.sentenceCount - 1)),
    );
    memoryBook.updatedAt = Date.now();
  }

  if (!database) return;

  const book = await getLocalBook(bookId);
  if (!book) return;

  const clampedIndex = Math.max(
    0,
    Math.min(sentenceIndex, Math.max(0, book.sentenceCount - 1)),
  );

  await database.execute(
    'UPDATE books SET current_sentence_index = ?, updated_at = ? WHERE id = ?',
    [clampedIndex, Date.now(), bookId],
  );
}

export async function removeLocalBook(bookId: string): Promise<void> {
  await initializeLibraryStore();

  memoryBooks.delete(bookId);
  memorySentences.delete(bookId);

  if (!database) return;

  await database.executeBatch([
    ['DELETE FROM sentences WHERE book_id = ?', [bookId]],
    ['DELETE FROM books WHERE id = ?', [bookId]],
  ]);
}

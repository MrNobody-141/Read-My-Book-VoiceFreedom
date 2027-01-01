import type { LocalBook, BookSentence } from './types';

const books: LocalBook[] = [];
const sentences = new Map<string, BookSentence[]>();

export function listLocalBooks(): LocalBook[] {
  return [...books].sort((left, right) => right.updatedAt - left.updatedAt);
}

export function addLocalBook(book: LocalBook, bookSentences: BookSentence[]): LocalBook {
  const existingIndex = books.findIndex((item) => item.id === book.id);
  if (existingIndex >= 0) {
    books[existingIndex] = book;
  } else {
    books.push(book);
  }
  sentences.set(book.id, [...bookSentences]);
  return book;
}

export function getLocalBook(bookId: string): LocalBook | undefined {
  return books.find((book) => book.id === bookId);
}

export function getBookSentences(bookId: string): BookSentence[] {
  return [...(sentences.get(bookId) ?? [])];
}

export function updateBookProgress(bookId: string, sentenceIndex: number): void {
  const book = books.find((item) => item.id === bookId);
  if (!book) return;
  book.currentSentenceIndex = Math.max(0, Math.min(sentenceIndex, book.sentenceCount - 1));
  book.updatedAt = Date.now();
}

export function removeLocalBook(bookId: string): void {
  const index = books.findIndex((book) => book.id === bookId);
  if (index >= 0) books.splice(index, 1);
  sentences.delete(bookId);
}

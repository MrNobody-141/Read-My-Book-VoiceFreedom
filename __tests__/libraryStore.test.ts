import {
  addLocalBook,
  getBookSentences,
  initializeLibraryStore,
  listLocalBooks,
  updateBookProgress,
} from '../src/features/library/libraryStore';
import type { LocalBook } from '../src/features/library/types';

const book: LocalBook = {
  id: 'book-test',
  title: 'Test Book',
  format: 'txt',
  fileName: 'test.txt',
  fileUri: 'file:///test.txt',
  createdAt: 1,
  updatedAt: 1,
  currentSentenceIndex: 0,
  sentenceCount: 2,
};

describe('libraryStore fallback', () => {
  test('adds, reads, orders, and updates progress', async () => {
    await initializeLibraryStore();
    await addLocalBook(book, [
      { id: 's1', index: 0, text: 'First.' },
      { id: 's2', index: 1, text: 'Second.' },
    ]);

    expect(await listLocalBooks()).toEqual([
      expect.objectContaining({ id: 'book-test', title: 'Test Book' }),
    ]);
    expect(await getBookSentences('book-test')).toEqual([
      { id: 's1', index: 0, text: 'First.' },
      { id: 's2', index: 1, text: 'Second.' },
    ]);

    await updateBookProgress('book-test', 99);
    expect((await listLocalBooks())[0].currentSentenceIndex).toBe(1);
  });
});

import { cleanMarkdownForSpeech, splitTextIntoSentences } from '../src/features/library/textImport';

describe('textImport', () => {
  test('cleans markdown without losing spoken text', () => {
    expect(cleanMarkdownForSpeech('# Chapter One\n\nA **quiet** reader.'))
      .toBe('Chapter One\n\nA quiet reader.');
  });

  test('creates stable sentence IDs and preserves punctuation', () => {
    const result = splitTextIntoSentences('Read softly. Continue onward! Are you ready?');
    expect(result).toHaveLength(3);
    expect(result.map((sentence) => sentence.text)).toEqual([
      'Read softly.',
      'Continue onward!',
      'Are you ready?',
    ]);
    expect(result.every((sentence) => sentence.id.startsWith('sentence-'))).toBe(true);
  });

  test('handles empty text safely', () => {
    expect(splitTextIntoSentences('   \n')).toEqual([]);
  });
});

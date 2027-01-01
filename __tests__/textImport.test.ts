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

  test('does not split abbreviations or decimal numbers', () => {
    const result = splitTextIntoSentences('Dr. Lee paid 3.50 solemnly. Then he left.');
    expect(result.map((sentence) => sentence.text)).toEqual([
      'Dr. Lee paid 3.50 solemnly.',
      'Then he left.',
    ]);
  });

  test('splits CJK sentences without requiring spaces', () => {
    const result = splitTextIntoSentences('一つ目の文です。二つ目の文です！');
    expect(result.map((sentence) => sentence.text)).toEqual([
      '一つ目の文です。',
      '二つ目の文です！',
    ]);
  });
});

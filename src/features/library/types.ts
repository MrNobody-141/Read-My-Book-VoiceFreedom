export type SupportedBookFormat = 'txt' | 'md' | 'epub' | 'pdf' | 'docx';

export type LocalBook = {
  id: string;
  title: string;
  format: SupportedBookFormat;
  fileName: string;
  fileUri: string;
  createdAt: number;
  updatedAt: number;
  currentSentenceIndex: number;
  sentenceCount: number;
};

export type BookSentence = {
  id: string;
  index: number;
  text: string;
};

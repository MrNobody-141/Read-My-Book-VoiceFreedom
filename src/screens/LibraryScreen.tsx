import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { LocalBook } from '../features/library/types';

const COLORS = {
  paper: '#FDF6F4',
  surface: '#FFFBFA',
  blush: '#F9DDE0',
  sakura: '#E99AA9',
  crimson: '#AE1F36',
  crimsonDeep: '#861529',
  ink: '#21181B',
  inkSoft: '#6B575C',
  rule: '#EBD3D6',
};

export default function LibraryScreen({
  books,
  loading = false,
  error,
  onAddBook,
  onOpenBook,
}: {
  books: LocalBook[];
  loading?: boolean;
  error?: string | null;
  onAddBook: () => void;
  onOpenBook: (book: LocalBook) => void;
}) {
  const [sort] = useState<'recent' | 'title'>('recent');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>My Library</Text>
          <Text style={styles.subtitle}>{books.length} local {books.length === 1 ? 'book' : 'books'}</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Add a local book"
          onPress={onAddBook}
          style={styles.addButton}>
          <Text style={styles.addButtonText}>+ Add book</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator color={COLORS.crimson} />
          <Text style={styles.stateText}>Opening your library…</Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorTitle}>Could not open the book</Text>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {!loading && !error && books.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyMark}>▤</Text>
          <Text style={styles.emptyTitle}>Your library is ready</Text>
          <Text style={styles.emptyText}>Add an EPUB, TXT, Markdown or DOCX file from this device. PDF support is being connected.</Text>
          <TouchableOpacity accessibilityRole="button" onPress={onAddBook} style={styles.emptyButton}>
            <Text style={styles.emptyButtonText}>Choose a book</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {sort === 'recent' ? books.map((book) => (
        <TouchableOpacity
          key={book.id}
          accessibilityRole="button"
          accessibilityLabel={`Open ${book.title}`}
          onPress={() => onOpenBook(book)}
          style={styles.bookCard}>
          <View style={styles.cover}>
            <Text style={styles.coverText}>{book.format.toUpperCase()}</Text>
          </View>
          <View style={styles.bookInfo}>
            <Text numberOfLines={2} style={styles.bookTitle}>{book.title}</Text>
            <Text style={styles.bookMeta}>{book.sentenceCount} sentences</Text>
            {book.sentenceCount > 0 ? (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, {
                  width: `${Math.max(3, Math.min(100, ((book.currentSentenceIndex + 1) / book.sentenceCount) * 100))}%`,
                }]} />
              </View>
            ) : null}
          </View>
          <Text style={styles.openMark}>›</Text>
        </TouchableOpacity>
      )) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: 16, paddingBottom: 32 },
  header: { minHeight: 64, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 26, fontWeight: '800' },
  subtitle: { color: COLORS.inkSoft, fontFamily: 'Georgia', marginTop: 3, fontSize: 13 },
  addButton: { minWidth: 48, minHeight: 48, borderRadius: 999, backgroundColor: COLORS.crimson, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14 },
  addButtonText: { color: '#FFFFFF', fontFamily: 'Georgia', fontWeight: '700' },
  stateBox: { minHeight: 180, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.rule, borderRadius: 12, backgroundColor: COLORS.surface },
  stateText: { color: COLORS.inkSoft, marginTop: 10, fontFamily: 'Georgia' },
  errorBox: { marginBottom: 12, borderWidth: 1, borderColor: '#E5A3A3', borderRadius: 8, backgroundColor: '#FDECEC', padding: 12 },
  errorTitle: { color: '#7D1220', fontFamily: 'Georgia', fontWeight: '700' },
  errorText: { color: '#7D1220', marginTop: 4, lineHeight: 20 },
  emptyBox: { minHeight: 280, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.sakura, borderRadius: 12, backgroundColor: COLORS.surface, padding: 24 },
  emptyMark: { color: COLORS.crimson, fontSize: 32 },
  emptyTitle: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 20, fontWeight: '800', marginTop: 8 },
  emptyText: { maxWidth: 260, color: COLORS.inkSoft, fontFamily: 'Georgia', textAlign: 'center', lineHeight: 21, marginTop: 8 },
  emptyButton: { minHeight: 44, marginTop: 18, borderRadius: 999, backgroundColor: COLORS.crimson, justifyContent: 'center', paddingHorizontal: 20 },
  emptyButtonText: { color: '#FFFFFF', fontFamily: 'Georgia', fontWeight: '700' },
  bookCard: { minHeight: 116, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.rule, borderRadius: 12, backgroundColor: COLORS.surface, marginBottom: 12, padding: 10 },
  cover: { width: 70, height: 96, borderRadius: 6, backgroundColor: COLORS.blush, justifyContent: 'center', alignItems: 'center' },
  coverText: { color: COLORS.crimsonDeep, fontFamily: 'Georgia', fontWeight: '800', fontSize: 12 },
  bookInfo: { flex: 1, marginLeft: 12, minWidth: 0 },
  bookTitle: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 17, fontWeight: '800' },
  bookMeta: { color: COLORS.inkSoft, marginTop: 5, fontSize: 12 },
  progressTrack: { height: 6, marginTop: 10, borderRadius: 999, overflow: 'hidden', backgroundColor: COLORS.blush },
  progressFill: { height: 6, borderRadius: 999, backgroundColor: COLORS.crimson },
  openMark: { width: 36, textAlign: 'center', color: COLORS.crimson, fontSize: 28 },
});

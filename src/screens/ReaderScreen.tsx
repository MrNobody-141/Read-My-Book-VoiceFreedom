import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { LocalBook, BookSentence } from '../features/library/types';

const COLORS = {
  paper: '#FDF6F4',
  surface: '#FFFBFA',
  blush: '#F9DDE0',
  crimson: '#AE1F36',
  ink: '#21181B',
  inkSoft: '#6B575C',
  rule: '#EBD3D6',
};

type SentenceRowProps = {
  sentence: BookSentence;
  current: boolean;
  onSelect: (index: number) => void;
};

const SentenceRow = React.memo(function SentenceRowComponent({
  sentence,
  current,
  onSelect,
}: SentenceRowProps) {
  return (
    <Text
      accessibilityRole="text"
      accessibilityState={{ selected: current }}
      style={[styles.sentence, current && styles.currentSentence]}
      onPress={() => onSelect(sentence.index)}>
      {sentence.text}{' '}
    </Text>
  );
});

export default function ReaderScreen({
  book,
  sentences,
  onClose,
  onProgress,
}: {
  book: LocalBook;
  sentences: BookSentence[];
  onClose: () => void;
  onProgress: (sentenceIndex: number) => void;
}) {
  const initialIndex = Math.max(
    0,
    Math.min(book.currentSentenceIndex, Math.max(0, sentences.length - 1)),
  );
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const listRef = useRef<FlatList<BookSentence>>(null);

  useEffect(() => {
    setCurrentIndex(initialIndex);
    // Reset only when switching books; sentence taps update progress separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  const progress = useMemo(() => {
    if (sentences.length === 0) return 0;
    return Math.round(((currentIndex + 1) / sentences.length) * 100);
  }, [currentIndex, sentences.length]);

  const selectSentence = useCallback((index: number) => {
    setCurrentIndex(index);
    onProgress(index);
  }, [onProgress]);

  const move = useCallback((amount: number) => {
    const next = Math.max(0, Math.min(sentences.length - 1, currentIndex + amount));
    selectSentence(next);
  }, [currentIndex, selectSentence, sentences.length]);

  useEffect(() => {
    if (sentences.length === 0) return;
    listRef.current?.scrollToIndex({
      index: currentIndex,
      viewPosition: 0.15,
      animated: false,
    });
  }, [currentIndex, sentences.length]);

  const renderSentence = useCallback(({ item }: { item: BookSentence }) => (
    <SentenceRow
      sentence={item}
      current={item.index === currentIndex}
      onSelect={selectSentence}
    />
  ), [currentIndex, selectSentence]);

  return (
    <View style={styles.screen}>
      <View style={styles.topRow}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close reader" onPress={onClose} style={styles.backButton}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <View style={styles.titleWrap}>
          <Text numberOfLines={1} style={styles.title}>{book.title}</Text>
          <Text style={styles.meta}>
            {sentences.length === 0 ? 'No readable sentences' : `${currentIndex + 1} of ${sentences.length} • ${progress}%`}
          </Text>
        </View>
      </View>

      {sentences.length > 0 ? (
        <FlatList
          ref={listRef}
          data={sentences}
          keyExtractor={(sentence) => sentence.id}
          renderItem={renderSentence}
          initialNumToRender={24}
          maxToRenderPerBatch={16}
          windowSize={7}
          removeClippedSubviews
          initialScrollIndex={initialIndex}
          contentContainerStyle={styles.readerContent}
          onScrollToIndexFailed={({ index }) => {
            listRef.current?.scrollToOffset({
              offset: Math.max(0, index * 48),
              animated: false,
            });
          }}
        />
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No readable text</Text>
          <Text style={styles.emptyText}>This imported file did not produce any sentences.</Text>
        </View>
      )}

      <View style={styles.player}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Previous sentence"
          disabled={sentences.length === 0}
          onPress={() => move(-1)}
          style={styles.controlButton}>
          <Text style={styles.controlText}>‹</Text>
        </TouchableOpacity>
        <View
          accessibilityRole="text"
          accessibilityLabel="Playback unavailable until the voice engine is connected"
          style={styles.playButtonDisabled}>
          <Text style={styles.playText}>▶</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Next sentence"
          disabled={sentences.length === 0}
          onPress={() => move(1)}
          style={styles.controlButton}>
          <Text style={styles.controlText}>›</Text>
        </TouchableOpacity>
        <View style={styles.track}>
          <View style={[styles.trackFill, { width: `${progress}%` }]} />
        </View>
        <Text style={styles.engineStatus}>Voice engine pending</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.paper },
  topRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: COLORS.rule, backgroundColor: COLORS.surface },
  backButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  backText: { color: COLORS.crimson, fontFamily: 'Georgia', fontSize: 34, lineHeight: 34 },
  titleWrap: { flex: 1, paddingHorizontal: 8 },
  title: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 17, fontWeight: '800' },
  meta: { color: COLORS.inkSoft, fontSize: 12, marginTop: 2 },
  readerContent: { padding: 18, paddingBottom: 112 },
  sentence: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 18, lineHeight: 31, borderRadius: 6, paddingHorizontal: 2 },
  currentSentence: { backgroundColor: COLORS.blush, borderLeftWidth: 3, borderLeftColor: COLORS.crimson, paddingLeft: 8 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyTitle: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 20, fontWeight: '800' },
  emptyText: { color: COLORS.inkSoft, fontFamily: 'Georgia', marginTop: 8, textAlign: 'center' },
  player: { position: 'absolute', left: 12, right: 12, bottom: 12, minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: COLORS.rule, borderRadius: 12, backgroundColor: COLORS.surface, paddingHorizontal: 8, shadowColor: '#21181B', shadowOpacity: 0.14, shadowRadius: 18, elevation: 8 },
  controlButton: { width: 44, height: 44, borderWidth: 1, borderColor: COLORS.rule, borderRadius: 22, backgroundColor: COLORS.surface, justifyContent: 'center', alignItems: 'center' },
  controlText: { color: COLORS.ink, fontSize: 26, lineHeight: 26 },
  playButtonDisabled: { width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.inkSoft, justifyContent: 'center', alignItems: 'center', opacity: 0.65 },
  playText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  track: { flex: 1, height: 8, borderRadius: 999, backgroundColor: COLORS.blush, overflow: 'hidden' },
  trackFill: { height: 8, borderRadius: 999, backgroundColor: COLORS.crimson },
  engineStatus: { width: 64, color: COLORS.inkSoft, fontFamily: 'Georgia', fontSize: 10, lineHeight: 13, textAlign: 'center' },
});

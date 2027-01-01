import React, { useMemo, useState } from 'react';
import {
  ScrollView,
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
  crimsonDeep: '#861529',
  ink: '#21181B',
  inkSoft: '#6B575C',
  rule: '#EBD3D6',
};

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
  const [currentIndex, setCurrentIndex] = useState(book.currentSentenceIndex);
  const [playing, setPlaying] = useState(false);

  const progress = useMemo(() => {
    if (sentences.length === 0) return 0;
    return Math.round(((currentIndex + 1) / sentences.length) * 100);
  }, [currentIndex, sentences.length]);

  const selectSentence = (index: number) => {
    setCurrentIndex(index);
    onProgress(index);
  };

  const move = (amount: number) => {
    const next = Math.max(0, Math.min(sentences.length - 1, currentIndex + amount));
    selectSentence(next);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topRow}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close reader" onPress={onClose} style={styles.backButton}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <View style={styles.titleWrap}>
          <Text numberOfLines={1} style={styles.title}>{book.title}</Text>
          <Text style={styles.meta}>{currentIndex + 1} of {sentences.length} • {progress}%</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.readerContent}>
        {sentences.map((sentence) => (
          <Text
            key={sentence.id}
            accessibilityRole="text"
            style={[styles.sentence, sentence.index === currentIndex && styles.currentSentence]}
            onPress={() => selectSentence(sentence.index)}>
            {sentence.text}
            {' '}
          </Text>
        ))}
      </ScrollView>

      <View style={styles.player}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Previous sentence" onPress={() => move(-1)} style={styles.controlButton}>
          <Text style={styles.controlText}>‹</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pause reading' : 'Play reading'}
          onPress={() => setPlaying((value) => !value)}
          style={styles.playButton}>
          <Text style={styles.playText}>{playing ? 'Ⅱ' : '▶'}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Next sentence" onPress={() => move(1)} style={styles.controlButton}>
          <Text style={styles.controlText}>›</Text>
        </TouchableOpacity>
        <View style={styles.track}>
          <View style={[styles.trackFill, { width: `${progress}%` }]} />
        </View>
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
  readerContent: { padding: 18, paddingBottom: 100 },
  sentence: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 18, lineHeight: 31, borderRadius: 6, paddingHorizontal: 2 },
  currentSentence: { backgroundColor: COLORS.blush, borderLeftWidth: 3, borderLeftColor: COLORS.crimson, paddingLeft: 8 },
  player: { position: 'absolute', left: 12, right: 12, bottom: 12, minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: COLORS.rule, borderRadius: 12, backgroundColor: COLORS.surface, paddingHorizontal: 8, shadowColor: '#21181B', shadowOpacity: 0.14, shadowRadius: 18, elevation: 8 },
  controlButton: { width: 44, height: 44, borderWidth: 1, borderColor: COLORS.rule, borderRadius: 22, backgroundColor: COLORS.surface, justifyContent: 'center', alignItems: 'center' },
  controlText: { color: COLORS.ink, fontSize: 26, lineHeight: 26 },
  playButton: { width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.crimson, justifyContent: 'center', alignItems: 'center' },
  playText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  track: { flex: 1, height: 8, borderRadius: 999, backgroundColor: COLORS.blush, overflow: 'hidden' },
  trackFill: { height: 8, borderRadius: 999, backgroundColor: COLORS.crimson },
});

import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
} from 'react-native';
import PerformanceScreen from '../screens/PerformanceScreen';
import LibraryScreen from '../screens/LibraryScreen';
import ReaderScreen from '../screens/ReaderScreen';
import { pickAndImportPlainText } from '../features/library/importBook';
import {
  addLocalBook,
  getBookSentences,
  initializeLibraryStore,
  listLocalBooks,
  updateBookProgress,
} from '../features/library/libraryStore';
import type { LocalBook, BookSentence } from '../features/library/types';
import { splitTextIntoSentences } from '../features/library/textImport';

function activeResultSentences(text: string): BookSentence[] {
  return splitTextIntoSentences(text).map((sentence) => ({
    id: sentence.id,
    index: sentence.index,
    text: sentence.text,
  }));
}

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

type Tab = 'home' | 'library' | 'rewards' | 'settings' | 'performance';

export default function AppNavigator() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [books, setBooks] = useState<LocalBook[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [activeBook, setActiveBook] = useState<LocalBook | null>(null);
  const [activeSentences, setActiveSentences] = useState<BookSentence[]>([]);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const refreshBooks = useCallback(async () => {
    await initializeLibraryStore();
    setBooks(await listLocalBooks());
  }, []);

  useEffect(() => {
    refreshBooks()
      .catch((error: unknown) => {
        setImportError(error instanceof Error ? error.message : 'The local library could not be opened.');
      })
      .finally(() => setLoadingBooks(false));
  }, [refreshBooks]);

  const selectTab = (next: Tab) => {
    setTab(next);
    setMenuOpen(false);
  };

  const importBook = async () => {
    setImporting(true);
    setImportError(null);
    try {
      const result = await pickAndImportPlainText();
      if (!result) return;

      const bookSentences = activeResultSentences(result.text);
      await addLocalBook(result.book, bookSentences);
      await refreshBooks();
      setActiveBook(result.book);
      setActiveSentences(bookSentences);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'The book could not be imported.');
    } finally {
      setImporting(false);
    }
  };

  const openBook = async (book: LocalBook) => {
    try {
      setActiveBook(book);
      setActiveSentences(await getBookSentences(book.id));
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'The book could not be opened.');
    }
  };

  const closeReader = () => {
    setActiveBook(null);
    setActiveSentences([]);
  };

  const saveProgress = useCallback(async (sentenceIndex: number) => {
    if (!activeBook) return;
    setActiveBook((current) => current
      ? { ...current, currentSentenceIndex: sentenceIndex }
      : current);
    await updateBookProgress(activeBook.id, sentenceIndex);
    await refreshBooks();
  }, [activeBook, refreshBooks]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.topbar}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Open menu"
          accessibilityHint="Shows navigation and the performance monitor"
          onPress={() => setMenuOpen(true)}
          style={styles.hamburger}>
          <Text style={styles.hamburgerText}>☰</Text>
        </TouchableOpacity>

        <View style={styles.brand}>
          <Image source={require('../../assets/website/logo.png')} style={styles.logo} />
          <Text style={styles.brandText}>
            <Text style={styles.initial}>R</Text>ead <Text style={styles.initial}>M</Text>y <Text style={styles.initial}>B</Text>ook
          </Text>
        </View>
        <View style={styles.topSpacer} />
      </View>

      <View style={styles.content}>
        {activeBook ? (
          <ReaderScreen
            key={activeBook.id}
            book={activeBook}
            sentences={activeSentences}
            onClose={closeReader}
            onProgress={saveProgress}
          />
        ) : tab === 'performance' ? (
          <PerformanceScreen />
        ) : (
          <View style={styles.placeholderScreen}>
            {tab === 'home' ? (
              <View style={styles.hero}>
                <View style={styles.heroCopy}>
                  <Text style={styles.eyebrow}>Today’s reading</Text>
                  <Text style={styles.heroTitle}>Find a quiet place for a good book.</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Add a local book"
                    onPress={() => { importBook().catch(() => undefined); }}
                    style={styles.primaryButton}>
                    <Text style={styles.primaryButtonText}>Add a book</Text>
                  </TouchableOpacity>
                  <Text style={styles.heroNote}>Your books stay on this device.</Text>
                </View>
                <Image
                  source={require('../../assets/website/girl.png')}
                  style={styles.heroCharacter}
                  resizeMode="contain"
                  accessibilityLabel="Female character artwork"
                />
              </View>
            ) : tab === 'library' ? (
              <LibraryScreen
                books={books}
                loading={importing || loadingBooks}
                error={importError}
                onAddBook={() => { importBook().catch(() => undefined); }}
                onOpenBook={openBook}
              />
            ) : (
              <View style={styles.simplePage}>
                <Text style={styles.pageTitle}>{tab[0].toUpperCase() + tab.slice(1)}</Text>
                <Text style={styles.placeholderText}>Local {tab} will appear here.</Text>
              </View>
            )}
          </View>
        )}
      </View>

      <View style={styles.bottomNav}>
        <BottomTab label="Home" icon="⌂" active={tab === 'home'} onPress={() => selectTab('home')} />
        <BottomTab label="Library" icon="▤" active={tab === 'library'} onPress={() => selectTab('library')} />
        <BottomTab label="Rewards" icon="◇" active={tab === 'rewards'} onPress={() => selectTab('rewards')} />
        <BottomTab label="Settings" icon="⚙" active={tab === 'settings'} onPress={() => selectTab('settings')} />
      </View>

      <Modal
          visible={menuOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setMenuOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)}>
            <Pressable style={styles.drawer} onPress={() => undefined}>
              <View style={styles.drawerHeader}>
                <Text style={styles.drawerTitle}>Read My Book</Text>
                <TouchableOpacity accessibilityRole="button" onPress={() => setMenuOpen(false)} style={styles.closeButton}>
                  <Text style={styles.closeText}>×</Text>
                </TouchableOpacity>
              </View>
              {(['home', 'library', 'rewards', 'settings'] as Tab[]).map((item) => (
                <TouchableOpacity
                  key={item}
                  accessibilityRole="button"
                  style={[styles.drawerItem, tab === item && styles.drawerItemActive]}
                  onPress={() => selectTab(item)}>
                  <Text style={styles.drawerItemText}>{item[0].toUpperCase() + item.slice(1)}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.drawerItem, tab === 'performance' && styles.drawerItemActive]}
                onPress={() => selectTab('performance')}>
                <Text style={styles.drawerItemText}>Performance Monitor</Text>
                <Text style={styles.drawerItemDetail}>Android resource usage</Text>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function BottomTab({ label, icon, active, onPress }: { label: string; icon: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.bottomTab, active && styles.bottomTabActive]}>
      <Text style={[styles.bottomIcon, active && styles.bottomIconActive]}>{icon}</Text>
      <Text style={[styles.bottomLabel, active && styles.bottomLabelActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.paper },
  topbar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.rule },
  topSpacer: { width: 44 },
  hamburger: { width: 44, height: 44, borderWidth: 1, borderColor: COLORS.rule, borderRadius: 22, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.surface },
  hamburgerText: { color: COLORS.ink, fontSize: 20 },
  brand: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  logo: { width: 30, height: 30, marginRight: 7, borderRadius: 7 },
  brandText: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 17, fontWeight: '700' },
  initial: { color: COLORS.crimson, fontWeight: '800' },
  content: { flex: 1 },
  placeholderScreen: { flex: 1 },
  hero: { flex: 1, minHeight: 252, position: 'relative', overflow: 'hidden', padding: 16, backgroundColor: COLORS.paper },
  heroCopy: { width: '64%', zIndex: 2, paddingTop: 28 },
  eyebrow: { color: COLORS.crimson, fontFamily: 'Georgia', fontWeight: '700', fontSize: 13, marginBottom: 8 },
  heroTitle: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 30, lineHeight: 34, fontWeight: '800' },
  primaryButton: { marginTop: 18, alignSelf: 'flex-start', minHeight: 44, borderRadius: 999, backgroundColor: COLORS.crimson, justifyContent: 'center', paddingHorizontal: 22 },
  primaryButtonText: { color: '#FFFFFF', fontFamily: 'Georgia', fontWeight: '700' },
  heroNote: { marginTop: 10, color: COLORS.inkSoft, fontFamily: 'Georgia', fontSize: 12 },
  heroCharacter: { position: 'absolute', right: -132, top: -10, height: '108%', width: 360 },
  bottomNav: { height: 66, flexDirection: 'row', backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.rule },
  bottomTab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  bottomTabActive: { borderTopWidth: 3, borderTopColor: COLORS.crimson },
  bottomIcon: { color: COLORS.inkSoft, fontSize: 18, height: 22 },
  bottomIconActive: { color: COLORS.crimson },
  bottomLabel: { color: COLORS.inkSoft, fontFamily: 'Georgia', fontSize: 11 },
  bottomLabelActive: { color: COLORS.crimson, fontWeight: '700' },
  simplePage: { flex: 1, padding: 16 },
  pageTitle: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 26, fontWeight: '800' },
  placeholderText: { color: COLORS.inkSoft, fontFamily: 'Georgia', marginTop: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(33,24,27,0.45)', justifyContent: 'flex-start' },
  drawer: { width: '82%', maxWidth: 280, height: '100%', backgroundColor: COLORS.surface, padding: 12, elevation: 8 },
  drawerHeader: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 8 },
  drawerTitle: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 20, fontWeight: '800' },
  closeButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  closeText: { color: COLORS.inkSoft, fontSize: 28 },
  drawerItem: { minHeight: 48, justifyContent: 'center', borderRadius: 999, paddingHorizontal: 14, marginTop: 4 },
  drawerItemActive: { backgroundColor: COLORS.blush },
  drawerItemText: { color: COLORS.ink, fontFamily: 'Georgia', fontSize: 16, fontWeight: '700' },
  drawerItemDetail: { color: COLORS.inkSoft, marginTop: 2, fontSize: 12 },
});

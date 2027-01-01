import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  NativeModules,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { PerformanceSnapshot } from '../types/performance';

const { PerformanceMonitor } = NativeModules;

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index++;
  }
  return `${value >= 100 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

function percent(used: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((used / total) * 100);
}

function ResourceCard({ title, value, detail, danger = false }: {
  title: string;
  value: string;
  detail: string;
  danger?: boolean;
}) {
  return (
    <View style={[styles.card, danger && styles.dangerCard]}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={[styles.cardValue, danger && styles.dangerText]}>{value}</Text>
      <Text style={styles.cardDetail}>{detail}</Text>
    </View>
  );
}

export default function PerformanceScreen() {
  const [snapshot, setSnapshot] = useState<PerformanceSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (Platform.OS !== 'android' || !PerformanceMonitor) {
      setError('The performance monitor is available on Android only.');
      return;
    }

    try {
      const next = await PerformanceMonitor.getSnapshot() as PerformanceSnapshot;
      setSnapshot(next);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to read resource usage.');
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;

    const start = () => {
      if (timer) return;
      refresh().catch(() => undefined);
      timer = setInterval(() => {
        refresh().catch(() => undefined);
      }, 2000);
    };

    const stop = () => {
      if (timer) clearInterval(timer);
      timer = undefined;
    };

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') start();
      else stop();
    });

    if (AppState.currentState === 'active') start();

    return () => {
      stop();
      subscription.remove();
    };
  }, [refresh]);

  if (Platform.OS !== 'android') {
    return <View style={styles.center}><Text style={styles.error}>Android monitor only</Text></View>;
  }

  const ramDanger = snapshot
    ? snapshot.appRam.pssBytes > 640 * 1024 * 1024
    : false;
  const thermalDanger = snapshot
    ? ['Moderate', 'Severe', 'Critical', 'Emergency', 'Shutdown'].includes(snapshot.thermal.status)
    : false;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Performance Monitor</Text>
          <Text style={styles.subtitle}>Live Android resource usage</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Refresh resource usage"
          style={styles.refreshButton}
          onPress={() => { refresh().catch(() => undefined); }}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {snapshot ? (
        <>
          <View style={styles.grid}>
            <ResourceCard
              title="APP RAM"
              value={formatBytes(snapshot.appRam.pssBytes)}
              detail={`PSS • private dirty ${formatBytes(snapshot.appRam.privateDirtyBytes)}`}
              danger={ramDanger}
            />
            <ResourceCard
              title="SYSTEM RAM"
              value={`${percent(snapshot.systemRam.usedBytes, snapshot.systemRam.totalBytes)}%`}
              detail={`${formatBytes(snapshot.systemRam.availableBytes)} available of ${formatBytes(snapshot.systemRam.totalBytes)}${snapshot.systemRam.lowMemory ? ' • low-memory' : ''}`}
              danger={snapshot.systemRam.lowMemory}
            />
            <ResourceCard
              title="CPU"
              value={`${snapshot.cpu.processCpuPercent.toFixed(1)}%`}
              detail={`${snapshot.cpu.availableProcessors} logical processors`}
            />
            <ResourceCard
              title="THERMAL"
              value={snapshot.thermal.status}
              detail={snapshot.thermal.statusCode >= 0 ? `Android status ${snapshot.thermal.statusCode}` : 'Status API unavailable'}
              danger={thermalDanger}
            />
            <ResourceCard
              title="BATTERY"
              value={snapshot.battery.levelPercent >= 0 ? `${snapshot.battery.levelPercent}%` : 'Unknown'}
              detail={`${snapshot.battery.state}${snapshot.battery.temperatureCelsius >= 0 ? ` • ${snapshot.battery.temperatureCelsius.toFixed(1)} °C` : ''}`}
              danger={snapshot.battery.temperatureCelsius >= 45}
            />
            <ResourceCard
              title="INTERNAL STORAGE"
              value={`${percent(snapshot.storage.usedBytes, snapshot.storage.totalBytes)}%`}
              detail={`${formatBytes(snapshot.storage.availableBytes)} available of ${formatBytes(snapshot.storage.totalBytes)}`}
            />
          </View>

          <View style={styles.detailsCard}>
            <Text style={styles.sectionTitle}>App memory details</Text>
            <DetailRow label="PSS" value={formatBytes(snapshot.appRam.pssBytes)} />
            <DetailRow label="Private dirty" value={formatBytes(snapshot.appRam.privateDirtyBytes)} />
            <DetailRow label="Private clean" value={formatBytes(snapshot.appRam.privateCleanBytes)} />
            <DetailRow label="RSS" value={formatBytes(snapshot.appRam.rssBytes)} />
          </View>

          <View style={styles.detailsCard}>
            <Text style={styles.sectionTitle}>Device</Text>
            <DetailRow label="Device" value={`${snapshot.device.manufacturer} ${snapshot.device.model}`} />
            <DetailRow label="Android" value={`${snapshot.device.androidVersion} • API ${snapshot.device.apiLevel}`} />
            <DetailRow label="Architecture" value={snapshot.device.arch} />
            <DetailRow label="Memory threshold" value={snapshot.systemRam.threshold} />
          </View>
        </>
      ) : (
        <Text style={styles.loading}>Reading resource usage…</Text>
      )}
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FDF6F4' },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '800', color: '#17191f' },
  subtitle: { marginTop: 3, color: '#697080' },
  refreshButton: { minWidth: 48, minHeight: 48, borderRadius: 12, backgroundColor: '#17191f', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  refreshText: { color: '#fff', fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: '48%', minHeight: 128, borderRadius: 12, backgroundColor: '#FFFBFA', padding: 14, borderWidth: 1, borderColor: '#EBD3D6' },
  dangerCard: { borderColor: '#e99a9a', backgroundColor: '#fffafa' },
  cardTitle: { color: '#697080', fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },
  cardValue: { color: '#17191f', fontSize: 24, fontWeight: '800', marginTop: 12 },
  dangerText: { color: '#a92d2d' },
  cardDetail: { color: '#697080', lineHeight: 18, marginTop: 6, flexShrink: 1 },
  detailsCard: { marginTop: 12, borderRadius: 12, backgroundColor: '#FFFBFA', padding: 14, borderWidth: 1, borderColor: '#EBD3D6' },
  sectionTitle: { fontWeight: '800', color: '#17191f', fontSize: 17, marginBottom: 8 },
  detailRow: { minHeight: 44, borderTopWidth: 1, borderTopColor: '#eff0f4', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  detailLabel: { color: '#697080' },
  detailValue: { color: '#17191f', fontWeight: '700', textAlign: 'right', flexShrink: 1 },
  loading: { color: '#697080', marginTop: 18 },
  error: { color: '#a92d2d', marginBottom: 10 },
});

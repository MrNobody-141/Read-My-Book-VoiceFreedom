export type PerformanceSnapshot = {
  timestamp: number;
  systemRam: {
    totalBytes: number;
    availableBytes: number;
    usedBytes: number;
    lowMemory: boolean;
    threshold: string;
  };
  appRam: {
    pssBytes: number;
    rssBytes: number;
    privateDirtyBytes: number;
    privateCleanBytes: number;
  };
  battery: {
    levelPercent: number;
    temperatureCelsius: number;
    state: string;
  };
  thermal: {
    status: string;
    statusCode: number;
  };
  storage: {
    totalBytes: number;
    availableBytes: number;
    usedBytes: number;
  };
  cpu: {
    availableProcessors: number;
    processCpuPercent: number;
  };
  device: {
    model: string;
    manufacturer: string;
    brand: string;
    androidVersion: string;
    apiLevel: number;
    arch: string;
  };
};

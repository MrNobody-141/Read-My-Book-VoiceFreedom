package com.readmybook.mobile

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Build
import android.os.Debug
import android.os.Environment
import android.os.StatFs
import android.os.PowerManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import java.io.BufferedReader
import java.io.FileReader
import kotlin.math.roundToInt

class PerformanceMonitorModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

  private var lastProcessCpuTicks: Long = -1
  private var lastSystemCpuTicks: Long = -1

  override fun getName(): String = "PerformanceMonitor"

  @ReactMethod
  fun getSnapshot(promise: Promise) {
    try {
      val activityManager = reactContext.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
      val memoryInfo = ActivityManager.MemoryInfo()
      activityManager.getMemoryInfo(memoryInfo)

      val appMemory = Debug.MemoryInfo()
      Debug.getMemoryInfo(appMemory)

      val rssKb = readRssKb()
      val pssKb = appMemory.totalPss
      val privateDirtyKb = appMemory.totalPrivateDirty
      val privateCleanKb = appMemory.totalPrivateClean

      val batteryIntent = reactContext.registerReceiver(
        null,
        IntentFilter(Intent.ACTION_BATTERY_CHANGED)
      )
      val level = batteryIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
      val scale = batteryIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
      val batteryPct = if (level >= 0 && scale > 0) (level * 100f / scale).roundToInt() else -1
      val status = batteryIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
      val temperatureTenths = batteryIntent?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1) ?: -1

      val powerManager = reactContext.getSystemService(Context.POWER_SERVICE) as PowerManager
      val thermalStatus = if (Build.VERSION.SDK_INT >= 29) {
        when (powerManager.currentThermalStatus) {
          PowerManager.THERMAL_STATUS_NONE -> "Normal"
          PowerManager.THERMAL_STATUS_LIGHT -> "Light"
          PowerManager.THERMAL_STATUS_MODERATE -> "Moderate"
          PowerManager.THERMAL_STATUS_SEVERE -> "Severe"
          PowerManager.THERMAL_STATUS_CRITICAL -> "Critical"
          PowerManager.THERMAL_STATUS_EMERGENCY -> "Emergency"
          PowerManager.THERMAL_STATUS_SHUTDOWN -> "Shutdown"
          else -> "Unknown"
        }
      } else "Unavailable"

      val internal = StatFs(Environment.getDataDirectory().path)
      val blockSize = internal.blockSizeLong
      val availableBytes = internal.availableBlocksLong * blockSize
      val totalBytes = internal.blockCountLong * blockSize

      val result = Arguments.createMap()
      result.putDouble("timestamp", System.currentTimeMillis().toDouble())

      val systemRam = Arguments.createMap()
      systemRam.putDouble("totalBytes", memoryInfo.totalMem.toDouble())
      systemRam.putDouble("availableBytes", memoryInfo.availMem.toDouble())
      systemRam.putDouble("usedBytes", (memoryInfo.totalMem - memoryInfo.availMem).toDouble())
      systemRam.putBoolean("lowMemory", memoryInfo.lowMemory)
      systemRam.putString("threshold", formatBytes(memoryInfo.threshold))
      result.putMap("systemRam", systemRam)

      val appRam = Arguments.createMap()
      appRam.putDouble("pssBytes", pssKb * 1024.0)
      appRam.putDouble("rssBytes", rssKb * 1024.0)
      appRam.putDouble("privateDirtyBytes", privateDirtyKb * 1024.0)
      appRam.putDouble("privateCleanBytes", privateCleanKb * 1024.0)
      result.putMap("appRam", appRam)

      val battery = Arguments.createMap()
      battery.putInt("levelPercent", batteryPct)
      battery.putDouble("temperatureCelsius", if (temperatureTenths >= 0) temperatureTenths / 10.0 else -1.0)
      battery.putString("state", batteryState(status))
      result.putMap("battery", battery)

      val thermal = Arguments.createMap()
      thermal.putString("status", thermalStatus)
      thermal.putInt("statusCode", if (Build.VERSION.SDK_INT >= 29) powerManager.currentThermalStatus else -1)
      result.putMap("thermal", thermal)

      val storage = Arguments.createMap()
      storage.putDouble("totalBytes", totalBytes.toDouble())
      storage.putDouble("availableBytes", availableBytes.toDouble())
      storage.putDouble("usedBytes", (totalBytes - availableBytes).toDouble())
      result.putMap("storage", storage)

      val cpu = Arguments.createMap()
      cpu.putInt("availableProcessors", Runtime.getRuntime().availableProcessors())
      cpu.putDouble("processCpuPercent", readProcessCpuPercent())
      result.putMap("cpu", cpu)

      val device = Arguments.createMap()
      device.putString("model", Build.MODEL)
      device.putString("manufacturer", Build.MANUFACTURER)
      device.putString("brand", Build.BRAND)
      device.putString("androidVersion", Build.VERSION.RELEASE)
      device.putInt("apiLevel", Build.VERSION.SDK_INT)
      device.putString("arch", Build.SUPPORTED_ABIS.firstOrNull() ?: "unknown")
      result.putMap("device", device)

      promise.resolve(result)
    } catch (error: Exception) {
      promise.reject("PERFORMANCE_MONITOR_ERROR", error)
    }
  }

  private fun batteryState(status: Int): String = when (status) {
    BatteryManager.BATTERY_STATUS_CHARGING -> "Charging"
    BatteryManager.BATTERY_STATUS_DISCHARGING -> "Discharging"
    BatteryManager.BATTERY_STATUS_FULL -> "Full"
    BatteryManager.BATTERY_STATUS_NOT_CHARGING -> "Not charging"
    else -> "Unknown"
  }

  private fun readProcessCpuPercent(): Double {
    return try {
      val systemTicks = getSystemJiffies()
      val processTicks = readProcessCpuTicks()
      val previousProcessTicks = lastProcessCpuTicks
      val previousSystemTicks = lastSystemCpuTicks

      lastProcessCpuTicks = processTicks
      lastSystemCpuTicks = systemTicks

      if (previousProcessTicks < 0 || previousSystemTicks < 0) return 0.0

      val processDelta = processTicks - previousProcessTicks
      val systemDelta = systemTicks - previousSystemTicks
      if (processDelta < 0 || systemDelta <= 0) return 0.0

      (processDelta.toDouble() * 100.0 / systemDelta.toDouble()).coerceIn(0.0, 100.0)
    } catch (_: Exception) {
      0.0
    }
  }

  private fun readProcessCpuTicks(): Long {
    val line = readFirstLine("/proc/self/stat")
    val closingParen = line.lastIndexOf(')')
    if (closingParen < 0) return 0L

    // Fields after comm start with state. utime and stime are fields 14 and 15
    // overall, which are indexes 11 and 12 in this remainder.
    val fields = line.substring(closingParen + 1).trim().split(Regex("\\s+"))
    val userTicks = fields.getOrNull(11)?.toLongOrNull() ?: 0L
    val systemTicks = fields.getOrNull(12)?.toLongOrNull() ?: 0L
    return userTicks + systemTicks
  }

  private fun readRssKb(): Long {
    return try {
      BufferedReader(FileReader("/proc/self/status")).use { reader ->
        while (true) {
          val line = reader.readLine() ?: break
          if (line.startsWith("VmRSS:")) {
            return line.split(Regex("\\s+")).getOrNull(1)?.toLongOrNull() ?: 0L
          }
        }
        0L
      }
    } catch (_: Exception) {
      0L
    }
  }

  private fun getSystemJiffies(): Long {
    val parts = readFirstLine("/proc/stat").split(Regex("\\s+")).filter { it.isNotBlank() }
    if (parts.size < 5) return 0L
    return parts.drop(1).take(8).sumOf { it.toLongOrNull() ?: 0L }
  }

  private fun readFirstLine(path: String): String {
    BufferedReader(FileReader(path)).use { return it.readLine() ?: "" }
  }

  private fun formatBytes(bytes: Long): String {
    val units = arrayOf("B", "KB", "MB", "GB")
    var value = bytes.toDouble()
    var index = 0
    while (value >= 1024 && index < units.lastIndex) {
      value /= 1024
      index++
    }
    return "${value.toInt()} ${units[index]}"
  }
}

import { addDays, getTodayKey, getYesterdayKey } from './date'

export const STORAGE_KEY = 'nitya_store_v1'

export const DEFAULT_SETTINGS = {
  minTargets: {
    malas: 1,
    kathaMinutes: 10,
    studyMinutes: 30,
  },
  fullTargets: {
    malas: 5,
    kathaMinutes: 30,
    studyMinutes: 180,
  },
  soundEnabled: true,
  vibrationEnabled: true,
  reminders: {
    enabled: false,
    customEnabled: true,
    customTime: '07:00',
    eveningEnabled: true,
  },
}

export function createEmptyDayLog() {
  return {
    japCount: 0,
    malasCompleted: 0,
    kathaMinutes: 0,
    studyMinutes: 0,
    studyTasksDone: 0,
    nightCheckIn: {
      mood: '',
      tomorrowPriority: '',
    },
  }
}

export function createInitialStore(todayKey = getTodayKey()) {
  return {
    version: 1,
    logs: {},
    settings: structuredClone(DEFAULT_SETTINGS),
    kathas: [],
    tasks: [],
    beadState: {
      date: todayKey,
      count: 0,
    },
  }
}

export function normalizeDayLog(raw) {
  const base = createEmptyDayLog()
  if (!raw || typeof raw !== 'object') return base
  return {
    japCount: Math.max(0, Number(raw.japCount) || 0),
    malasCompleted: Math.max(0, Number(raw.malasCompleted) || 0),
    kathaMinutes: Math.max(0, Number(raw.kathaMinutes) || 0),
    studyMinutes: Math.max(0, Number(raw.studyMinutes) || 0),
    studyTasksDone: Math.max(0, Number(raw.studyTasksDone) || 0),
    nightCheckIn: {
      mood: typeof raw.nightCheckIn?.mood === 'string' ? raw.nightCheckIn.mood : '',
      tomorrowPriority:
        typeof raw.nightCheckIn?.tomorrowPriority === 'string'
          ? raw.nightCheckIn.tomorrowPriority
          : '',
    },
  }
}

export function normalizeSettings(raw) {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_SETTINGS)
  const rawReminders = raw.reminders && typeof raw.reminders === 'object' ? raw.reminders : {}
  const customTime =
    typeof rawReminders.customTime === 'string' && /^\d{2}:\d{2}$/.test(rawReminders.customTime)
      ? rawReminders.customTime
      : DEFAULT_SETTINGS.reminders.customTime

  return {
    minTargets: {
      malas: Math.max(0, Number(raw.minTargets?.malas ?? DEFAULT_SETTINGS.minTargets.malas)),
      kathaMinutes: Math.max(
        0,
        Number(raw.minTargets?.kathaMinutes ?? DEFAULT_SETTINGS.minTargets.kathaMinutes),
      ),
      studyMinutes: Math.max(
        0,
        Number(raw.minTargets?.studyMinutes ?? DEFAULT_SETTINGS.minTargets.studyMinutes),
      ),
    },
    fullTargets: {
      malas: Math.max(1, Number(raw.fullTargets?.malas ?? DEFAULT_SETTINGS.fullTargets.malas)),
      kathaMinutes: Math.max(
        1,
        Number(raw.fullTargets?.kathaMinutes ?? DEFAULT_SETTINGS.fullTargets.kathaMinutes),
      ),
      studyMinutes: Math.max(
        1,
        Number(raw.fullTargets?.studyMinutes ?? DEFAULT_SETTINGS.fullTargets.studyMinutes),
      ),
    },
    soundEnabled:
      typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
    vibrationEnabled:
      typeof raw.vibrationEnabled === 'boolean'
        ? raw.vibrationEnabled
        : DEFAULT_SETTINGS.vibrationEnabled,
    reminders: {
      enabled:
        typeof rawReminders.enabled === 'boolean'
          ? rawReminders.enabled
          : DEFAULT_SETTINGS.reminders.enabled,
      customEnabled:
        typeof rawReminders.customEnabled === 'boolean'
          ? rawReminders.customEnabled
          : DEFAULT_SETTINGS.reminders.customEnabled,
      customTime,
      eveningEnabled:
        typeof rawReminders.eveningEnabled === 'boolean'
          ? rawReminders.eveningEnabled
          : DEFAULT_SETTINGS.reminders.eveningEnabled,
    },
  }
}

export function loadStore() {
  const todayKey = getTodayKey()
  const fallback = createInitialStore(todayKey)
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return fallback

    const logs = {}
    if (parsed.logs && typeof parsed.logs === 'object') {
      for (const [key, value] of Object.entries(parsed.logs)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
          logs[key] = normalizeDayLog(value)
        }
      }
    }

    const beadDate = parsed.beadState?.date === todayKey ? todayKey : todayKey
    const beadCount =
      parsed.beadState?.date === todayKey
        ? Math.min(108, Math.max(0, Number(parsed.beadState?.count) || 0))
        : 0

    return {
      version: 1,
      logs,
      settings: normalizeSettings(parsed.settings),
      kathas: Array.isArray(parsed.kathas) ? parsed.kathas : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      beadState: {
        date: beadDate,
        count: beadCount,
      },
    }
  } catch {
    return fallback
  }
}

export function saveStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}

export function validateAndParseImport(jsonString) {
  const parsed = JSON.parse(jsonString)
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup format: expected a JSON object.')
  }
  if (!parsed.logs || typeof parsed.logs !== 'object') {
    throw new Error('Invalid backup format: missing logs.')
  }

  const todayKey = getTodayKey()
  const logs = {}
  for (const [key, value] of Object.entries(parsed.logs)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
      logs[key] = normalizeDayLog(value)
    }
  }

  return {
    version: 1,
    logs,
    settings: normalizeSettings(parsed.settings),
    kathas: Array.isArray(parsed.kathas) ? parsed.kathas : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    beadState: {
      date: todayKey,
      count:
        parsed.beadState?.date === todayKey
          ? Math.min(108, Math.max(0, Number(parsed.beadState?.count) || 0))
          : 0,
    },
  }
}

export function getDailyStatus(log, settings = DEFAULT_SETTINGS) {
  const safeLog = normalizeDayLog(log)
  const { minTargets, fullTargets } = normalizeSettings(settings)

  const meetsFull =
    safeLog.malasCompleted >= fullTargets.malas &&
    safeLog.kathaMinutes >= fullTargets.kathaMinutes &&
    safeLog.studyMinutes >= fullTargets.studyMinutes

  if (meetsFull) return 'Full Goal Met'

  const meetsMin =
    safeLog.malasCompleted >= minTargets.malas &&
    safeLog.kathaMinutes >= minTargets.kathaMinutes &&
    safeLog.studyMinutes >= minTargets.studyMinutes

  if (meetsMin) return 'Minimum Met'

  return 'Not Started'
}

export function calculateStreak(logs = {}, settings = DEFAULT_SETTINGS, todayKey = getTodayKey()) {
  const todayStatus = getDailyStatus(logs[todayKey], settings)
  let currentStreak = 0

  let cursor = todayStatus !== 'Not Started' ? todayKey : getYesterdayKey(todayKey)
  while (getDailyStatus(logs[cursor], settings) !== 'Not Started') {
    currentStreak += 1
    cursor = addDays(cursor, -1)
  }

  const sortedDates = Object.keys(logs).sort()
  let longestStreak = 0
  let running = 0
  let prevDate = null

  for (const dateKey of sortedDates) {
    if (getDailyStatus(logs[dateKey], settings) === 'Not Started') {
      running = 0
      prevDate = dateKey
      continue
    }
    if (prevDate && addDays(prevDate, 1) === dateKey) {
      running += 1
    } else {
      running = 1
    }
    if (running > longestStreak) longestStreak = running
    prevDate = dateKey
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    todayStatus,
  }
}

export function extractYouTubeId(url) {
  if (!url || typeof url !== 'string') return ''
  const trimmed = url.trim()
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
  )
  return match ? match[1] : ''
}

export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

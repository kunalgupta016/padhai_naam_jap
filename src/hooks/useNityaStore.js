import { useCallback, useEffect, useMemo, useState } from 'react'
import { getMsUntilLocalMidnight, getTodayKey } from '../utils/date'
import {
  calculateStreak,
  createEmptyDayLog,
  extractYouTubeId,
  generateId,
  getDailyStatus,
  loadStore,
  normalizeDayLog,
  normalizeSettings,
  saveStore,
  validateAndParseImport,
} from '../utils/storage'

export function useNityaStore() {
  const [store, setStore] = useState(() => loadStore())
  const [todayKey, setTodayKey] = useState(() => getTodayKey())

  // Persist to localStorage on every store change
  useEffect(() => {
    saveStore(store)
  }, [store])

  // Sync local midnight rollover & tab visibility
  useEffect(() => {
    const syncDay = () => {
      const current = getTodayKey()
      if (current !== todayKey) {
        setTodayKey(current)
        setStore((prev) => ({
          ...prev,
          beadState: { date: current, count: 0 },
        }))
      }
    }

    const timer = setTimeout(syncDay, getMsUntilLocalMidnight())
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncDay()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [todayKey])

  const todayLog = useMemo(
    () => normalizeDayLog(store.logs[todayKey]),
    [store.logs, todayKey],
  )

  const currentBead = store.beadState?.date === todayKey ? store.beadState.count : 0

  const streakStats = useMemo(
    () => calculateStreak(store.logs, store.settings, todayKey),
    [store.logs, store.settings, todayKey],
  )

  const todayTasks = useMemo(
    () => store.tasks.filter((t) => t.date === todayKey),
    [store.tasks, todayKey],
  )

  const incompletePastTasks = useMemo(
    () => store.tasks.filter((t) => !t.completed && t.date < todayKey),
    [store.tasks, todayKey],
  )

  const addJap = useCallback(
    (delta = 1) => {
      const amount = Number(delta) || 0
      if (amount === 0) return

      setStore((prev) => {
        const activeKey = getTodayKey()
        const existing = normalizeDayLog(prev.logs[activeKey])
        const prevBead = prev.beadState?.date === activeKey ? prev.beadState.count : 0

        if (amount > 0) {
          const totalBeads = prevBead + amount
          const malasAdded = Math.floor(totalBeads / 108)
          const nextBead = totalBeads % 108

          return {
            ...prev,
            logs: {
              ...prev.logs,
              [activeKey]: {
                ...existing,
                japCount: existing.japCount + amount,
                malasCompleted: existing.malasCompleted + malasAdded,
              },
            },
            beadState: { date: activeKey, count: nextBead },
          }
        }

        // Negative delta (undo)
        const nextJap = Math.max(0, existing.japCount + amount)
        const nextBead = Math.max(0, prevBead + amount)
        return {
          ...prev,
          logs: {
            ...prev.logs,
            [activeKey]: {
              ...existing,
              japCount: nextJap,
            },
          },
          beadState: { date: activeKey, count: nextBead },
        }
      })
    },
    [],
  )

  const resetBead = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      beadState: { date: getTodayKey(), count: 0 },
    }))
  }, [])

  const addKathaMinutes = useCallback((mins) => {
    const delta = Number(mins) || 0
    if (delta === 0) return
    setStore((prev) => {
      const activeKey = getTodayKey()
      const existing = normalizeDayLog(prev.logs[activeKey])
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [activeKey]: {
            ...existing,
            kathaMinutes: Math.max(0, existing.kathaMinutes + delta),
          },
        },
      }
    })
  }, [])

  const addStudyMinutes = useCallback((mins) => {
    const delta = Number(mins) || 0
    if (delta === 0) return
    setStore((prev) => {
      const activeKey = getTodayKey()
      const existing = normalizeDayLog(prev.logs[activeKey])
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [activeKey]: {
            ...existing,
            studyMinutes: Math.max(0, existing.studyMinutes + delta),
          },
        },
      }
    })
  }, [])

  const addTask = useCallback((input, subjectArg, dateArg) => {
    const payload =
      typeof input === 'string'
        ? { text: input, subject: subjectArg, date: dateArg }
        : input || {}
    const text = (payload.text || '').trim()
    if (!text) return null

    const newTask = {
      id: generateId('task'),
      text,
      subject: (payload.subject || 'General').trim() || 'General',
      completed: false,
      date: payload.date || getTodayKey(),
    }

    setStore((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }))

    return newTask
  }, [])

  const toggleTask = useCallback((id) => {
    setStore((prev) => {
      const target = prev.tasks.find((t) => t.id === id)
      if (!target) return prev

      const nextTasks = prev.tasks.map((t) =>
        t.id === id ? { ...t, completed: !t.completed } : t,
      )
      const taskDate = target.date
      const doneCount = nextTasks.filter((t) => t.date === taskDate && t.completed).length
      const existing = normalizeDayLog(prev.logs[taskDate])

      return {
        ...prev,
        tasks: nextTasks,
        logs: {
          ...prev.logs,
          [taskDate]: {
            ...existing,
            studyTasksDone: doneCount,
          },
        },
      }
    })
  }, [])

  const deleteTask = useCallback((id) => {
    setStore((prev) => {
      const target = prev.tasks.find((t) => t.id === id)
      if (!target) return prev

      const nextTasks = prev.tasks.filter((t) => t.id !== id)
      const taskDate = target.date
      const doneCount = nextTasks.filter((t) => t.date === taskDate && t.completed).length
      const existing = prev.logs[taskDate] ? normalizeDayLog(prev.logs[taskDate]) : null

      return {
        ...prev,
        tasks: nextTasks,
        logs: existing
          ? {
              ...prev.logs,
              [taskDate]: {
                ...existing,
                studyTasksDone: doneCount,
              },
            }
          : prev.logs,
      }
    })
  }, [])

  const carryOverTasks = useCallback(() => {
    const activeKey = getTodayKey()
    let movedCount = 0
    setStore((prev) => {
      const nextTasks = prev.tasks.map((t) => {
        if (!t.completed && t.date < activeKey) {
          movedCount += 1
          return { ...t, date: activeKey }
        }
        return t
      })
      if (movedCount === 0) return prev
      return { ...prev, tasks: nextTasks }
    })
    return movedCount
  }, [])

  const addKatha = useCallback((input) => {
    const title = (input?.title || '').trim()
    if (!title) return null

    const url = (input?.url || '').trim()
    const youtubeId = (input?.youtubeId || extractYouTubeId(url) || '').trim()

    const newKatha = {
      id: generateId('katha'),
      title,
      tag: (input?.tag || 'Satsang').trim() || 'Satsang',
      youtubeId,
      url,
      completed: false,
      createdAt: new Date().toISOString(),
    }

    setStore((prev) => ({
      ...prev,
      kathas: [newKatha, ...prev.kathas],
    }))

    return newKatha
  }, [])

  const toggleKatha = useCallback((id) => {
    setStore((prev) => ({
      ...prev,
      kathas: prev.kathas.map((k) =>
        k.id === id ? { ...k, completed: !k.completed } : k,
      ),
    }))
  }, [])

  const deleteKatha = useCallback((id) => {
    setStore((prev) => ({
      ...prev,
      kathas: prev.kathas.filter((k) => k.id !== id),
    }))
  }, [])

  const saveNightCheckIn = useCallback(({ mood = '', tomorrowPriority = '' }) => {
    setStore((prev) => {
      const activeKey = getTodayKey()
      const existing = normalizeDayLog(prev.logs[activeKey])
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [activeKey]: {
            ...existing,
            nightCheckIn: {
              mood: String(mood),
              tomorrowPriority: String(tomorrowPriority),
            },
          },
        },
      }
    })
  }, [])

  const updateSettings = useCallback((partialSettings) => {
    setStore((prev) => ({
      ...prev,
      settings: normalizeSettings({
        ...prev.settings,
        ...partialSettings,
        minTargets: {
          ...prev.settings.minTargets,
          ...(partialSettings?.minTargets || {}),
        },
        fullTargets: {
          ...prev.settings.fullTargets,
          ...(partialSettings?.fullTargets || {}),
        },
      }),
    }))
  }, [])

  const exportData = useCallback(() => {
    return JSON.stringify(store, null, 2)
  }, [store])

  const importData = useCallback((jsonString) => {
    try {
      const nextStore = validateAndParseImport(jsonString)
      setStore(nextStore)
      setTodayKey(getTodayKey())
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err?.message || 'Failed to import data.' }
    }
  }, [])

  const getStatusForDate = useCallback(
    (dateKey) => getDailyStatus(store.logs[dateKey] || createEmptyDayLog(), store.settings),
    [store.logs, store.settings],
  )

  return {
    todayKey,
    logs: store.logs,
    todayLog,
    settings: store.settings,
    kathas: store.kathas,
    tasks: store.tasks,
    todayTasks,
    incompletePastTasks,
    currentBead,
    dailyStatus: streakStats.todayStatus,
    currentStreak: streakStats.currentStreak,
    longestStreak: streakStats.longestStreak,
    addJap,
    resetBead,
    addKathaMinutes,
    addStudyMinutes,
    addTask,
    toggleTask,
    deleteTask,
    carryOverTasks,
    addKatha,
    toggleKatha,
    deleteKatha,
    saveNightCheckIn,
    updateSettings,
    exportData,
    importData,
    getStatusForDate,
  }
}

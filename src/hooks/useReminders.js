import { useCallback, useEffect } from 'react'
import { getNotificationPermission, sendNityaNotification } from '../utils/notifications'

export const REMINDER_SENT_STORAGE_KEY = 'nitya_reminder_sent_v1'
const CUSTOM_GRACE_WINDOW_MS = 5 * 60 * 1000

function readSentState(todayKey) {
  const fallback = { date: todayKey, customSent: false, eveningSent: false }
  try {
    const raw = localStorage.getItem(REMINDER_SENT_STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (!parsed || parsed.date !== todayKey) return fallback
    return {
      date: todayKey,
      customSent: Boolean(parsed.customSent),
      eveningSent: Boolean(parsed.eveningSent),
    }
  } catch {
    return fallback
  }
}

function writeSentState(state) {
  try {
    localStorage.setItem(REMINDER_SENT_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function parseTimeToTodayDate(timeStr, baseDate = new Date()) {
  const match = typeof timeStr === 'string' ? timeStr.match(/^(\d{2}):(\d{2})$/) : null
  const hours = match ? Math.min(23, Math.max(0, Number(match[1]))) : 7
  const minutes = match ? Math.min(59, Math.max(0, Number(match[2]))) : 0
  return new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    hours,
    minutes,
    0,
    0,
  )
}

function buildEveningPendingBody(todayLog, settings) {
  const full = settings?.fullTargets || {}
  const remMalas = Math.max(0, (full.malas ?? 5) - (todayLog?.malasCompleted ?? 0))
  const remKatha = Math.max(0, (full.kathaMinutes ?? 30) - (todayLog?.kathaMinutes ?? 0))
  const remStudy = Math.max(0, (full.studyMinutes ?? 180) - (todayLog?.studyMinutes ?? 0))

  const pending = []
  if (remMalas > 0) pending.push(`${remMalas} Mala${remMalas === 1 ? '' : 's'}`)
  if (remKatha > 0) pending.push(`${remKatha}m Katha`)
  if (remStudy > 0) pending.push(`${remStudy}m Study`)

  if (pending.length === 0) {
    return 'Check in on your remaining daily Sadhana & Study goals.'
  }
  return `Pending toward full target: ${pending.join(', ')}.`
}

export function useReminders({ settings, todayKey, todayLog, dailyStatus }) {
  const evaluateReminders = useCallback(
    (timers) => {
      const reminders = settings?.reminders
      if (!reminders?.enabled || getNotificationPermission() !== 'granted') {
        return
      }

      const now = new Date()
      const sentState = readSentState(todayKey)

      const fireCustomReminder = () => {
        const latest = readSentState(todayKey)
        if (latest.customSent) return
        writeSentState({ ...latest, customSent: true })
        void sendNityaNotification({
          title: 'Nitya Sadhana & Study',
          body: 'Time for your daily Naam Jap, Katha & Study.',
          tag: 'nitya-custom-reminder',
        })
      }

      const fireEveningReminder = () => {
        if (dailyStatus === 'Full Goal Met') return
        const latest = readSentState(todayKey)
        if (latest.eveningSent) return
        writeSentState({ ...latest, eveningSent: true })
        void sendNityaNotification({
          title: 'Evening Target Check',
          body: buildEveningPendingBody(todayLog, settings),
          tag: 'nitya-evening-reminder',
        })
      }

      if (reminders.customEnabled && !sentState.customSent) {
        const customDate = parseTimeToTodayDate(reminders.customTime || '07:00', now)
        const diffMs = customDate.getTime() - now.getTime()
        if (diffMs > 0) {
          timers.push(setTimeout(fireCustomReminder, diffMs))
        } else if (diffMs >= -CUSTOM_GRACE_WINDOW_MS) {
          fireCustomReminder()
        }
      }

      if (reminders.eveningEnabled && !sentState.eveningSent && dailyStatus !== 'Full Goal Met') {
        const eveningDate = parseTimeToTodayDate('18:00', now)
        const diffMs = eveningDate.getTime() - now.getTime()
        if (diffMs > 0) {
          timers.push(setTimeout(fireEveningReminder, diffMs))
        } else {
          fireEveningReminder()
        }
      }
    },
    [settings, todayKey, todayLog, dailyStatus],
  )

  useEffect(() => {
    const timers = []
    const clearTimers = () => {
      while (timers.length > 0) {
        clearTimeout(timers.pop())
      }
    }

    evaluateReminders(timers)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        clearTimers()
        evaluateReminders(timers)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      clearTimers()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [evaluateReminders])
}

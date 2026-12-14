import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Bell,
  BellOff,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Download,
  FileJson,
  Flame,
  Send,
  Sliders,
  Sparkles,
  Trophy,
  Upload,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { addDays, formatDisplayDate, getDateRange, parseDateKey } from '../utils/date'
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendNityaNotification,
} from '../utils/notifications'
import { createEmptyDayLog, normalizeDayLog } from '../utils/storage'

const WEEKS_TO_SHOW = 16
const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

const DEFAULT_REMINDERS = {
  enabled: false,
  customEnabled: true,
  customTime: '07:00',
  eveningEnabled: true,
}

const LEVEL_STYLES = {
  0: 'bg-[#1F2937] border-[#2A2A2A]',
  1: 'bg-[#F59E0B]/35 border-[#F59E0B]/45',
  2: 'bg-[#10B981]/50 border-[#10B981]/60',
  3: 'bg-[#10B981] border-[#34D399] shadow-[0_0_8px_rgba(16,185,129,0.45)]',
}

function getIntensityLevel(log, settings, status) {
  if (status === 'Full Goal Met') return 3
  if (status !== 'Minimum Met') return 0

  const safeLog = normalizeDayLog(log)
  const min = settings?.minTargets || {}
  const full = settings?.fullTargets || {}

  const pillars = [
    { actual: safeLog.malasCompleted, min: min.malas ?? 1, full: full.malas ?? 5 },
    { actual: safeLog.kathaMinutes, min: min.kathaMinutes ?? 10, full: full.kathaMinutes ?? 30 },
    { actual: safeLog.studyMinutes, min: min.studyMinutes ?? 30, full: full.studyMinutes ?? 180 },
  ]

  let progressSum = 0
  let anyFullMet = false

  for (const p of pillars) {
    if (p.actual >= p.full) anyFullMet = true
    if (p.full > p.min) {
      progressSum += Math.min(1, Math.max(0, (p.actual - p.min) / (p.full - p.min)))
    } else if (p.actual >= p.full) {
      progressSum += 1
    }
  }

  return anyFullMet || progressSum / pillars.length >= 0.4 ? 2 : 1
}

function formatStudyHours(totalMinutes) {
  if (!totalMinutes) return '0h'
  const hours = totalMinutes / 60
  if (hours < 10) return `${hours.toFixed(1).replace(/\.0$/, '')}h`
  return `${Math.round(hours)}h`
}

export default function StatsSettings({ store }) {
  const {
    todayKey,
    logs,
    settings,
    currentStreak,
    longestStreak,
    updateSettings,
    exportData,
    importData,
    getStatusForDate,
  } = store

  const [selectedDate, setSelectedDate] = useState(todayKey)
  const heatmapScrollRef = useRef(null)
  const fileInputRef = useRef(null)

  // Local draft override for target inputs so typing is smooth on mobile
  const [draftTargets, setDraftTargets] = useState(null)
  const [targetsSaved, setTargetsSaved] = useState(false)

  // Backup / import state
  const [showPasteImport, setShowPasteImport] = useState(false)
  const [pasteJson, setPasteJson] = useState('')
  const [backupFeedback, setBackupFeedback] = useState(null)

  // Daily reminders state
  const [notifPermission, setNotifPermission] = useState(() => getNotificationPermission())
  const [reminderFeedback, setReminderFeedback] = useState(null)

  const reminders = {
    ...DEFAULT_REMINDERS,
    ...(settings.reminders || {}),
  }

  const updateReminders = (patch) => {
    updateSettings({
      reminders: {
        ...reminders,
        ...patch,
      },
    })
  }

  const handleToggleMasterReminders = async () => {
    setReminderFeedback(null)
    if (notifPermission === 'unsupported') {
      setReminderFeedback({
        ok: false,
        message: 'Notifications are not supported in this browser.',
      })
      return
    }

    if (reminders.enabled && notifPermission === 'granted') {
      updateReminders({ enabled: false })
      return
    }

    if (notifPermission === 'granted') {
      updateReminders({ enabled: true })
      return
    }

    const result = await requestNotificationPermission()
    setNotifPermission(result)

    if (result === 'granted') {
      updateReminders({ enabled: true })
      setReminderFeedback({ ok: true, message: 'Notifications enabled.' })
    } else if (result === 'denied') {
      updateReminders({ enabled: false })
    } else if (result === 'unsupported') {
      updateReminders({ enabled: false })
      setReminderFeedback({
        ok: false,
        message: 'Notifications are not supported in this browser.',
      })
    }
  }

  const handleTestNotification = async () => {
    setReminderFeedback(null)
    let perm = getNotificationPermission()
    setNotifPermission(perm)

    if (perm === 'unsupported') {
      setReminderFeedback({
        ok: false,
        message: 'Notifications are not supported in this browser.',
      })
      return
    }

    if (perm !== 'granted') {
      perm = await requestNotificationPermission()
      setNotifPermission(perm)
      if (perm === 'granted') {
        updateReminders({ enabled: true })
      } else {
        setReminderFeedback({
          ok: false,
          message:
            perm === 'denied'
              ? 'Permission denied. Enable notifications in browser or phone site settings.'
              : 'Notification permission was not granted.',
        })
        return
      }
    }

    await sendNityaNotification({
      title: 'Nitya Reminder Test',
      body: 'Your daily Sadhana & Study reminders are active.',
      tag: 'nitya-test',
    })
    setReminderFeedback({ ok: true, message: 'Test notification sent.' })
  }

  const minDraft = draftTargets?.minTargets ?? {
    malas: String(settings.minTargets.malas),
    kathaMinutes: String(settings.minTargets.kathaMinutes),
    studyMinutes: String(settings.minTargets.studyMinutes),
  }
  const fullDraft = draftTargets?.fullTargets ?? {
    malas: String(settings.fullTargets.malas),
    kathaMinutes: String(settings.fullTargets.kathaMinutes),
    studyMinutes: String(settings.fullTargets.studyMinutes),
  }

  const updateMinDraft = (field, value) => {
    setDraftTargets((prev) => ({
      minTargets: { ...(prev?.minTargets ?? minDraft), [field]: value },
      fullTargets: prev?.fullTargets ?? fullDraft,
    }))
  }

  const updateFullDraft = (field, value) => {
    setDraftTargets((prev) => ({
      minTargets: prev?.minTargets ?? minDraft,
      fullTargets: { ...(prev?.fullTargets ?? fullDraft), [field]: value },
    }))
  }

  // Scroll heatmap to the latest week (rightmost) on mount
  useEffect(() => {
    const el = heatmapScrollRef.current
    if (el) {
      el.scrollLeft = el.scrollWidth
    }
  }, [])

  // Summary totals across all logged days
  const { totalMalas, totalStudyMinutes } = useMemo(() => {
    let malas = 0
    let studyMins = 0
    for (const entry of Object.values(logs || {})) {
      const safe = normalizeDayLog(entry)
      malas += safe.malasCompleted
      studyMins += safe.studyMinutes
    }
    return { totalMalas: malas, totalStudyMinutes: studyMins }
  }, [logs])

  // Build 16-week GitHub-style grid aligned Sunday -> Saturday
  const { weeks, monthLabels } = useMemo(() => {
    const todayDate = parseDateKey(todayKey)
    const todayDow = todayDate.getDay() // 0 = Sun ... 6 = Sat
    const endOfCurrentWeek = addDays(todayKey, 6 - todayDow)
    const startKey = addDays(endOfCurrentWeek, -(WEEKS_TO_SHOW * 7 - 1))
    const allDays = getDateRange(startKey, endOfCurrentWeek)

    const builtWeeks = []
    const labels = []
    let lastMonth = -1

    for (let w = 0; w < WEEKS_TO_SHOW; w += 1) {
      const slice = allDays.slice(w * 7, w * 7 + 7)
      builtWeeks.push(slice)

      const firstValidDay = slice.find((d) => d <= todayKey) || slice[0]
      const month = parseDateKey(firstValidDay).getMonth()
      if (month !== lastMonth) {
        labels.push(
          parseDateKey(firstValidDay).toLocaleDateString(undefined, { month: 'short' }),
        )
        lastMonth = month
      } else {
        labels.push('')
      }
    }

    return { weeks: builtWeeks, monthLabels: labels }
  }, [todayKey])

  const selectedLog = useMemo(
    () => normalizeDayLog(logs?.[selectedDate] || createEmptyDayLog()),
    [logs, selectedDate],
  )
  const selectedStatus = getStatusForDate(selectedDate)

  const handleSaveTargets = (e) => {
    e.preventDefault()
    const parseVal = (raw, fallback) => {
      const n = Number(raw)
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback
    }

    updateSettings({
      minTargets: {
        malas: parseVal(minDraft.malas, settings.minTargets.malas),
        kathaMinutes: parseVal(minDraft.kathaMinutes, settings.minTargets.kathaMinutes),
        studyMinutes: parseVal(minDraft.studyMinutes, settings.minTargets.studyMinutes),
      },
      fullTargets: {
        malas: Math.max(1, parseVal(fullDraft.malas, settings.fullTargets.malas)),
        kathaMinutes: Math.max(
          1,
          parseVal(fullDraft.kathaMinutes, settings.fullTargets.kathaMinutes),
        ),
        studyMinutes: Math.max(
          1,
          parseVal(fullDraft.studyMinutes, settings.fullTargets.studyMinutes),
        ),
      },
    })

    setDraftTargets(null)
    setTargetsSaved(true)
    setTimeout(() => setTargetsSaved(false), 2000)
  }

  const handleExport = () => {
    try {
      const json = exportData()
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `nitya-backup-${todayKey}.json`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      setBackupFeedback({
        ok: true,
        message: `Exported backup (nitya-backup-${todayKey}.json).`,
      })
    } catch {
      setBackupFeedback({ ok: false, message: 'Failed to export backup file.' })
    }
  }

  const runImport = (jsonString) => {
    if (!jsonString || !jsonString.trim()) {
      setBackupFeedback({ ok: false, message: 'Please provide valid JSON backup data.' })
      return
    }
    const res = importData(jsonString)
    if (res.ok) {
      setDraftTargets(null)
      setBackupFeedback({ ok: true, message: 'Backup restored successfully.' })
      setPasteJson('')
      setShowPasteImport(false)
    } else {
      setBackupFeedback({ ok: false, message: res.error || 'Invalid backup JSON.' })
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      runImport(typeof reader.result === 'string' ? reader.result : '')
    }
    reader.onerror = () => {
      setBackupFeedback({ ok: false, message: 'Could not read the selected file.' })
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const statusBadgeClass =
    selectedStatus === 'Full Goal Met'
      ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
      : selectedStatus === 'Minimum Met'
        ? 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30'
        : 'bg-[#222222] text-[#9CA3AF] border-[#2A2A2A]'

  return (
    <section className="space-y-4 pb-6">
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#F3F4F6]">Stats &amp; Settings</h2>
          <p className="text-xs text-[#9CA3AF]">Consistency history, daily targets &amp; backup</p>
        </div>
      </header>

      {/* Summary Stats Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
            <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Current Streak</span>
          </div>
          <p className="mt-1 text-xl font-bold text-[#F3F4F6] tabular-nums">
            {currentStreak} <span className="text-xs font-normal text-[#9CA3AF]">days</span>
          </p>
        </div>

        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
            <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Longest Streak</span>
          </div>
          <p className="mt-1 text-xl font-bold text-[#F3F4F6] tabular-nums">
            {longestStreak} <span className="text-xs font-normal text-[#9CA3AF]">days</span>
          </p>
        </div>

        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
            <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Total Malas</span>
          </div>
          <p className="mt-1 text-xl font-bold text-[#F3F4F6] tabular-nums">{totalMalas}</p>
        </div>

        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
            <Clock className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Total Study</span>
          </div>
          <p className="mt-1 text-xl font-bold text-[#F3F4F6] tabular-nums">
            {formatStudyHours(totalStudyMinutes)}
          </p>
        </div>
      </div>

      {/* GitHub-Style Activity Heatmap */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#10B981]" />
            <h3 className="text-sm font-semibold text-[#F3F4F6]">Activity Heatmap</h3>
          </div>
          <span className="text-[11px] text-[#9CA3AF]">Last {WEEKS_TO_SHOW} weeks</span>
        </div>

        <div className="flex gap-2">
          {/* Day-of-week column */}
          <div className="flex flex-col gap-1.5 pt-5 pr-1 text-[10px] text-[#6B7280] select-none">
            {DAY_LABELS.map((label, idx) => (
              <span key={idx} className="h-3.5 leading-[14px] text-center">
                {idx % 2 === 1 ? label : ''}
              </span>
            ))}
          </div>

          {/* Scrollable weeks grid */}
          <div
            ref={heatmapScrollRef}
            className="flex-1 overflow-x-auto pb-1"
            aria-label="Daily consistency heatmap"
          >
            <div className="inline-flex flex-col gap-1.5 min-w-max">
              {/* Month labels row */}
              <div className="flex gap-1.5 h-3.5">
                {monthLabels.map((mLabel, idx) => (
                  <span
                    key={idx}
                    className="w-3.5 text-[10px] leading-none text-[#9CA3AF] whitespace-nowrap"
                  >
                    {mLabel}
                  </span>
                ))}
              </div>

              {/* 7x16 grid */}
              <div className="flex gap-1.5">
                {weeks.map((week, wIdx) => (
                  <div key={wIdx} className="flex flex-col gap-1.5">
                    {week.map((dateKey) => {
                      const isFuture = dateKey > todayKey
                      if (isFuture) {
                        return <span key={dateKey} className="w-3.5 h-3.5 rounded-[3px] opacity-0" />
                      }
                      const status = getStatusForDate(dateKey)
                      const level = getIntensityLevel(logs?.[dateKey], settings, status)
                      const isSelected = selectedDate === dateKey
                      const isToday = dateKey === todayKey

                      return (
                        <button
                          key={dateKey}
                          type="button"
                          onClick={() => setSelectedDate(dateKey)}
                          title={`${dateKey}: ${status}`}
                          aria-label={`${formatDisplayDate(dateKey)}: ${status}`}
                          className={`w-3.5 h-3.5 rounded-[3px] border transition-transform active:scale-90 ${
                            LEVEL_STYLES[level]
                          } ${
                            isSelected
                              ? 'ring-2 ring-[#F3F4F6] ring-offset-1 ring-offset-[#1A1A1A]'
                              : isToday
                                ? 'ring-1 ring-[#F59E0B]/80'
                                : ''
                          }`}
                        />
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-between text-[11px] text-[#9CA3AF] pt-1">
          <span>Tap a day to inspect</span>
          <div className="flex items-center gap-1.5">
            <span>Less</span>
            <span className={`w-2.5 h-2.5 rounded-[2px] border ${LEVEL_STYLES[0]}`} title="Missed" />
            <span
              className={`w-2.5 h-2.5 rounded-[2px] border ${LEVEL_STYLES[1]}`}
              title="Minimum Met"
            />
            <span
              className={`w-2.5 h-2.5 rounded-[2px] border ${LEVEL_STYLES[2]}`}
              title="Partial"
            />
            <span
              className={`w-2.5 h-2.5 rounded-[2px] border ${LEVEL_STYLES[3]}`}
              title="Full Goal Met"
            />
            <span>More</span>
          </div>
        </div>

        {/* Selected Day Detail Card */}
        <div className="rounded-xl bg-[#121212] border border-[#2A2A2A] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#F3F4F6]">
              {formatDisplayDate(selectedDate, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
              {selectedDate === todayKey ? ' (Today)' : ''}
            </span>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${statusBadgeClass}`}
            >
              {selectedStatus}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg bg-[#1A1A1A] border border-[#2A2A2A] px-2.5 py-2">
              <div className="text-[10px] text-[#9CA3AF]">Naam Jap</div>
              <div className="mt-0.5 font-semibold text-[#F59E0B] tabular-nums">
                {selectedLog.malasCompleted}m{' '}
                <span className="text-[11px] font-normal text-[#9CA3AF]">
                  ({selectedLog.japCount})
                </span>
              </div>
            </div>

            <div className="rounded-lg bg-[#1A1A1A] border border-[#2A2A2A] px-2.5 py-2">
              <div className="text-[10px] text-[#9CA3AF]">Katha</div>
              <div className="mt-0.5 font-semibold text-[#F59E0B] tabular-nums">
                {selectedLog.kathaMinutes} min
              </div>
            </div>

            <div className="rounded-lg bg-[#1A1A1A] border border-[#2A2A2A] px-2.5 py-2">
              <div className="text-[10px] text-[#9CA3AF]">Study</div>
              <div className="mt-0.5 font-semibold text-[#10B981] tabular-nums">
                {selectedLog.studyMinutes}m{' '}
                <span className="text-[11px] font-normal text-[#9CA3AF]">
                  · {selectedLog.studyTasksDone}t
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Settings: Daily Targets + Sound & Vibration */}
      <form
        onSubmit={handleSaveTargets}
        className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#F59E0B]" />
            <h3 className="text-sm font-semibold text-[#F3F4F6]">Daily Targets</h3>
          </div>
          {targetsSaved && (
            <span className="inline-flex items-center gap-1 text-xs text-[#10B981]">
              <Check className="w-3.5 h-3.5" />
              Saved
            </span>
          )}
        </div>

        {/* Full Targets */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#10B981]">Daily Full Targets</p>
          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#9CA3AF]">Malas</span>
              <input
                type="number"
                min="1"
                inputMode="numeric"
                value={fullDraft.malas}
                onChange={(e) => updateFullDraft('malas', e.target.value)}
                className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] px-2.5 py-2 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#10B981]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#9CA3AF]">Katha (min)</span>
              <input
                type="number"
                min="1"
                inputMode="numeric"
                value={fullDraft.kathaMinutes}
                onChange={(e) => updateFullDraft('kathaMinutes', e.target.value)}
                className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] px-2.5 py-2 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#10B981]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#9CA3AF]">Study (min)</span>
              <input
                type="number"
                min="1"
                inputMode="numeric"
                value={fullDraft.studyMinutes}
                onChange={(e) => updateFullDraft('studyMinutes', e.target.value)}
                className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] px-2.5 py-2 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#10B981]"
              />
            </label>
          </div>
        </div>

        {/* Bare Minimum Targets */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#F59E0B]">Bare Minimum Targets (Streak)</p>
          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#9CA3AF]">Malas</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={minDraft.malas}
                onChange={(e) => updateMinDraft('malas', e.target.value)}
                className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] px-2.5 py-2 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#9CA3AF]">Katha (min)</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={minDraft.kathaMinutes}
                onChange={(e) => updateMinDraft('kathaMinutes', e.target.value)}
                className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] px-2.5 py-2 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#9CA3AF]">Study (min)</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={minDraft.studyMinutes}
                onChange={(e) => updateMinDraft('studyMinutes', e.target.value)}
                className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] px-2.5 py-2 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B]"
              />
            </label>
          </div>
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-[#F59E0B] text-[#121212] font-semibold text-sm py-2.5 transition-opacity hover:opacity-90 active:opacity-80"
        >
          Save Targets
        </button>

        {/* Sound & Vibration Toggles */}
        <div className="pt-2 border-t border-[#2A2A2A] space-y-2.5">
          <button
            type="button"
            onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
            className="w-full flex items-center justify-between rounded-xl bg-[#121212] border border-[#2A2A2A] px-3.5 py-2.5 text-left"
          >
            <span className="flex items-center gap-2.5 text-sm text-[#F3F4F6]">
              {settings.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#10B981]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#9CA3AF]" />
              )}
              Sound Feedback
            </span>
            <span
              className={`inline-flex items-center w-10 h-5 rounded-full p-0.5 transition-colors ${
                settings.soundEnabled ? 'bg-[#10B981]' : 'bg-[#2A2A2A]'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-[#121212] transition-transform ${
                  settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ vibrationEnabled: !settings.vibrationEnabled })}
            className="w-full flex items-center justify-between rounded-xl bg-[#121212] border border-[#2A2A2A] px-3.5 py-2.5 text-left"
          >
            <span className="flex items-center gap-2.5 text-sm text-[#F3F4F6]">
              <Vibrate
                className={`w-4 h-4 ${
                  settings.vibrationEnabled ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'
                }`}
              />
              Haptic Vibration
            </span>
            <span
              className={`inline-flex items-center w-10 h-5 rounded-full p-0.5 transition-colors ${
                settings.vibrationEnabled ? 'bg-[#F59E0B]' : 'bg-[#2A2A2A]'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-[#121212] transition-transform ${
                  settings.vibrationEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </div>
      </form>

      {/* Daily Reminders */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#F59E0B]" />
            <h3 className="text-sm font-semibold text-[#F3F4F6]">Daily Reminders</h3>
          </div>
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
              notifPermission === 'granted' && reminders.enabled
                ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
                : notifPermission === 'denied'
                  ? 'bg-red-500/10 text-red-400 border-red-500/30'
                  : 'bg-[#222222] text-[#9CA3AF] border-[#2A2A2A]'
            }`}
          >
            {notifPermission === 'unsupported'
              ? 'Unsupported'
              : notifPermission === 'denied'
                ? 'Blocked'
                : notifPermission === 'granted'
                  ? reminders.enabled
                    ? 'Active'
                    : 'Paused'
                  : 'Permission Needed'}
          </span>
        </div>

        {/* Master Enable Notifications Toggle */}
        <button
          type="button"
          onClick={handleToggleMasterReminders}
          disabled={notifPermission === 'unsupported'}
          className="w-full flex items-center justify-between rounded-xl bg-[#121212] border border-[#2A2A2A] px-3.5 py-2.5 text-left disabled:opacity-50"
        >
          <span className="flex items-center gap-2.5 text-sm text-[#F3F4F6]">
            {reminders.enabled && notifPermission === 'granted' ? (
              <Bell className="w-4 h-4 text-[#10B981]" />
            ) : (
              <BellOff className="w-4 h-4 text-[#9CA3AF]" />
            )}
            <span>
              {notifPermission === 'granted' ? 'Enable Notifications' : 'Allow & Enable Notifications'}
            </span>
          </span>
          <span
            className={`inline-flex items-center w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
              reminders.enabled && notifPermission === 'granted' ? 'bg-[#10B981]' : 'bg-[#2A2A2A]'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full bg-[#121212] transition-transform ${
                reminders.enabled && notifPermission === 'granted'
                  ? 'translate-x-5'
                  : 'translate-x-0'
              }`}
            />
          </span>
        </button>

        {notifPermission === 'denied' && (
          <div className="flex items-start gap-2 rounded-xl bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Notifications are blocked. Allow notifications for this site in your browser or phone
              site settings.
            </span>
          </div>
        )}

        {/* Custom Daily Reminder */}
        <div
          className={`rounded-xl bg-[#121212] border border-[#2A2A2A] p-3 space-y-2.5 transition-opacity ${
            reminders.enabled && notifPermission === 'granted' ? 'opacity-100' : 'opacity-65'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#F3F4F6]">Custom Daily Reminder</p>
              <p className="text-[11px] text-[#9CA3AF]">Pick your daily Sadhana &amp; Study time</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reminders.customEnabled}
              aria-label="Toggle custom daily reminder"
              onClick={() => updateReminders({ customEnabled: !reminders.customEnabled })}
              className={`inline-flex items-center w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                reminders.customEnabled ? 'bg-[#F59E0B]' : 'bg-[#2A2A2A]'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-[#121212] transition-transform ${
                  reminders.customEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {reminders.customEnabled && (
            <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#2A2A2A]">
              <span className="text-xs text-[#9CA3AF]">Reminder time</span>
              <input
                type="time"
                value={reminders.customTime || '07:00'}
                onChange={(e) => updateReminders({ customTime: e.target.value || '07:00' })}
                className="rounded-lg bg-[#1A1A1A] border border-[#2A2A2A] px-2.5 py-1.5 text-sm text-[#F3F4F6] tabular-nums [color-scheme:dark] focus:outline-none focus:border-[#F59E0B]"
              />
            </label>
          )}
        </div>

        {/* 6:00 PM Evening Target Check */}
        <button
          type="button"
          role="switch"
          aria-checked={reminders.eveningEnabled}
          onClick={() => updateReminders({ eveningEnabled: !reminders.eveningEnabled })}
          className={`w-full flex items-center justify-between gap-3 rounded-xl bg-[#121212] border border-[#2A2A2A] px-3.5 py-2.5 text-left transition-opacity ${
            reminders.enabled && notifPermission === 'granted' ? 'opacity-100' : 'opacity-65'
          }`}
        >
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[#F3F4F6]">
              6:00 PM Evening Reminder
            </span>
            <span className="block text-[11px] text-[#9CA3AF]">
              Notifies only if today&apos;s goal is not yet met
            </span>
          </span>
          <span
            className={`inline-flex items-center w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
              reminders.eveningEnabled ? 'bg-[#10B981]' : 'bg-[#2A2A2A]'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full bg-[#121212] transition-transform ${
                reminders.eveningEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </span>
        </button>

        {/* Test Notification Button */}
        <button
          type="button"
          onClick={handleTestNotification}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#121212] border border-[#2A2A2A] px-3 py-2.5 text-xs font-medium text-[#F3F4F6] hover:border-[#F59E0B]/60 transition-colors"
        >
          <Send className="w-3.5 h-3.5 text-[#F59E0B]" />
          Test Notification
        </button>

        {reminderFeedback && (
          <div
            role="status"
            className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
              reminderFeedback.ok
                ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
            }`}
          >
            {reminderFeedback.ok ? (
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{reminderFeedback.message}</span>
          </div>
        )}

        <p className="text-[11px] text-[#6B7280]">
          Local PWA reminders work best when the app is installed and active or backgrounded on
          your phone.
        </p>
      </div>

      {/* JSON Export / Import Backup */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#10B981]" />
          <h3 className="text-sm font-semibold text-[#F3F4F6]">Backup &amp; Restore</h3>
        </div>
        <p className="text-xs text-[#9CA3AF]">
          Export your logs, targets, kathas, and tasks as JSON or restore from a previous backup.
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#121212] border border-[#2A2A2A] px-3 py-2.5 text-xs font-medium text-[#F3F4F6] hover:border-[#10B981]/60 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#10B981]" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#121212] border border-[#2A2A2A] px-3 py-2.5 text-xs font-medium text-[#F3F4F6] hover:border-[#F59E0B]/60 transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#F59E0B]" />
            Import File
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowPasteImport((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
        >
          <FileJson className="w-3.5 h-3.5" />
          {showPasteImport ? 'Hide paste JSON' : 'Or paste JSON backup'}
        </button>

        {showPasteImport && (
          <div className="space-y-2">
            <textarea
              rows={4}
              value={pasteJson}
              onChange={(e) => setPasteJson(e.target.value)}
              placeholder='Paste exported Nitya JSON here...'
              className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] p-2.5 text-xs text-[#F3F4F6] font-mono focus:outline-none focus:border-[#F59E0B]"
            />
            <button
              type="button"
              onClick={() => runImport(pasteJson)}
              className="w-full rounded-xl bg-[#10B981] text-[#121212] font-semibold text-xs py-2 hover:opacity-90"
            >
              Restore from Pasted JSON
            </button>
          </div>
        )}

        {backupFeedback && (
          <div
            role="status"
            className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
              backupFeedback.ok
                ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
            }`}
          >
            {backupFeedback.ok ? (
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{backupFeedback.message}</span>
          </div>
        )}
      </div>
    </section>
  )
}

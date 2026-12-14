import { useMemo, useState } from 'react'
import {
  BatteryLow,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Headphones,
  Moon,
  Sparkles,
  Sun,
  Target,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react'
import { formatDisplayDate, getYesterdayKey } from '../utils/date'

const MOOD_OPTIONS = [
  { value: '1', label: 'Low', icon: BatteryLow },
  { value: '2', label: 'Steady', icon: Sun },
  { value: '3', label: 'Focused', icon: Zap },
]

function ProgressRing({ percent, color, label, size = 96, strokeWidth = 8 }) {
  const clamped = Math.max(0, Math.min(100, percent))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (clamped / 100) * circumference

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="#2A2A2A"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-bold tracking-tight text-[#F3F4F6] tabular-nums">
          {clamped}%
        </span>
        <span className="text-[11px] font-medium text-[#9CA3AF]">{label}</span>
      </div>
    </div>
  )
}

function formatRemainingParts(log, targets) {
  const parts = []
  const malasLeft = Math.max(0, targets.malas - log.malasCompleted)
  const kathaLeft = Math.max(0, targets.kathaMinutes - log.kathaMinutes)
  const studyLeft = Math.max(0, targets.studyMinutes - log.studyMinutes)

  if (malasLeft > 0) parts.push(`${malasLeft} ${malasLeft === 1 ? 'mala' : 'malas'}`)
  if (kathaLeft > 0) parts.push(`${kathaLeft}m katha`)
  if (studyLeft > 0) parts.push(`${studyLeft}m study`)
  return parts
}

export default function Dashboard({ store, onNavigate }) {
  const {
    todayKey,
    logs,
    todayLog,
    settings,
    todayTasks,
    dailyStatus,
    currentStreak,
    longestStreak,
    saveNightCheckIn,
  } = store

  const { minTargets, fullTargets } = settings

  // Dual ring percentages
  const bhaktiPercent = useMemo(() => {
    const malaRatio = fullTargets.malas > 0 ? Math.min(1, todayLog.malasCompleted / fullTargets.malas) : 1
    const kathaRatio =
      fullTargets.kathaMinutes > 0
        ? Math.min(1, todayLog.kathaMinutes / fullTargets.kathaMinutes)
        : 1
    return Math.round(((malaRatio + kathaRatio) / 2) * 100)
  }, [todayLog.malasCompleted, todayLog.kathaMinutes, fullTargets.malas, fullTargets.kathaMinutes])

  const completedTasks = useMemo(
    () => todayTasks.filter((t) => t.completed).length,
    [todayTasks],
  )
  const totalTasks = todayTasks.length

  const studyPercent = useMemo(() => {
    const minRatio =
      fullTargets.studyMinutes > 0
        ? Math.min(1, todayLog.studyMinutes / fullTargets.studyMinutes)
        : 1
    if (totalTasks === 0) return Math.round(minRatio * 100)
    const taskRatio = completedTasks / totalTasks
    return Math.round((minRatio * 0.75 + taskRatio * 0.25) * 100)
  }, [todayLog.studyMinutes, fullTargets.studyMinutes, completedTasks, totalTasks])

  // Streak & goal hints
  const statusMeta = useMemo(() => {
    if (dailyStatus === 'Full Goal Met') {
      return {
        badgeClass: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35',
        hint: 'All daily Bhakti & Study targets complete.',
      }
    }
    if (dailyStatus === 'Minimum Met') {
      const remaining = formatRemainingParts(todayLog, fullTargets)
      return {
        badgeClass: 'bg-[#F59E0B]/15 text-[#FFC107] border-[#F59E0B]/35',
        hint:
          remaining.length > 0
            ? `Streak safe. For Full Goal: ${remaining.join(' · ')}`
            : 'Streak safe for today.',
      }
    }
    const remainingMin = formatRemainingParts(todayLog, minTargets)
    return {
      badgeClass: 'bg-[#2A2A2A]/70 text-[#9CA3AF] border-[#2A2A2A]',
      hint:
        remainingMin.length > 0
          ? `For Minimum Streak: ${remainingMin.join(' · ')}`
          : 'Log your first session to start today.',
    }
  }, [dailyStatus, todayLog, minTargets, fullTargets])

  // Yesterday's priority for today
  const yesterdayKey = getYesterdayKey(todayKey)
  const todaysPriorityFromYesterday = logs[yesterdayKey]?.nightCheckIn?.tomorrowPriority?.trim() || ''

  // Night check-in local state
  const savedCheckIn = todayLog.nightCheckIn || { mood: '', tomorrowPriority: '' }
  const [checkInOpen, setCheckInOpen] = useState(false)
  const [mood, setMood] = useState(savedCheckIn.mood || '')
  const [tomorrowPriority, setTomorrowPriority] = useState(savedCheckIn.tomorrowPriority || '')
  const [justSaved, setJustSaved] = useState(false)

  const handleToggleCheckIn = () => {
    if (!checkInOpen) {
      setMood(savedCheckIn.mood || '')
      setTomorrowPriority(savedCheckIn.tomorrowPriority || '')
    }
    setCheckInOpen((prev) => !prev)
  }

  const handleSaveCheckIn = (e) => {
    e.preventDefault()
    saveNightCheckIn({
      mood,
      tomorrowPriority: tomorrowPriority.trim(),
    })
    setJustSaved(true)
    setTimeout(() => setJustSaved(false), 1800)
  }

  const savedMoodMeta = MOOD_OPTIONS.find((m) => m.value === savedCheckIn.mood)

  return (
    <section className="space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
            {formatDisplayDate(todayKey, { weekday: 'long', month: 'short', day: 'numeric' })}
          </p>
          <h2 className="text-xl font-semibold text-[#F3F4F6] truncate">
            Today&apos;s Sadhana &amp; Study
          </h2>
        </div>
      </header>

      {/* Yesterday's #1 Priority Banner (if set) */}
      {todaysPriorityFromYesterday && (
        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] px-4 py-3 flex items-start gap-3">
          <Target className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#9CA3AF]">
              Today&apos;s #1 Priority
            </p>
            <p className="text-sm text-[#F3F4F6] break-words">{todaysPriorityFromYesterday}</p>
          </div>
        </div>
      )}

      {/* Dual Progress Rings */}
      <div className="grid grid-cols-2 gap-3">
        {/* Bhakti Ring */}
        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-3.5 flex flex-col items-center text-center">
          <ProgressRing percent={bhaktiPercent} color="#F59E0B" label="Bhakti" />
          <div className="mt-3 w-full space-y-1 text-xs">
            <div className="flex items-center justify-between text-[#9CA3AF]">
              <span>Malas</span>
              <span className="font-medium text-[#FFC107] tabular-nums">
                {todayLog.malasCompleted}/{fullTargets.malas}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#9CA3AF]">
              <span>Katha</span>
              <span className="font-medium text-[#FFC107] tabular-nums">
                {todayLog.kathaMinutes}/{fullTargets.kathaMinutes}m
              </span>
            </div>
          </div>
        </div>

        {/* Study Ring */}
        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-3.5 flex flex-col items-center text-center">
          <ProgressRing percent={studyPercent} color="#10B981" label="Study" />
          <div className="mt-3 w-full space-y-1 text-xs">
            <div className="flex items-center justify-between text-[#9CA3AF]">
              <span>Focus</span>
              <span className="font-medium text-[#10B981] tabular-nums">
                {todayLog.studyMinutes}/{fullTargets.studyMinutes}m
              </span>
            </div>
            <div className="flex items-center justify-between text-[#9CA3AF]">
              <span>Tasks</span>
              <span className="font-medium text-[#10B981] tabular-nums">
                {completedTasks}/{totalTasks}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Minimum Streak Mode Card */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/25 flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold text-[#F3F4F6] tabular-nums">
                  {currentStreak}d Streak
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[#9CA3AF] tabular-nums">
                  <Trophy className="w-3 h-3 text-[#FFC107]" />
                  Best {longestStreak}d
                </span>
              </div>
            </div>
          </div>

          <span
            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border ${statusMeta.badgeClass}`}
          >
            {dailyStatus}
          </span>
        </div>

        <p className="text-xs text-[#9CA3AF] leading-relaxed">{statusMeta.hint}</p>
      </div>

      {/* Quick Actions */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] px-0.5">
          Quick Actions
        </h3>
        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('jap')}
            className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-[#F59E0B]/50 active:scale-[0.98] p-3 flex flex-col items-center justify-center gap-1.5 text-center transition cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl bg-[#F59E0B]/15 text-[#FFC107] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="text-xs font-medium text-[#F3F4F6] leading-tight">Naam Jap</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('katha')}
            className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-[#FFC107]/50 active:scale-[0.98] p-3 flex flex-col items-center justify-center gap-1.5 text-center transition cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl bg-[#FFC107]/15 text-[#FFC107] flex items-center justify-center">
              <Headphones className="w-4 h-4" />
            </span>
            <span className="text-xs font-medium text-[#F3F4F6] leading-tight">Resume Katha</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('study')}
            className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-[#10B981]/50 active:scale-[0.98] p-3 flex flex-col items-center justify-center gap-1.5 text-center transition cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl bg-[#10B981]/15 text-[#10B981] flex items-center justify-center">
              <Timer className="w-4 h-4" />
            </span>
            <span className="text-xs font-medium text-[#F3F4F6] leading-tight">Focus Timer</span>
          </button>
        </div>
      </div>

      {/* 10-Second Night Check-in (Collapsible) */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] overflow-hidden">
        <button
          type="button"
          onClick={handleToggleCheckIn}
          aria-expanded={checkInOpen}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#222222]/60 transition cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Moon className="w-4 h-4 text-[#9CA3AF] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#F3F4F6]">10-Second Night Check-in</p>
              {!checkInOpen && (savedMoodMeta || savedCheckIn.tomorrowPriority) && (
                <p className="text-xs text-[#9CA3AF] truncate">
                  {savedMoodMeta ? `Mood: ${savedMoodMeta.label}` : ''}
                  {savedMoodMeta && savedCheckIn.tomorrowPriority ? ' · ' : ''}
                  {savedCheckIn.tomorrowPriority ? `Next: ${savedCheckIn.tomorrowPriority}` : ''}
                </p>
              )}
            </div>
          </div>
          {checkInOpen ? (
            <ChevronUp className="w-4 h-4 text-[#9CA3AF] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#9CA3AF] shrink-0" />
          )}
        </button>

        {checkInOpen && (
          <form onSubmit={handleSaveCheckIn} className="px-4 pb-4 pt-1 space-y-3 border-t border-[#2A2A2A]">
            <div className="space-y-1.5 pt-2">
              <span className="text-xs font-medium text-[#9CA3AF]">How was today&apos;s focus?</span>
              <div className="grid grid-cols-3 gap-2">
                {MOOD_OPTIONS.map((option) => {
                  const Icon = option.icon
                  const selected = mood === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setMood(option.value)}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        selected
                          ? 'bg-[#F59E0B]/15 border-[#F59E0B]/50 text-[#FFC107]'
                          : 'bg-[#121212] border-[#2A2A2A] text-[#9CA3AF] hover:text-[#F3F4F6]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{option.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tomorrow-priority"
                className="text-xs font-medium text-[#9CA3AF] flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Tomorrow&apos;s #1 priority</span>
              </label>
              <input
                id="tomorrow-priority"
                type="text"
                value={tomorrowPriority}
                onChange={(e) => setTomorrowPriority(e.target.value)}
                placeholder="e.g. Finish OS Chapter 4 + 2 Malas"
                className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] px-3 py-2 text-sm text-[#F3F4F6] placeholder-[#9CA3AF]/60 focus:outline-none focus:border-[#10B981]/60 transition"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              {savedCheckIn.tomorrowPriority && (
                <p className="text-[11px] text-[#9CA3AF] truncate">
                  Saved: {savedCheckIn.tomorrowPriority}
                </p>
              )}
              <button
                type="submit"
                className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981]/15 hover:bg-[#10B981]/25 text-[#10B981] border border-[#10B981]/35 text-xs font-medium transition cursor-pointer"
              >
                {justSaved ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>Save Check-in</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}

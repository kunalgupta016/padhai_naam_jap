import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Trash2,
} from 'lucide-react'

const PRESETS = [
  { id: '25-5', label: '25 / 5', focus: 25, brk: 5 },
  { id: '50-10', label: '50 / 10', focus: 50, brk: 10 },
  { id: 'custom', label: 'Custom', focus: 45, brk: 10 },
]

const SUBJECT_SUGGESTIONS = ['General', 'Maths', 'Science', 'Coding', 'Reading', 'Revision']

function formatMMSS(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(528, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.18)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.56)
  } catch {
    // Ignore audio context restrictions
  }
}

export default function StudyFocus({ store }) {
  const {
    todayKey,
    todayLog,
    settings,
    todayTasks,
    incompletePastTasks,
    addStudyMinutes,
    addTask,
    toggleTask,
    deleteTask,
    carryOverTasks,
  } = store

  // Timer state
  const [presetId, setPresetId] = useState('25-5')
  const [customFocus, setCustomFocus] = useState(45)
  const [customBreak, setCustomBreak] = useState(10)
  const [phase, setPhase] = useState('focus') // 'focus' | 'break'
  const [isRunning, setIsRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(25 * 60)
  const [feedbackMsg, setFeedbackMsg] = useState('')

  // Task form state
  const [taskText, setTaskText] = useState('')
  const [taskSubject, setTaskSubject] = useState('General')

  const endTimeRef = useRef(null)
  const feedbackTimerRef = useRef(null)

  const activeFocusMins = useMemo(() => {
    if (presetId === '25-5') return 25
    if (presetId === '50-10') return 50
    return Math.max(1, Math.min(180, Number(customFocus) || 25))
  }, [presetId, customFocus])

  const activeBreakMins = useMemo(() => {
    if (presetId === '25-5') return 5
    if (presetId === '50-10') return 10
    return Math.max(1, Math.min(60, Number(customBreak) || 5))
  }, [presetId, customBreak])

  const phaseTotalSeconds = (phase === 'focus' ? activeFocusMins : activeBreakMins) * 60
  const elapsedFocusMinutes =
    phase === 'focus' ? Math.floor(Math.max(0, phaseTotalSeconds - secondsLeft) / 60) : 0

  const showFeedback = (msg) => {
    setFeedbackMsg(msg)
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
    feedbackTimerRef.current = setTimeout(() => setFeedbackMsg(''), 4000)
  }

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
    }
  }, [])

  // Accurate wall-clock countdown
  useEffect(() => {
    if (!isRunning) return

    endTimeRef.current = Date.now() + secondsLeft * 1000

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000))
      setSecondsLeft(remaining)

      if (remaining <= 0) {
        setIsRunning(false)
        if (settings?.soundEnabled) playGentleChime()
        if (settings?.vibrationEnabled && navigator.vibrate) {
          navigator.vibrate([120, 60, 120])
        }

        if (phase === 'focus') {
          addStudyMinutes(activeFocusMins)
          showFeedback(`+${activeFocusMins}m focus session logged!`)
          setPhase('break')
          setSecondsLeft(activeBreakMins * 60)
        } else {
          showFeedback('Break complete. Ready to focus!')
          setPhase('focus')
          setSecondsLeft(activeFocusMins * 60)
        }
      }
    }

    const interval = setInterval(tick, 250)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, phase, activeFocusMins, activeBreakMins])

  const handleSelectPreset = (id) => {
    setIsRunning(false)
    setPresetId(id)
    setPhase('focus')
    if (id === '25-5') setSecondsLeft(25 * 60)
    else if (id === '50-10') setSecondsLeft(50 * 60)
    else setSecondsLeft(Math.max(1, Math.min(180, Number(customFocus) || 45)) * 60)
  }

  const handleCustomFocusChange = (val) => {
    const clamped = Math.max(1, Math.min(180, Number(val) || 1))
    setCustomFocus(val === '' ? '' : clamped)
    if (!isRunning && presetId === 'custom' && phase === 'focus' && val !== '') {
      setSecondsLeft(clamped * 60)
    }
  }

  const handleCustomBreakChange = (val) => {
    const clamped = Math.max(1, Math.min(60, Number(val) || 1))
    setCustomBreak(val === '' ? '' : clamped)
    if (!isRunning && presetId === 'custom' && phase === 'break' && val !== '') {
      setSecondsLeft(clamped * 60)
    }
  }

  const handleReset = () => {
    setIsRunning(false)
    setSecondsLeft(phaseTotalSeconds)
  }

  const handleLogPartial = () => {
    if (phase !== 'focus' || elapsedFocusMinutes < 1) return
    addStudyMinutes(elapsedFocusMinutes)
    showFeedback(`Logged +${elapsedFocusMinutes}m partial focus!`)
    setIsRunning(false)
    setSecondsLeft(activeFocusMins * 60)
  }

  const handleSkipOrComplete = () => {
    setIsRunning(false)
    if (phase === 'focus') {
      if (elapsedFocusMinutes >= 1) {
        addStudyMinutes(elapsedFocusMinutes)
        showFeedback(`Logged +${elapsedFocusMinutes}m & moved to break.`)
      } else {
        showFeedback('Switched to break.')
      }
      setPhase('break')
      setSecondsLeft(activeBreakMins * 60)
    } else {
      showFeedback('Back to focus mode.')
      setPhase('focus')
      setSecondsLeft(activeFocusMins * 60)
    }
  }

  const handleQuickAdd = (mins) => {
    addStudyMinutes(mins)
    showFeedback(`+${mins}m added to today's study.`)
  }

  const handleAddTask = (e) => {
    e.preventDefault()
    if (!taskText.trim()) return
    addTask({
      text: taskText.trim(),
      subject: taskSubject.trim() || 'General',
      date: todayKey,
    })
    setTaskText('')
  }

  const handleCarryOver = () => {
    const count = carryOverTasks()
    if (count > 0) {
      showFeedback(`Carried over ${count} task${count === 1 ? '' : 's'} to today.`)
    }
  }

  // Progress calculations
  const minTarget = settings.minTargets.studyMinutes
  const fullTarget = Math.max(minTarget, settings.fullTargets.studyMinutes)
  const studied = todayLog.studyMinutes
  const progressPct = Math.min(100, Math.round((studied / fullTarget) * 100))
  const minMarkerPct = Math.min(100, Math.round((minTarget / fullTarget) * 100))

  const targetStatus =
    studied >= fullTarget
      ? 'Full Goal Met'
      : studied >= minTarget
        ? 'Minimum Met'
        : 'In Progress'

  // SVG Ring math
  const ringRadius = 74
  const ringCircumference = 2 * Math.PI * ringRadius
  const timerFraction = phaseTotalSeconds > 0 ? secondsLeft / phaseTotalSeconds : 0
  const ringOffset = ringCircumference * (1 - timerFraction)

  const completedTodayCount = todayTasks.filter((t) => t.completed).length

  return (
    <section className="space-y-4 pb-2">
      {/* Header & Study Target Progress */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#10B981] shrink-0" />
              <h2 className="text-lg font-semibold text-[#F3F4F6] tracking-tight">
                Padhai Focus
              </h2>
            </div>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              {studied}m today · Min {minTarget}m · Full {fullTarget}m
            </p>
          </div>
          <span
            className={`shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full border ${
              studied >= fullTarget
                ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40'
                : studied >= minTarget
                  ? 'bg-[#10B981]/10 text-[#34D399] border-[#10B981]/25'
                  : 'bg-[#121212] text-[#9CA3AF] border-[#2A2A2A]'
            }`}
          >
            {targetStatus}
          </span>
        </div>

        {/* Progress bar with min target marker */}
        <div className="relative h-2 w-full rounded-full bg-[#121212] overflow-hidden border border-[#2A2A2A]">
          <div
            className="h-full rounded-full bg-[#10B981] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
          {minTarget > 0 && minTarget < fullTarget && (
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#F3F4F6]/50"
              style={{ left: `${minMarkerPct}%` }}
              title={`Minimum target: ${minTarget}m`}
            />
          )}
        </div>

        {/* Quick add offline study */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] text-[#9CA3AF]">Quick log:</span>
          <div className="flex items-center gap-1.5">
            {[15, 30, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleQuickAdd(m)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#121212] text-[#F3F4F6] border border-[#2A2A2A] hover:border-[#10B981]/50 hover:text-[#10B981] active:scale-95 transition"
              >
                +{m}m
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedbackMsg && (
        <div
          role="status"
          className="rounded-xl bg-[#10B981]/12 border border-[#10B981]/35 px-3.5 py-2 text-xs font-medium text-[#34D399] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#10B981]" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Pomodoro / Focus Timer Card */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 space-y-4">
        {/* Preset Selector */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#121212] border border-[#2A2A2A]">
          {PRESETS.map((p) => {
            const active = presetId === p.id
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium transition ${
                  active
                    ? 'bg-[#10B981] text-[#052E16] font-semibold'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {p.label}
              </button>
            )
          })}
        </div>

        {/* Custom Duration Inputs */}
        {presetId === 'custom' && (
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block rounded-xl bg-[#121212] border border-[#2A2A2A] px-3 py-2">
              <span className="block text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                Focus (min)
              </span>
              <input
                type="number"
                min={1}
                max={180}
                value={customFocus}
                onChange={(e) => handleCustomFocusChange(e.target.value)}
                className="mt-0.5 w-full bg-transparent text-sm font-medium text-[#F3F4F6] focus:outline-none tabular-nums"
              />
            </label>
            <label className="block rounded-xl bg-[#121212] border border-[#2A2A2A] px-3 py-2">
              <span className="block text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                Break (min)
              </span>
              <input
                type="number"
                min={1}
                max={60}
                value={customBreak}
                onChange={(e) => handleCustomBreakChange(e.target.value)}
                className="mt-0.5 w-full bg-transparent text-sm font-medium text-[#F3F4F6] focus:outline-none tabular-nums"
              />
            </label>
          </div>
        )}

        {/* Circular Timer Display */}
        <div className="flex flex-col items-center py-1">
          <div className="relative w-44 h-44 flex items-center justify-center">
            <svg className="w-44 h-44 -rotate-90" viewBox="0 0 176 176" aria-hidden="true">
              <circle
                cx="88"
                cy="88"
                r={ringRadius}
                fill="none"
                stroke="#2A2A2A"
                strokeWidth="7"
              />
              <circle
                cx="88"
                cy="88"
                r={ringRadius}
                fill="none"
                stroke={phase === 'focus' ? '#10B981' : '#38BDF8'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                className={`text-[11px] font-semibold uppercase tracking-widest ${
                  phase === 'focus' ? 'text-[#10B981]' : 'text-[#38BDF8]'
                }`}
              >
                {phase === 'focus' ? 'Focus' : 'Break'}
              </span>
              <span className="text-4xl font-bold text-[#F3F4F6] tabular-nums tracking-tight mt-0.5">
                {formatMMSS(secondsLeft)}
              </span>
              <span className="text-[11px] text-[#9CA3AF] mt-1">
                {phase === 'focus' ? `${activeFocusMins}m session` : `${activeBreakMins}m rest`}
              </span>
            </div>
          </div>
        </div>

        {/* Timer Controls */}
        <div className="flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset timer"
            className="h-11 w-11 rounded-xl bg-[#121212] border border-[#2A2A2A] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-[#3A3A3A] flex items-center justify-center active:scale-95 transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="h-11 px-7 rounded-xl bg-[#10B981] text-[#052E16] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#34D399] active:scale-95 transition"
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Start</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSkipOrComplete}
            aria-label={phase === 'focus' ? 'Complete or skip to break' : 'Skip break'}
            title={
              phase === 'focus'
                ? elapsedFocusMinutes >= 1
                  ? `Log ${elapsedFocusMinutes}m & switch to break`
                  : 'Skip to break'
                : 'Skip break'
            }
            className="h-11 w-11 rounded-xl bg-[#121212] border border-[#2A2A2A] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-[#3A3A3A] flex items-center justify-center active:scale-95 transition"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* Partial Session Log Option */}
        {phase === 'focus' && elapsedFocusMinutes >= 1 && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleLogPartial}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#10B981] hover:text-[#34D399] px-3 py-1.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/25 transition"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Log +{elapsedFocusMinutes}m partial session</span>
            </button>
          </div>
        )}
      </div>

      {/* Daily Task Checklist Card */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#F3F4F6]">Today&apos;s Tasks</h3>
          <span className="text-xs text-[#9CA3AF] tabular-nums">
            {completedTodayCount} / {todayTasks.length} done
          </span>
        </div>

        {/* Carry-over Banner */}
        {incompletePastTasks.length > 0 && (
          <div className="rounded-xl bg-[#121212] border border-[#10B981]/35 p-3 flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#F3F4F6]">
                {incompletePastTasks.length} unfinished task
                {incompletePastTasks.length === 1 ? '' : 's'} from earlier
              </p>
              <p className="text-[11px] text-[#9CA3AF]">Move them into today&apos;s list</p>
            </div>
            <button
              type="button"
              onClick={handleCarryOver}
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#10B981] text-[#052E16] text-xs font-semibold hover:bg-[#34D399] active:scale-95 transition"
            >
              <span>Carry over</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Add Task Form */}
        <form onSubmit={handleAddTask} className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={taskText}
              onChange={(e) => setTaskText(e.target.value)}
              placeholder="Add topic or chapter..."
              className="min-w-0 flex-1 rounded-xl bg-[#121212] border border-[#2A2A2A] px-3 py-2 text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#10B981]"
            />
            <button
              type="submit"
              disabled={!taskText.trim()}
              aria-label="Add task"
              className="shrink-0 h-10 px-3.5 rounded-xl bg-[#10B981] text-[#052E16] font-semibold text-sm inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#34D399] active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>

          {/* Subject tag input + quick chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <input
              type="text"
              value={taskSubject}
              onChange={(e) => setTaskSubject(e.target.value)}
              placeholder="Subject"
              aria-label="Subject"
              className="w-24 shrink-0 rounded-lg bg-[#121212] border border-[#2A2A2A] px-2.5 py-1 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#10B981]"
            />
            {SUBJECT_SUGGESTIONS.map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => setTaskSubject(subj)}
                className={`shrink-0 px-2 py-1 rounded-lg text-[11px] border transition ${
                  taskSubject === subj
                    ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40'
                    : 'bg-[#121212] text-[#9CA3AF] border-[#2A2A2A] hover:text-[#F3F4F6]'
                }`}
              >
                {subj}
              </button>
            ))}
          </div>
        </form>

        {/* Task List or Empty State */}
        {todayTasks.length === 0 ? (
          <div className="rounded-xl bg-[#121212] border border-dashed border-[#2A2A2A] py-7 px-4 text-center space-y-1">
            <p className="text-sm font-medium text-[#9CA3AF]">No study tasks for today</p>
            <p className="text-xs text-[#6B7280]">
              Add a subject &amp; topic above to stay focused.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {todayTasks.map((task) => (
              <li
                key={task.id}
                className="flex items-start gap-2.5 rounded-xl bg-[#121212] border border-[#2A2A2A] px-3 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  aria-label={task.completed ? 'Mark task incomplete' : 'Mark task complete'}
                  className={`mt-0.5 h-5 w-5 shrink-0 rounded-md border flex items-center justify-center transition ${
                    task.completed
                      ? 'bg-[#10B981] border-[#10B981] text-[#052E16]'
                      : 'border-[#3A3A3A] bg-transparent hover:border-[#10B981]'
                  }`}
                >
                  {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                </button>

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm break-words leading-snug ${
                      task.completed ? 'line-through text-[#6B7280]' : 'text-[#F3F4F6]'
                    }`}
                  >
                    {task.text}
                  </p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-[#1A1A1A] border border-[#2A2A2A] text-[10px] font-medium text-[#10B981]">
                    {task.subject}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => deleteTask(task.id)}
                  aria-label="Delete task"
                  className="shrink-0 p-1.5 rounded-lg text-[#6B7280] hover:text-red-400 hover:bg-[#1A1A1A] transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

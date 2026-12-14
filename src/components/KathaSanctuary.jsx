import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react'
import { extractYouTubeId } from '../utils/storage'

const QUICK_TAGS = ['Satsang', 'Bhajan', 'Pravachan', 'Gita']

function formatTimer(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export default function KathaSanctuary({ store }) {
  const {
    kathas,
    todayLog,
    settings,
    addKatha,
    toggleKatha,
    deleteKatha,
    addKathaMinutes,
  } = store

  // Active katha & player state
  const [activeKathaId, setActiveKathaId] = useState(null)

  // Add katha form state
  const [showAddForm, setShowAddForm] = useState(false)
  const [urlInput, setUrlInput] = useState('')
  const [titleInput, setTitleInput] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [formError, setFormError] = useState('')

  // Queue filter state
  const [filter, setFilter] = useState('all') // 'all' | 'pending' | 'done'

  // Listening timer state (tracks elapsed seconds, auto-logs each completed minute)
  const [isRunning, setIsRunning] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const lastTickRef = useRef(null)
  const loggedMinutesRef = useRef(0)

  const activeKatha = useMemo(
    () => kathas.find((k) => k.id === activeKathaId) || null,
    [kathas, activeKathaId],
  )

  const handleDeleteKatha = (id) => {
    if (activeKathaId === id) {
      setActiveKathaId(null)
    }
    deleteKatha(id)
  }

  // Accurate wall-clock timer that auto-logs each completed minute
  useEffect(() => {
    if (!isRunning) {
      lastTickRef.current = null
      return undefined
    }

    lastTickRef.current = Date.now()

    const interval = setInterval(() => {
      const now = Date.now()
      const deltaSec = Math.floor((now - lastTickRef.current) / 1000)
      if (deltaSec <= 0) return

      lastTickRef.current += deltaSec * 1000
      setElapsedSeconds((prev) => {
        const next = prev + deltaSec
        const totalCompletedMins = Math.floor(next / 60)
        if (totalCompletedMins > loggedMinutesRef.current) {
          const minsToLog = totalCompletedMins - loggedMinutesRef.current
          loggedMinutesRef.current = totalCompletedMins
          addKathaMinutes(minsToLog)
        }
        return next
      })
    }, 500)

    return () => clearInterval(interval)
  }, [isRunning, addKathaMinutes])

  const handleToggleTimer = () => {
    setIsRunning((prev) => !prev)
  }

  const handleResetTimer = () => {
    setIsRunning(false)
    setElapsedSeconds(0)
    loggedMinutesRef.current = 0
    lastTickRef.current = null
  }

  const handleLogPartialMinute = () => {
    addKathaMinutes(1)
    handleResetTimer()
  }

  const handleAddSubmit = (e) => {
    e.preventDefault()
    const trimmedUrl = urlInput.trim()
    const trimmedTitle = titleInput.trim()
    const youtubeId = extractYouTubeId(trimmedUrl)

    if (!youtubeId) {
      setFormError('Paste a valid YouTube video URL (watch, youtu.be, shorts, or live).')
      return
    }
    if (!trimmedTitle) {
      setFormError('Please enter a title for this katha.')
      return
    }

    const created = addKatha({
      title: trimmedTitle,
      tag: tagInput.trim() || 'Satsang',
      youtubeId,
      url: trimmedUrl,
    })

    if (created) {
      setActiveKathaId(created.id)
      setUrlInput('')
      setTitleInput('')
      setTagInput('')
      setFormError('')
      setShowAddForm(false)
    }
  }

  const minTarget = settings.minTargets.kathaMinutes
  const fullTarget = settings.fullTargets.kathaMinutes
  const kathaMins = todayLog.kathaMinutes
  const progressPct = Math.min(100, Math.round((kathaMins / Math.max(1, fullTarget)) * 100))
  const minPct = Math.min(100, Math.round((minTarget / Math.max(1, fullTarget)) * 100))

  const loggedSessionMinutes = Math.floor(elapsedSeconds / 60)
  const unloggedSeconds = elapsedSeconds % 60

  const filteredKathas = useMemo(() => {
    if (filter === 'pending') return kathas.filter((k) => !k.completed)
    if (filter === 'done') return kathas.filter((k) => k.completed)
    return kathas
  }, [kathas, filter])

  const pendingCount = useMemo(() => kathas.filter((k) => !k.completed).length, [kathas])

  return (
    <section className="space-y-4 w-full max-w-full overflow-x-hidden">
      {/* Header */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-[#F3F4F6] tracking-tight">
            Katha Sanctuary
          </h2>
          <p className="text-xs sm:text-sm text-[#9CA3AF] mt-0.5">
            Distraction-free satsang &amp; listening log
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowAddForm((prev) => !prev)
            setFormError('')
          }}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#FFC107] text-[#121212] font-semibold text-xs sm:text-sm px-3 py-2 transition-colors cursor-pointer"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showAddForm ? 'Close' : 'Add Katha'}</span>
        </button>
      </header>

      {/* Today's Katha Progress Bar */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span className="text-sm font-medium text-[#F3F4F6] truncate">
              Today&apos;s Listening
            </span>
          </div>
          <div className="text-right shrink-0">
            <span className="text-sm font-semibold text-[#FFC107] tabular-nums">
              {kathaMins}m
            </span>
            <span className="text-xs text-[#9CA3AF] tabular-nums">
              {' '}
              / {fullTarget}m goal
            </span>
          </div>
        </div>

        <div className="relative h-2 w-full rounded-full bg-[#121212] border border-[#2A2A2A] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FFC107] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
          {minTarget > 0 && minTarget < fullTarget && (
            <div
              title={`Minimum target: ${minTarget}m`}
              className="absolute top-0 bottom-0 w-0.5 bg-[#F3F4F6]/40"
              style={{ left: `${minPct}%` }}
            />
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
          <span>
            {kathaMins >= fullTarget
              ? 'Full Bhakti Katha goal met'
              : kathaMins >= minTarget
                ? `Minimum (${minTarget}m) met · ${fullTarget - kathaMins}m to full`
                : `${Math.max(0, minTarget - kathaMins)}m to minimum (${minTarget}m)`}
          </span>
          <span className="tabular-nums">{progressPct}%</span>
        </div>
      </div>

      {/* Add YouTube Katha Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-2xl bg-[#1A1A1A] border border-[#F59E0B]/40 p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-medium text-[#F3F4F6]">
            <Video className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span>Bookmark YouTube Katha</span>
          </div>

          <div className="space-y-1">
            <label htmlFor="katha-url" className="block text-xs text-[#9CA3AF]">
              YouTube URL
            </label>
            <input
              id="katha-url"
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value)
                if (formError) setFormError('')
              }}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] focus:border-[#F59E0B] focus:outline-none px-3 py-2 text-sm text-[#F3F4F6] placeholder-[#9CA3AF]/50"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="katha-title" className="block text-xs text-[#9CA3AF]">
              Title
            </label>
            <input
              id="katha-title"
              type="text"
              value={titleInput}
              onChange={(e) => {
                setTitleInput(e.target.value)
                if (formError) setFormError('')
              }}
              placeholder="e.g., Sundarkand Path · Day 1"
              className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] focus:border-[#F59E0B] focus:outline-none px-3 py-2 text-sm text-[#F3F4F6] placeholder-[#9CA3AF]/50"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="katha-tag" className="block text-xs text-[#9CA3AF]">
              Tag (optional)
            </label>
            <input
              id="katha-tag"
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="Satsang"
              className="w-full rounded-xl bg-[#121212] border border-[#2A2A2A] focus:border-[#F59E0B] focus:outline-none px-3 py-2 text-sm text-[#F3F4F6] placeholder-[#9CA3AF]/50"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {QUICK_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setTagInput(tag)}
                  className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                    tagInput === tag
                      ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-[#FFC107]'
                      : 'bg-[#121212] border-[#2A2A2A] text-[#9CA3AF] hover:text-[#F3F4F6]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {formError && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false)
                setFormError('')
              }}
              className="rounded-xl border border-[#2A2A2A] px-3 py-2 text-xs font-medium text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#F59E0B] hover:bg-[#FFC107] text-[#121212] font-semibold text-xs px-4 py-2 transition-colors cursor-pointer"
            >
              Save Katha
            </button>
          </div>
        </form>
      )}

      {/* Player + Listening Timer Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Distraction-Free 16:9 Player */}
        <div className="lg:col-span-2 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-3 sm:p-4 space-y-3 min-w-0">
          {activeKatha && activeKatha.youtubeId ? (
            <>
              <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#2A2A2A] bg-black">
                <iframe
                  key={activeKatha.youtubeId}
                  src={`https://www.youtube-nocookie.com/embed/${activeKatha.youtubeId}?rel=0&modestbranding=1`}
                  title={activeKatha.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F59E0B]/15 text-[#FFC107] border border-[#F59E0B]/30">
                      {activeKatha.tag || 'Satsang'}
                    </span>
                    {activeKatha.completed && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#10B981]">
                        <CheckCircle2 className="w-3 h-3" />
                        Completed
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold text-[#F3F4F6] mt-1 break-words">
                    {activeKatha.title}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleKatha(activeKatha.id)}
                    title={activeKatha.completed ? 'Mark as pending' : 'Mark as completed'}
                    className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      activeKatha.completed
                        ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
                        : 'border-[#2A2A2A] bg-[#121212] text-[#9CA3AF] hover:text-[#F3F4F6]'
                    }`}
                  >
                    {activeKatha.completed ? 'Done' : 'Mark Done'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveKathaId(null)}
                    aria-label="Close player"
                    className="rounded-xl border border-[#2A2A2A] bg-[#121212] p-1.5 text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="aspect-video w-full rounded-xl border border-dashed border-[#2A2A2A] bg-[#121212] flex flex-col items-center justify-center text-center p-4">
              <div className="w-10 h-10 rounded-full bg-[#F59E0B]/10 border border-[#F59E0B]/25 flex items-center justify-center mb-2.5">
                <BookOpen className="w-5 h-5 text-[#F59E0B]" />
              </div>
              <p className="text-sm font-medium text-[#F3F4F6]">
                No katha selected
              </p>
              <p className="text-xs text-[#9CA3AF] mt-1 max-w-xs">
                Pick a bookmarked katha below for ad-light playback without Shorts or recommendations, or use the timer standalone for offline audio.
              </p>
            </div>
          )}
        </div>

        {/* Standalone / Companion Listening Timer */}
        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium text-[#F3F4F6]">
                <Clock className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span>Listening Timer</span>
              </div>
              {isRunning && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#FFC107]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FFC107] animate-pulse" />
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Works with the player or offline audio. Logs 1m automatically every 60s.
            </p>
          </div>

          <div className="rounded-xl bg-[#121212] border border-[#2A2A2A] py-4 px-3 text-center">
            <div className="text-3xl sm:text-4xl font-semibold tracking-wider text-[#F3F4F6] tabular-nums font-mono">
              {formatTimer(elapsedSeconds)}
            </div>
            <p className="text-[11px] text-[#9CA3AF] mt-1 tabular-nums">
              {loggedSessionMinutes > 0
                ? `${loggedSessionMinutes}m logged this session`
                : 'Ready to listen'}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleTimer}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                  isRunning
                    ? 'bg-[#F59E0B]/15 border border-[#F59E0B] text-[#FFC107] hover:bg-[#F59E0B]/25'
                    : 'bg-[#F59E0B] hover:bg-[#FFC107] text-[#121212]'
                }`}
              >
                {isRunning ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>{elapsedSeconds > 0 ? 'Resume' : 'Start'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetTimer}
                disabled={elapsedSeconds === 0 && !isRunning}
                aria-label="Reset listening timer"
                title="Reset timer"
                className="shrink-0 rounded-xl border border-[#2A2A2A] bg-[#121212] p-2.5 text-[#9CA3AF] hover:text-[#F3F4F6] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {!isRunning && unloggedSeconds >= 30 && (
              <button
                type="button"
                onClick={handleLogPartialMinute}
                className="w-full rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 hover:bg-[#F59E0B]/20 text-[#FFC107] text-xs font-medium py-2 transition-colors cursor-pointer"
              >
                Log {unloggedSeconds}s as +1m &amp; Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Playlist Queue */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#F3F4F6]">Playlist Queue</h3>
            <span className="text-xs text-[#9CA3AF] tabular-nums">
              ({pendingCount} pending · {kathas.length} total)
            </span>
          </div>

          {kathas.length > 0 && (
            <div className="inline-flex rounded-xl bg-[#121212] border border-[#2A2A2A] p-0.5 text-xs">
              {[
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Pending' },
                { id: 'done', label: 'Done' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                    filter === tab.id
                      ? 'bg-[#F59E0B]/15 text-[#FFC107] font-medium'
                      : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {kathas.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#2A2A2A] bg-[#121212] p-6 text-center space-y-2">
            <Video className="w-6 h-6 text-[#9CA3AF] mx-auto" />
            <p className="text-sm font-medium text-[#F3F4F6]">
              Your Katha queue is empty
            </p>
            <p className="text-xs text-[#9CA3AF] max-w-xs mx-auto">
              Save specific YouTube kathas or bhajans here so you can listen without falling into feed recommendations.
            </p>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#FFC107] text-xs font-medium px-3 py-2 hover:bg-[#F59E0B]/25 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add your first Katha
            </button>
          </div>
        ) : filteredKathas.length === 0 ? (
          <p className="text-xs text-[#9CA3AF] py-4 text-center">
            No {filter === 'pending' ? 'pending' : 'completed'} kathas in this filter.
          </p>
        ) : (
          <ul className="space-y-2">
            {filteredKathas.map((katha) => {
              const isActive = katha.id === activeKathaId
              return (
                <li
                  key={katha.id}
                  className={`rounded-xl border p-3 transition-colors flex items-center gap-2.5 min-w-0 ${
                    isActive
                      ? 'bg-[#F59E0B]/10 border-[#F59E0B]/60'
                      : 'bg-[#121212] border-[#2A2A2A] hover:border-[#3A3A3A]'
                  }`}
                >
                  {/* Toggle completed */}
                  <button
                    type="button"
                    onClick={() => toggleKatha(katha.id)}
                    aria-label={
                      katha.completed
                        ? `Mark ${katha.title} as pending`
                        : `Mark ${katha.title} as completed`
                    }
                    className={`shrink-0 w-6 h-6 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                      katha.completed
                        ? 'bg-[#10B981] border-[#10B981] text-[#121212]'
                        : 'border-[#2A2A2A] hover:border-[#F59E0B] text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>

                  {/* Select to play */}
                  <button
                    type="button"
                    onClick={() => setActiveKathaId(katha.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-sm font-medium truncate ${
                          katha.completed
                            ? 'line-through text-[#9CA3AF]'
                            : isActive
                              ? 'text-[#FFC107]'
                              : 'text-[#F3F4F6]'
                        }`}
                      >
                        {katha.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[11px] text-[#9CA3AF] bg-[#1A1A1A] border border-[#2A2A2A] rounded-full px-2 py-0.5">
                        {katha.tag || 'Satsang'}
                      </span>
                      {isActive && (
                        <span className="text-[11px] font-medium text-[#FFC107]">
                          Playing
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Play / Delete controls */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveKathaId(katha.id)}
                      aria-label={`Play ${katha.title}`}
                      className={`p-2 rounded-lg transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#F59E0B] text-[#121212]'
                          : 'text-[#9CA3AF] hover:text-[#FFC107] hover:bg-[#1A1A1A]'
                      }`}
                    >
                      <Play className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteKatha(katha.id)}
                      aria-label={`Delete ${katha.title}`}
                      className="p-2 rounded-lg text-[#9CA3AF] hover:text-red-400 hover:bg-[#1A1A1A] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

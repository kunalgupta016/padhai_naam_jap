import { useCallback, useEffect, useRef, useState } from 'react'
import { RotateCcw, Undo2, Vibrate, Volume2, VolumeX } from 'lucide-react'

const BEADS_PER_MALA = 108

export default function NaamJap({ store }) {
  const { currentBead, todayLog, settings, addJap, resetBead, updateSettings } = store

  const [ripples, setRipples] = useState([])
  const [malaFlash, setMalaFlash] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  const audioCtxRef = useRef(null)
  const rippleIdRef = useRef(0)
  const resetTimerRef = useRef(null)
  const flashTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {})
      }
    }
  }, [])

  const getAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx()
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {})
    }
    return audioCtxRef.current
  }, [])

  const playTapSound = useCallback(
    (isMalaComplete) => {
      if (!settings.soundEnabled) return
      try {
        const ctx = getAudioContext()
        if (!ctx) return
        const now = ctx.currentTime

        if (isMalaComplete) {
          // Gentle harmonic chime for completing 108 beads
          const freqs = [528, 792]
          freqs.forEach((freq, idx) => {
            const osc = ctx.createOscillator()
            const gain = ctx.createGain()
            osc.type = 'sine'
            osc.frequency.setValueAtTime(freq, now)
            gain.gain.setValueAtTime(0.0001, now)
            gain.gain.linearRampToValueAtTime(idx === 0 ? 0.08 : 0.04, now + 0.02)
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95)
            osc.connect(gain)
            gain.connect(ctx.destination)
            osc.start(now)
            osc.stop(now + 1.0)
          })
        } else {
          // Subtle warm bead click
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.type = 'triangle'
          osc.frequency.setValueAtTime(520, now)
          osc.frequency.exponentialRampToValueAtTime(280, now + 0.035)
          gain.gain.setValueAtTime(0.0001, now)
          gain.gain.linearRampToValueAtTime(0.055, now + 0.005)
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04)
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.start(now)
          osc.stop(now + 0.045)
        }
      } catch {
        // Ignore Web Audio errors on restricted devices
      }
    },
    [getAudioContext, settings.soundEnabled],
  )

  const spawnRipple = useCallback((clientX, clientY, rect, isMalaComplete) => {
    const id = ++rippleIdRef.current
    const x = rect ? clientX - rect.left : rect ? rect.width / 2 : 0
    const y = rect ? clientY - rect.top : rect ? rect.height / 2 : 0
    const hasCoords = Boolean(rect && clientX && clientY)

    setRipples((prev) => [
      ...prev.slice(-4),
      {
        id,
        x: hasCoords ? x : rect ? rect.width / 2 : '50%',
        y: hasCoords ? y : rect ? rect.height / 2 : '50%',
        isMalaComplete,
      },
    ])

    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id))
    }, 650)
  }, [])

  const handleTap = useCallback(
    (e) => {
      const willCompleteMala = currentBead + 1 >= BEADS_PER_MALA
      addJap(1)

      if (settings.vibrationEnabled) {
        if (willCompleteMala) {
          navigator.vibrate?.([80, 50, 80])
        } else {
          navigator.vibrate?.(15)
        }
      }

      playTapSound(willCompleteMala)

      const rect = e.currentTarget?.getBoundingClientRect?.()
      const clientX = e.clientX ?? e.touches?.[0]?.clientX ?? 0
      const clientY = e.clientY ?? e.touches?.[0]?.clientY ?? 0
      spawnRipple(clientX, clientY, rect, willCompleteMala)

      if (willCompleteMala) {
        setMalaFlash(true)
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
        flashTimerRef.current = setTimeout(() => setMalaFlash(false), 1600)
      }

      if (confirmReset) {
        setConfirmReset(false)
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
      }
    },
    [addJap, confirmReset, currentBead, playTapSound, settings.vibrationEnabled, spawnRipple],
  )

  const handleKeyDown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      handleTap(e)
    }
  }

  const handleUndo = () => {
    if (todayLog.japCount <= 0) return
    addJap(-1)
    if (settings.vibrationEnabled) {
      navigator.vibrate?.(10)
    }
  }

  const handleResetBeadClick = () => {
    if (currentBead <= 0) return
    if (!confirmReset) {
      setConfirmReset(true)
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
      resetTimerRef.current = setTimeout(() => setConfirmReset(false), 3000)
      return
    }
    resetBead()
    setConfirmReset(false)
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    if (settings.vibrationEnabled) {
      navigator.vibrate?.(20)
    }
  }

  const minTargetMalas = Math.max(0, settings.minTargets?.malas ?? 0)
  const fullTargetMalas = Math.max(1, settings.fullTargets?.malas ?? 1)
  const malaProgressPct = Math.min(100, Math.round((todayLog.malasCompleted / fullTargetMalas) * 100))
  const minMarkerPct = Math.min(100, Math.round((minTargetMalas / fullTargetMalas) * 100))
  const minMet = todayLog.malasCompleted >= minTargetMalas
  const fullMet = todayLog.malasCompleted >= fullTargetMalas

  // Bead ring SVG geometry
  const ringRadius = 66
  const ringCircumference = 2 * Math.PI * ringRadius
  const beadRatio = currentBead / BEADS_PER_MALA
  const ringOffset = ringCircumference * (1 - beadRatio)

  return (
    <section className="flex flex-col gap-3 min-h-[calc(100dvh-7.5rem)] md:min-h-[calc(100dvh-4rem)] w-full max-w-full">
      <style>{`
        @keyframes japRipple {
          0% {
            transform: translate(-50%, -50%) scale(0.25);
            opacity: 0.55;
          }
          100% {
            transform: translate(-50%, -50%) scale(2.4);
            opacity: 0;
          }
        }
      `}</style>

      {/* Top Header: Title, Feedback Toggles, and Deliberate Safety Controls */}
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-[#F3F4F6] truncate">
            Naam Jap
          </h2>
          <p className="text-xs text-[#9CA3AF]">Digital Mala · 108 Beads</p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Undo (-1) */}
          <button
            type="button"
            onClick={handleUndo}
            disabled={todayLog.japCount <= 0}
            title="Undo last bead (-1)"
            aria-label="Undo last bead"
            className="h-8 px-2.5 rounded-lg bg-[#1A1A1A] border border-[#2A2A2A] text-xs font-medium text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-[#3A3A3A] disabled:opacity-35 disabled:pointer-events-none flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>-1</span>
          </button>

          {/* Reset Current Bead (2-step safety) */}
          <button
            type="button"
            onClick={handleResetBeadClick}
            disabled={currentBead <= 0}
            title={confirmReset ? 'Tap again to confirm reset' : 'Reset current bead to 0'}
            aria-label={confirmReset ? 'Confirm reset current bead' : 'Reset current bead'}
            className={`h-8 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none ${
              confirmReset
                ? 'bg-[#F59E0B]/15 border-[#F59E0B]/60 text-[#FFC107]'
                : 'bg-[#1A1A1A] border-[#2A2A2A] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-[#3A3A3A]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{confirmReset ? 'Confirm?' : 'Reset'}</span>
          </button>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
            aria-label={settings.soundEnabled ? 'Mute sound' : 'Enable sound'}
            aria-pressed={settings.soundEnabled}
            title={settings.soundEnabled ? 'Sound On' : 'Sound Muted'}
            className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              settings.soundEnabled
                ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#FFC107]'
                : 'bg-[#1A1A1A] border-[#2A2A2A] text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Vibration Toggle */}
          <button
            type="button"
            onClick={() => updateSettings({ vibrationEnabled: !settings.vibrationEnabled })}
            aria-label={settings.vibrationEnabled ? 'Disable vibration' : 'Enable vibration'}
            aria-pressed={settings.vibrationEnabled}
            title={settings.vibrationEnabled ? 'Vibration On' : 'Vibration Off'}
            className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              settings.vibrationEnabled
                ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#FFC107]'
                : 'bg-[#1A1A1A] border-[#2A2A2A] text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <Vibrate className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Compact Daily Mala Progress Card */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] px-4 py-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[#9CA3AF]">Malas Today</span>
            <span className="font-semibold text-[#FFC107] text-sm tabular-nums">
              {todayLog.malasCompleted}
              <span className="text-[#9CA3AF] font-normal text-xs"> / {fullTargetMalas}</span>
            </span>
            {fullMet ? (
              <span className="px-1.5 py-0.5 rounded bg-[#10B981]/15 text-[#10B981] text-[10px] font-medium">
                Goal Met
              </span>
            ) : minMet && minTargetMalas > 0 ? (
              <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/15 text-[#FFC107] text-[10px] font-medium">
                Min Met
              </span>
            ) : null}
          </div>

          <div className="text-right shrink-0">
            <span className="text-[#9CA3AF]">Total Jap </span>
            <span className="font-semibold text-[#F3F4F6] tabular-nums">{todayLog.japCount}</span>
          </div>
        </div>

        {/* Progress Bar with Minimum Target Marker */}
        <div className="relative h-2 w-full rounded-full bg-[#121212] border border-[#2A2A2A] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FFC107] transition-all duration-300"
            style={{ width: `${malaProgressPct}%` }}
          />
          {minTargetMalas > 0 && minTargetMalas < fullTargetMalas && (
            <div
              title={`Minimum target: ${minTargetMalas} Malas`}
              className="absolute top-0 bottom-0 w-0.5 bg-[#F3F4F6]/60"
              style={{ left: `${minMarkerPct}%` }}
            />
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
          <span>Min target: {minTargetMalas} {minTargetMalas === 1 ? 'Mala' : 'Malas'}</span>
          <span>Full target: {fullTargetMalas} {fullTargetMalas === 1 ? 'Mala' : 'Malas'}</span>
        </div>
      </div>

      {/* Full-Screen Distraction-Free Tap Zone */}
      <button
        type="button"
        onClick={handleTap}
        onKeyDown={handleKeyDown}
        aria-label={`Tap to count bead. Current bead ${currentBead} of ${BEADS_PER_MALA}.`}
        className={`relative flex-1 min-h-[280px] w-full rounded-3xl border select-none touch-manipulation overflow-hidden flex flex-col items-center justify-center p-6 transition-all duration-300 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]/60 ${
          malaFlash
            ? 'bg-[#1F1A12] border-[#FFC107]/60 shadow-[0_0_40px_rgba(245,158,11,0.22)]'
            : 'bg-[#1A1A1A] border-[#2A2A2A] active:bg-[#1E1B16] active:border-[#F59E0B]/40'
        }`}
      >
        {/* Subtle Ambient Saffron Glow */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute w-56 h-56 rounded-full blur-3xl transition-opacity duration-500 ${
            malaFlash ? 'bg-[#FFC107]/25 opacity-100' : 'bg-[#F59E0B]/10 opacity-75'
          }`}
        />

        {/* Expanding Tap Ripples */}
        {ripples.map((r) => (
          <span
            key={r.id}
            aria-hidden="true"
            style={{
              left: r.x,
              top: r.y,
              animation: 'japRipple 620ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
            }}
            className={`pointer-events-none absolute w-36 h-36 rounded-full border ${
              r.isMalaComplete
                ? 'border-[#FFC107]/80 bg-[#FFC107]/15'
                : 'border-[#F59E0B]/50 bg-[#F59E0B]/10'
            }`}
          />
        ))}

        {/* Center Bead Progress Ring & Count */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          <div className="relative w-40 h-40 flex items-center justify-center">
            <svg className="w-40 h-40 -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
              <circle
                cx="80"
                cy="80"
                r={ringRadius}
                fill="none"
                stroke="#2A2A2A"
                strokeWidth="6"
              />
              <circle
                cx="80"
                cy="80"
                r={ringRadius}
                fill="none"
                stroke={malaFlash ? '#FFC107' : '#F59E0B'}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-200"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-bold tracking-tight text-[#F3F4F6] tabular-nums">
                {currentBead}
              </span>
              <span className="text-xs text-[#9CA3AF] mt-1 tracking-wide">
                / {BEADS_PER_MALA}
              </span>
            </div>
          </div>

          <div className="mt-5 h-5 flex items-center justify-center">
            {malaFlash ? (
              <span className="text-xs font-semibold tracking-wide text-[#FFC107]">
                108 Complete · Mala Logged
              </span>
            ) : (
              <span className="text-xs text-[#9CA3AF]">
                Tap anywhere to count
              </span>
            )}
          </div>
        </div>
      </button>
    </section>
  )
}

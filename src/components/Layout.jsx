import { BarChart3, BookOpen, Home, Sparkles, Timer } from 'lucide-react'

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home, accent: 'bhakti' },
  { id: 'jap', label: 'Jap', icon: Sparkles, accent: 'bhakti' },
  { id: 'katha', label: 'Katha', icon: BookOpen, accent: 'bhakti' },
  { id: 'study', label: 'Study', icon: Timer, accent: 'study' },
  { id: 'stats', label: 'Stats', icon: BarChart3, accent: 'neutral' },
]

export default function Layout({
  activeTab,
  onTabChange,
  currentStreak = 0,
  dailyStatus = 'Not Started',
  children,
}) {
  return (
    <div className="min-h-dvh w-full max-w-full bg-[#121212] text-[#F3F4F6] flex flex-col md:flex-row overflow-x-hidden">
      {/* Desktop Compact Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-56 md:shrink-0 bg-[#1A1A1A] border-r border-[#2A2A2A] p-4 justify-between sticky top-0 h-dvh">
        <div className="space-y-6">
          <div className="px-2 pt-1">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B] shadow-[0_0_10px_#F59E0B]" />
              <h1 className="text-lg font-semibold tracking-tight text-[#F3F4F6]">Nitya</h1>
            </div>
            <p className="text-xs text-[#9CA3AF] mt-1">Sadhana &amp; Study</p>
          </div>

          <nav className="space-y-1" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              const activeStyles =
                item.accent === 'study'
                  ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
                  : item.accent === 'bhakti'
                    ? 'bg-[#F59E0B]/15 text-[#FFC107] border-[#F59E0B]/30'
                    : 'bg-[#2A2A2A]/80 text-[#F3F4F6] border-[#3A3A3A]'

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                    isActive
                      ? activeStyles
                      : 'border-transparent text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#222222]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        <div className="rounded-xl bg-[#121212] border border-[#2A2A2A] p-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#9CA3AF]">Streak</span>
            <span className="font-semibold text-[#FFC107]">{currentStreak}d</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#9CA3AF]">Today</span>
            <span
              className={`font-medium ${
                dailyStatus === 'Full Goal Met'
                  ? 'text-[#10B981]'
                  : dailyStatus === 'Minimum Met'
                    ? 'text-[#F59E0B]'
                    : 'text-[#9CA3AF]'
              }`}
            >
              {dailyStatus}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 w-full pb-20 md:pb-8">
        <div className="max-w-4xl mx-auto px-4 py-5 md:px-8 md:py-7">{children}</div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#1A1A1A]/95 backdrop-blur border-t border-[#2A2A2A] px-1.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            const activeColor =
              item.accent === 'study'
                ? 'text-[#10B981]'
                : item.accent === 'bhakti'
                  ? 'text-[#FFC107]'
                  : 'text-[#F3F4F6]'

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive ? `${activeColor} bg-[#242424]` : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5 shrink-0" />
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

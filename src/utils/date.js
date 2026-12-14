/**
 * Local-timezone date key utilities (YYYY-MM-DD).
 * Avoids toISOString() to prevent UTC offset bugs around local midnight.
 */

export function formatDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getTodayKey() {
  return formatDateKey(new Date())
}

export function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day, 0, 0, 0, 0)
}

export function addDays(dateKey, deltaDays) {
  const d = parseDateKey(dateKey)
  d.setDate(d.getDate() + deltaDays)
  return formatDateKey(d)
}

export function getYesterdayKey(dateKey = getTodayKey()) {
  return addDays(dateKey, -1)
}

export function getTomorrowKey(dateKey = getTodayKey()) {
  return addDays(dateKey, 1)
}

export function getDateRange(startKey, endKey) {
  const keys = []
  let current = parseDateKey(startKey)
  const end = parseDateKey(endKey)
  while (current <= end) {
    keys.push(formatDateKey(current))
    current.setDate(current.getDate() + 1)
  }
  return keys
}

export function getLastNDays(n, endKey = getTodayKey()) {
  if (n <= 0) return []
  const startKey = addDays(endKey, -(n - 1))
  return getDateRange(startKey, endKey)
}

export function formatDisplayDate(
  dateKey,
  options = { weekday: 'short', month: 'short', day: 'numeric' },
) {
  const d = parseDateKey(dateKey)
  return d.toLocaleDateString(undefined, options)
}

export function getMsUntilLocalMidnight() {
  const now = new Date()
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    50,
  )
  return Math.max(1000, nextMidnight.getTime() - now.getTime())
}

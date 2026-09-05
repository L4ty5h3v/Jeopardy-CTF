const KEY = 'multilike-v1'

export const emptyState = {
  lang: 'ru',
  ageConfirmed: false,
  tooYoung: false,
  user: null,
  card: null,
  intros: [],
  chats: {},
  reported: [],
  introDay: '',
  introsToday: 0,
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...emptyState }
    return { ...emptyState, ...JSON.parse(raw) }
  } catch {
    return { ...emptyState }
  }
}

export function saveState(state) {
  localStorage.setItem(KEY, JSON.stringify(state))
}

export function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

export function remainingIntros(state) {
  const day = todayKey()
  if (state.introDay !== day) return 3
  return Math.max(0, 3 - state.introsToday)
}

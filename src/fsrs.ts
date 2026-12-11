import { DefaultScheduler, Rating, type Rating as RatingValue } from "ts-fsrs"

export type StoredCard = {
  stability: number
  stabilityFast: number
  difficulty: number
  state: number
  scheduleStatus: string
  dueAt: string
  lastReviewAt: string | null
  cardId: string
  reps: number
  lapses: number
  scheduledDays: number
  learningStep: number
}

export const RATE = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
} as const

export type RateKey = keyof typeof RATE

let schedulerPromise: ReturnType<typeof DefaultScheduler> | null = null

function scheduler() {
  schedulerPromise ??= DefaultScheduler({
    enableFuzz: false,
    learningSteps: ["1m", "10m"],
    relearningSteps: ["10m"],
  })
  return schedulerPromise
}

function revive(card: StoredCard) {
  return {
    ...card,
    dueAt: new Date(card.dueAt),
    lastReviewAt: card.lastReviewAt ? new Date(card.lastReviewAt) : null,
  }
}

function store(card: any): StoredCard {
  return {
    stability: card.stability,
    stabilityFast: card.stabilityFast ?? 0,
    difficulty: card.difficulty,
    state: card.state,
    scheduleStatus: card.scheduleStatus,
    dueAt: new Date(card.dueAt).toISOString(),
    lastReviewAt: card.lastReviewAt ? new Date(card.lastReviewAt).toISOString() : null,
    cardId: String(card.cardId),
    reps: card.reps,
    lapses: card.lapses,
    scheduledDays: card.scheduledDays,
    learningStep: card.learningStep ?? 0,
  }
}

export function isDue(card: StoredCard | undefined, now = new Date()) {
  if (!card) return true
  return new Date(card.dueAt).getTime() <= now.getTime()
}

export async function rateWord(existing: StoredCard | undefined, grade: RatingValue, now = new Date()) {
  const s = await scheduler()
  const card = existing ? revive(existing) : s.newCard({ now })
  const result = s.review({ card: card as never, grade: grade as never, now })
  return store(result.card)
}

export function soonAgain(card: StoredCard, now = new Date()) {
  return new Date(card.dueAt).getTime() - now.getTime() <= 10 * 60 * 1000
}

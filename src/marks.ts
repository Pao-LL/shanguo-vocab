/**
 * marks v1.1.0
 * 2026-12-16
 * 按鼠标选区记录任意长度的译文标记，再点黄线取消。
 */
export type TextMark = { sense: number; start: number; end: number; quote: string }

/** Reserved sense ids so root and anchor marks never collide with translation senses. */
export const SENSE_ROOT = -1
export const SENSE_ANCHOR = -2

export function isTextMark(item: unknown): item is TextMark {
  if (!item || typeof item !== "object") return false
  const mark = item as TextMark
  return Number.isInteger(mark.sense) && Number.isInteger(mark.start) && Number.isInteger(mark.end) && typeof mark.quote === "string" && mark.end === mark.start + mark.quote.length && mark.quote.trim().length > 0
}

export function cleanMarks(raw: unknown): Record<string, TextMark[]> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const out: Record<string, TextMark[]> = {}
  for (const [word, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue
    const marks = list.filter(isTextMark)
    if (marks.length) out[word] = marks
  }
  return out
}

export function markFromSelection(before: string, selected: string, sense: number): TextMark | null {
  if (!selected.trim()) return null
  return { sense, start: before.length, end: before.length + selected.length, quote: selected }
}

export function addMark(current: TextMark[] | undefined, mark: TextMark) {
  const list = (current || []).filter(isTextMark)
  const same = list.find((item) => item.sense === mark.sense && item.start === mark.start && item.end === mark.end)
  return same ? list.filter((item) => item !== same) : [...list, mark]
}

export function clearCovering(current: TextMark[] | undefined, sense: number, start: number, end: number) {
  return (current || []).filter((item) => !(item.sense === sense && item.start <= start && item.end >= end))
}

export function segments(text: string, marks: TextMark[]) {
  const cuts = new Set([0, text.length])
  for (const mark of marks) {
    if (mark.start < 0 || mark.end > text.length || mark.start >= mark.end) continue
    if (text.slice(mark.start, mark.end) !== mark.quote) continue
    cuts.add(mark.start)
    cuts.add(mark.end)
  }
  const points = [...cuts].sort((a, b) => a - b)
  const out: { text: string; start: number; end: number; on: boolean }[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i]
    const end = points[i + 1]
    out.push({
      text: text.slice(start, end),
      start,
      end,
      on: marks.some((mark) => mark.start <= start && mark.end >= end && text.slice(mark.start, mark.end) === mark.quote),
    })
  }
  return out
}

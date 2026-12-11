export type HandbookNote = {
  word: string
  root: string
  anchorLabel: string
  anchor: string
}

export type HandbookFile = {
  repairs: Record<string, string>
  notes: Record<string, HandbookNote>
}

export function headword(raw: string, book?: HandbookFile | null) {
  if (!book) return raw
  const key = raw.toLowerCase()
  return book.notes[key]?.word || book.notes[book.repairs[key]]?.word || raw
}

export function noteFor(raw: string, book?: HandbookFile | null) {
  if (!book) return undefined
  const key = raw.toLowerCase()
  return book.notes[key] || book.notes[book.repairs[key]]
}

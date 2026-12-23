import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowDownToLine, ArrowLeft, ArrowUpToLine, BookOpen, ChevronLeft, ChevronRight, Layers, Pencil, Plus, Repeat, Search, Star, Trash2, Volume2 } from "lucide-react"
import type { AppState, Book, PageSize, Word } from "./types"
import { playPronunciation } from "./audio"
import { highlightPhrase } from "./highlight"
import { isDue, RATE, rateWord, soonAgain, type RateKey } from "./fsrs"
import { ReviewCard } from "./ReviewCard"
import { FlipCard } from "./FlipCard"
import { headword, noteFor, type HandbookFile } from "./handbook"
import { GlossMarks, WordDetail } from "./WordDetail"
import { cleanMarks, type TextMark } from "./marks"

const LS_KEY = "shanguo-vocab-state-v2"
const PAGE_SIZES: PageSize[] = [5, 10, 20]
const FAV_ID = "__fav"

type Mode = "library" | "book" | "card" | "review"

const emptyState = (): AppState => ({ books: [], favorites: [], favCursor: 0, favPageSize: 10, cards: {}, marks: {}, remarks: {} })

function shuffleIndices(n: number) {
  const arr = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function uid() {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function cleanRemarks(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const out: Record<string, string> = {}
  for (const [word, text] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof text === "string" && text.length) out[word] = text
  }
  return out
}

async function loadState(): Promise<AppState> {
  if (window.vocabStore?.loadState) { const remote = await window.vocabStore.loadState(); return { ...emptyState(), ...remote, cards: remote.cards || {}, marks: cleanMarks(remote.marks), remarks: cleanRemarks(remote.remarks) } }
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) {
      const legacy = localStorage.getItem("shanguo-vocab-books-v1")
      if (legacy) return { ...emptyState(), books: JSON.parse(legacy) }
      return emptyState()
    }
    const data = JSON.parse(raw)
    return {
      books: data.books || [],
      favorites: data.favorites || [],
      favCursor: data.favCursor || 0,
      favPageSize: data.favPageSize || 10,
      cards: data.cards || {},
      marks: cleanMarks(data.marks),
      remarks: cleanRemarks(data.remarks),
    }
  } catch {
    return emptyState()
  }
}

async function saveState(state: AppState) {
  if (window.vocabStore?.saveState) return window.vocabStore.saveState(state)
  localStorage.setItem(LS_KEY, JSON.stringify(state))
  return state
}

function SenseList({ word, marks, onChangeMarks, large }: { word: Word; marks: TextMark[]; onChangeMarks: (next: TextMark[]) => void; large?: boolean }) {
  return (
    <ul className={large ? "space-y-3" : "space-y-1.5"}>
      {word.trans.map((t, i) => (
        <li key={i} className={large ? "text-[18px] leading-8" : "text-[15px] leading-7"}>
          {t.pos ? <span className="text-mute mr-2">{t.pos}</span> : null}
          <GlossMarks text={t.cn} sense={i} marks={marks} onChange={onChangeMarks} />
        </li>
      ))}
    </ul>
  )
}

function Speak({ word }: { word: string }) {
  return (
    <span className="inline-flex items-center">
      <button type="button" className="icon-btn" aria-label="英音" onClick={(e) => { e.stopPropagation(); playPronunciation(word, "uk") }}>
        <Volume2 size={16} />
        <span className="text-xs text-mute pr-1">英</span>
      </button>
      <button type="button" className="icon-btn" aria-label="美音" onClick={(e) => { e.stopPropagation(); playPronunciation(word, "us") }}>
        <Volume2 size={16} />
        <span className="text-xs text-mute pr-1">美</span>
      </button>
    </span>
  )
}

function StarBtn({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-label={on ? "取消收藏" : "收藏"}
      aria-pressed={on}
      className={`icon-btn ${on ? "star-on" : "text-mute"}`}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
    >
      <Star size={18} fill={on ? "#2DD4BF" : "none"} />
    </button>
  )
}

function Pager({
  pageDraft,
  pageCount,
  onPageDraft,
  onJump,
  query,
  onQuery,
  onSearch,
  miss,
  showSearch,
  wordLabel,
  onPageStart,
  onPageEnd,
  disablePrev,
  disableNext,
  onPrev,
  onNext,
}: {
  pageDraft: string
  pageCount: number
  onPageDraft: (value: string) => void
  onJump: (value: string) => void
  query: string
  onQuery: (value: string) => void
  onSearch: () => void
  miss: boolean
  showSearch: boolean
  wordLabel: string
  onPageStart: () => void
  onPageEnd: () => void
  disablePrev: boolean
  disableNext: boolean
  onPrev: () => void
  onNext: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-4">
      <button type="button" className="ghost-btn" onClick={onPrev} disabled={disablePrev}>
        <ChevronLeft size={18} />
        上一页
      </button>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); onJump(pageDraft) }}>
          <input
            className="tool-input page-input"
            inputMode="numeric"
            aria-label="页码"
            value={pageDraft}
            onChange={(e) => onPageDraft(e.target.value.replace(/\D/g, ""))}
            onBlur={() => onJump(pageDraft)}
            onKeyDown={(e) => e.stopPropagation()}
          />
          <span className="text-sm text-mute tabular-nums">/ {pageCount}</span>
        </form>
        <span className="text-sm text-mute">{wordLabel}</span>
        <button type="button" className="icon-btn" aria-label="本页开头" title="本页开头" onClick={onPageStart}>
          <ArrowUpToLine size={16} />
        </button>
        <button type="button" className="icon-btn" aria-label="本页末尾" title="本页末尾" onClick={onPageEnd}>
          <ArrowDownToLine size={16} />
        </button>
        {showSearch ? (
          <form className="flex items-center" onSubmit={(e) => { e.preventDefault(); onSearch() }}>
            <input
              className={`tool-input search-input ${miss ? "miss" : ""}`}
              aria-label="搜索词"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
            />
            <button type="submit" className="icon-btn" aria-label="搜索">
              <Search size={16} />
            </button>
          </form>
        ) : null}
      </div>
      <button type="button" className="ghost-btn" onClick={onNext} disabled={disableNext}>
        下一页
        <ChevronRight size={18} />
      </button>
    </div>
  )
}

export default function App() {
  const [words, setWords] = useState<Word[] | null>(null)
  const [handbook, setHandbook] = useState<HandbookFile | null>(null)
  const [state, setState] = useState<AppState>(emptyState)
  const [openId, setOpenId] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>("library")
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameVal, setRenameVal] = useState("")

  const stateRef = useRef(state)
  stateRef.current = state
  const pendingSave = useRef<AppState | null>(null)
  const saveTimer = useRef(0)
  const saveChain = useRef(Promise.resolve())

  const commit = useCallback((next: AppState, flush = false) => {
    stateRef.current = next
    setState(next)
    pendingSave.current = next
    window.clearTimeout(saveTimer.current)
    const write = () => {
      const snapshot = pendingSave.current
      if (!snapshot) return
      pendingSave.current = null
      saveChain.current = saveChain.current.then(() => saveState(snapshot)).then(() => undefined)
    }
    if (flush) write()
    else saveTimer.current = window.setTimeout(write, 200)
  }, [])

  useEffect(() => {
    const flush = () => {
      if (!pendingSave.current) return
      const snapshot = pendingSave.current
      pendingSave.current = null
      void saveState(snapshot)
    }
    window.addEventListener("beforeunload", flush)
    return () => window.removeEventListener("beforeunload", flush)
  }, [])

  const setSenseMarks = useCallback((word: string, next: TextMark[]) => {
    const prev = stateRef.current
    const marks = { ...(prev.marks || {}) }
    if (next.length) marks[word] = next
    else delete marks[word]
    commit({ ...prev, marks }, true)
  }, [commit])

  const setRemark = useCallback((word: string, text: string, flush = false) => {
    const prev = stateRef.current
    const remarks = { ...(prev.remarks || {}) }
    if (text) remarks[word] = text
    else delete remarks[word]
    commit({ ...prev, remarks }, flush)
  }, [commit])

  useEffect(() => {
    const loadWords = async () => {
      if (window.vocabStore?.loadDict) {
        setWords(await window.vocabStore.loadDict())
        return
      }
      const r = await fetch("./dicts/kaoyanshanguo2025.json")
      setWords(await r.json())
    }
    loadWords().catch(() => setWords([]))
    fetch("./dicts/handbook.json").then((r) => r.json()).then(setHandbook).catch(() => setHandbook(null))
    loadState().then(setState)
  }, [])

  const favSet = useMemo(() => new Set(state.favorites), [state.favorites])

  const favBook: Book | null = useMemo(() => {
    if (!words) return null
    const order = words.map((w, i) => (favSet.has(w.word) ? i : -1)).filter((i) => i >= 0)
    return {
      id: FAV_ID,
      name: "收藏",
      createdAt: 0,
      order,
      cursor: Math.min(state.favCursor, Math.max(0, order.length - 1)),
      pageSize: state.favPageSize,
    }
  }, [words, favSet, state.favCursor, state.favPageSize])

  const book = openId === FAV_ID ? favBook : state.books.find((b) => b.id === openId) ?? null
  const total = book?.order.length ?? 0
  const pageCount = book && total ? Math.max(1, Math.ceil(total / book.pageSize)) : 1
  const pageIndex = book && total ? Math.floor(Math.min(book.cursor, total - 1) / book.pageSize) : 0

  const pageWords = useMemo(() => {
    if (!book || !words || total === 0) return []
    const start = pageIndex * book.pageSize
    return book.order.slice(start, start + book.pageSize).map((idx, i) => ({
      pos: start + i,
      word: words[idx],
    }))
  }, [book, words, pageIndex, total])

  function patch(partial: Partial<AppState>) {
    commit({ ...stateRef.current, ...partial }, true)
  }

  function patchBook(id: string, next: Partial<Book>) {
    if (id === FAV_ID) {
      patch({
        favCursor: next.cursor ?? stateRef.current.favCursor,
        favPageSize: next.pageSize ?? stateRef.current.favPageSize,
      })
      return
    }
    patch({ books: stateRef.current.books.map((b) => (b.id === id ? { ...b, ...next } : b)) })
  }

  function createBook() {
    if (!words) return
    const n = stateRef.current.books.filter((b) => b.name.startsWith("单词本")).length + 1
    const next: Book = {
      id: uid(),
      name: `单词本 ${n}`,
      createdAt: Date.now(),
      order: shuffleIndices(words.length),
      cursor: 0,
      pageSize: 10,
    }
    patch({ books: [next, ...stateRef.current.books] })
  }

  function removeBook(id: string) {
    patch({ books: stateRef.current.books.filter((b) => b.id !== id) })
    if (openId === id) {
      setOpenId(null)
      setMode("library")
    }
  }

  function toggleFav(word: string) {
    const has = favSet.has(word)
    const favorites = has ? stateRef.current.favorites.filter((w) => w !== word) : [...stateRef.current.favorites, word]
    let favCursor = stateRef.current.favCursor
    if (has && openId === FAV_ID && book) {
      favCursor = Math.min(book.cursor, Math.max(0, favorites.length - 1))
    }
    patch({ favorites, favCursor })
  }

  function goCursor(nextCursor: number) {
    if (!book || total === 0) return
    patchBook(book.id, { cursor: Math.min(Math.max(0, nextCursor), total - 1) })
  }

  const [queue, setQueue] = useState<string[]>([])
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    if (mode !== "review" || !book || !words) return
    const due = book.order
      .map((idx) => words[idx]?.word)
      .filter((word): word is string => !!word && isDue(state.cards?.[word]))
    setQueue(due)
    setRevealed(false)
  }, [mode, openId, words])

  async function grade(key: RateKey) {
    const current = queue[0]
    if (!current) return
    const stored = await rateWord(stateRef.current.cards?.[current], RATE[key])
    const prev = stateRef.current
    commit({ ...prev, cards: { ...(prev.cards || {}), [current]: stored } }, true)
    setQueue((q) => {
      const rest = q[0] === current ? q.slice(1) : q.filter((item) => item !== current)
      return soonAgain(stored) ? [...rest, current] : rest
    })
    setRevealed(false)
  }

  useEffect(() => {
    if (mode !== "review" || !revealed) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "1") void grade("again")
      if (e.key === "2") void grade("hard")
      if (e.key === "3") void grade("good")
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mode, revealed, queue[0]])
  const currentWord = book && words && total > 0 ? words[book.order[Math.min(book.cursor, total - 1)]] : null

  useEffect(() => {
    if (mode !== "card" || !book) return
    const cursor = book.cursor
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goCursor(cursor - 1)
      if (e.key === "ArrowRight") goCursor(cursor + 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mode, book?.id, book?.cursor])

  if (!words) {
    return <div className="min-h-screen grid place-items-center text-mute">载入词库…</div>
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto max-w-[1080px] px-5 py-10 md:px-12 md:py-14">
        {mode === "library" || !book ? (
          <Library
            books={state.books}
            words={words}
            favCount={state.favorites.length}
            favWord={favBook && favBook.order.length ? headword(words[favBook.order[favBook.cursor]]?.word || "", handbook) : ""}
            handbook={handbook}
            onCreate={createBook}
            onOpen={(id, nextMode) => {
              setOpenId(id)
              setMode(nextMode)
            }}
            onDelete={removeBook}
            renameId={renameId}
            renameVal={renameVal}
            setRenameId={setRenameId}
            setRenameVal={setRenameVal}
            onRename={(id) => {
              const name = renameVal.trim()
              if (name) patchBook(id, { name })
              setRenameId(null)
            }}
          />
        ) : mode === "book" ? (
          <BookView
            book={book}
            total={total}
            pageIndex={pageIndex}
            pageCount={pageCount}
            pageWords={pageWords}
            favSet={favSet}
            handbook={handbook}
            onBack={() => {
              setOpenId(null)
              setMode("library")
            }}
            onCards={() => setMode("card")}
            onReview={() => setMode("review")}
            onPageSize={(pageSize) => patchBook(book.id, { pageSize })}
            onPrevPage={() => goCursor(Math.max(0, (pageIndex - 1) * book.pageSize))}
            onNextPage={() => goCursor(Math.min(total - 1, (pageIndex + 1) * book.pageSize))}
            onSelect={(pos) => goCursor(pos)}
            onToggleFav={toggleFav}
            words={words}
            marks={state.marks || {}}
            onChangeMarks={setSenseMarks}
            remarks={state.remarks || {}}
            onChangeRemark={setRemark}
          />
        ) : mode === "card" ? (
          <FlipCard
            book={book}
            index={Math.min(book.cursor, Math.max(total - 1, 0))}
            total={total}
            word={currentWord}
            note={currentWord ? noteFor(currentWord.word, handbook) : undefined}
            starred={!!currentWord && favSet.has(currentWord.word)}
            onBack={() => {
              setOpenId(null)
              setMode("library")
            }}
            onBook={() => setMode("book")}
            onPrev={() => goCursor((book.cursor ?? 0) - 1)}
            onNext={() => goCursor((book.cursor ?? 0) + 1)}
            onToggleFav={() => currentWord && toggleFav(currentWord.word)}
            marks={currentWord ? state.marks?.[currentWord.word] || [] : []}
            onChangeMarks={(next) => currentWord && setSenseMarks(currentWord.word, next)}
            remark={currentWord ? state.remarks?.[currentWord.word] || "" : ""}
            onChangeRemark={(text, flush) => currentWord && setRemark(currentWord.word, text, flush)}
          />
        ) : (
          <ReviewCard
            book={book}
            left={queue.length}
            word={words.find((item) => item.word === queue[0]) ?? null}
            note={queue[0] ? noteFor(queue[0], handbook) : undefined}
            revealed={revealed}
            starred={!!queue[0] && favSet.has(queue[0])}
            onBack={() => {
              setOpenId(null)
              setMode("library")
            }}
            onBook={() => setMode("book")}
            onReveal={() => setRevealed(true)}
            onRate={(key) => void grade(key)}
            onToggleFav={() => queue[0] && toggleFav(queue[0])}
            marks={queue[0] ? state.marks?.[queue[0]] || [] : []}
            onChangeMarks={(next) => queue[0] && setSenseMarks(queue[0], next)}
            remark={queue[0] ? state.remarks?.[queue[0]] || "" : ""}
            onChangeRemark={(text, flush) => queue[0] && setRemark(queue[0], text, !!flush)}
          />
        )}
      </div>
    </div>
  )
}

function Library({
  books,
  words,
  favCount,
  favWord,
  handbook,
  onCreate,
  onOpen,
  onDelete,
  renameId,
  renameVal,
  setRenameId,
  setRenameVal,
  onRename,
}: {
  books: Book[]
  words: Word[]
  favCount: number
  favWord: string
  handbook: HandbookFile | null
  onCreate: () => void
  onOpen: (id: string, mode: Mode) => void
  onDelete: (id: string) => void
  renameId: string | null
  renameVal: string
  setRenameId: (id: string | null) => void
  setRenameVal: (v: string) => void
  onRename: (id: string) => void
}) {
  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-6 pb-8 border-b border-line">
        <div>
          <p className="text-sm text-mute mb-3">闪过 2025 · {words.length} 词</p>
          <h1 className="font-serif text-5xl md:text-6xl font-semibold leading-none">闪过</h1>
        </div>
        <button type="button" onClick={onCreate} className="solid-btn">
          <Plus size={16} />
          新建
        </button>
      </header>

      <section className="py-8 border-b border-line flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl">收藏</h2>
          <p className="text-sm text-mute mt-2">
            {favCount} 词{favWord ? ` · ${favWord}` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="ghost-btn" disabled={favCount === 0} onClick={() => onOpen(FAV_ID, "book")}>
            <BookOpen size={16} />
            单词本
          </button>
          <button type="button" className="solid-btn" disabled={favCount === 0} onClick={() => onOpen(FAV_ID, "card")}>
            <Layers size={16} />
            卡片
          </button>
          <button type="button" className="solid-btn" disabled={favCount === 0} onClick={() => onOpen(FAV_ID, "review")}>
            <Repeat size={16} />
            复习
          </button>
        </div>
      </section>

      {books.length === 0 ? (
        <button type="button" onClick={onCreate} className="w-full py-24 text-mute border-b border-line hover:text-ink transition-colors duration-200">
          打乱一份新的单词本
        </button>
      ) : (
        <ul>
          {books.map((b) => {
            const cur = words[b.order[b.cursor]]
            return (
              <li key={b.id} className="py-7 border-b border-line">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    {renameId === b.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault()
                          onRename(b.id)
                        }}
                      >
                        <input
                          autoFocus
                          value={renameVal}
                          onChange={(e) => setRenameVal(e.target.value)}
                          onBlur={() => onRename(b.id)}
                          className="w-full max-w-sm border border-ink bg-sheet px-3 py-2 font-serif text-2xl"
                        />
                      </form>
                    ) : (
                      <h2 className="font-serif text-3xl">{b.name}</h2>
                    )}
                    <p className="mt-3 text-sm text-mute">第 {b.cursor + 1} / {words.length}</p>
                    <p className="font-serif text-[28px] mt-1 leading-none">{cur ? headword(cur.word, handbook) : "—"}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" aria-label="重命名" className="icon-btn" onClick={() => { setRenameId(b.id); setRenameVal(b.name) }}>
                      <Pencil size={16} />
                    </button>
                    <button type="button" aria-label="删除" className="icon-btn text-mute" onClick={() => onDelete(b.id)}>
                      <Trash2 size={16} />
                    </button>
                    <button type="button" onClick={() => onOpen(b.id, "book")} className="ghost-btn">
                      <BookOpen size={16} />
                      单词本
                    </button>
                    <button type="button" onClick={() => onOpen(b.id, "card")} className="solid-btn">
                      <Layers size={16} />
                      卡片
                    </button>
                    <button type="button" onClick={() => onOpen(b.id, "review")} className="solid-btn">
                      <Repeat size={16} />
                      复习
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function BookView({
  book,
  total,
  pageIndex,
  pageCount,
  pageWords,
  favSet,
  handbook,
  onBack,
  onCards,
  onReview,
  onPageSize,
  onPrevPage,
  onNextPage,
  onSelect,
  onToggleFav,
  words,
  marks,
  onChangeMarks,
  remarks,
  onChangeRemark,
}: {
  book: Book
  total: number
  pageIndex: number
  pageCount: number
  pageWords: { pos: number; word: Word }[]
  favSet: Set<string>
  handbook: HandbookFile | null
  onBack: () => void
  onCards: () => void
  onReview: () => void
  onPageSize: (n: PageSize) => void
  onPrevPage: () => void
  onNextPage: () => void
  onSelect: (pos: number) => void
  onToggleFav: (word: string) => void
  words: Word[]
  marks: Record<string, TextMark[]>
  onChangeMarks: (word: string, next: TextMark[]) => void
  remarks: Record<string, string>
  onChangeRemark: (word: string, text: string, flush?: boolean) => void
}) {
  const listRef = useRef<HTMLOListElement>(null)
  const [pageDraft, setPageDraft] = useState(String(pageIndex + 1))
  const [query, setQuery] = useState("")
  const [miss, setMiss] = useState(false)
  useEffect(() => {
    setPageDraft(String(pageIndex + 1))
  }, [pageIndex, book.id])
  useEffect(() => {
    setQuery("")
    setMiss(false)
  }, [book.id])

  function jumpPage(raw: string) {
    const n = Number.parseInt(raw, 10)
    if (!Number.isFinite(n)) {
      setPageDraft(String(pageIndex + 1))
      return
    }
    const page = Math.min(pageCount, Math.max(1, n))
    setPageDraft(String(page))
    onSelect((page - 1) * book.pageSize)
  }

  function searchWord() {
    const q = query.trim().toLowerCase()
    if (!q) return
    const hits = book.order.flatMap((idx, pos) => {
      const word = words[idx]
      if (!word) return []
      const shown = headword(word.word, handbook).toLowerCase()
      const raw = word.word.toLowerCase()
      const rank = shown === q || raw === q ? 0 : shown.startsWith(q) || raw.startsWith(q) ? 1 : shown.includes(q) || raw.includes(q) ? 2 : 3
      return rank < 3 ? [{ pos, rank }] : []
    })
    if (!hits.length) {
      setMiss(true)
      return
    }
    setMiss(false)
    hits.sort((a, b) => a.rank - b.rank || a.pos - b.pos)
    const best = hits[0].rank
    const pool = hits.filter((hit) => hit.rank === best)
    const next = pool.find((hit) => hit.pos > book.cursor) || pool[0]
    onSelect(next.pos)
  }

  function goPageEdge(edge: "start" | "end") {
    if (!pageWords.length) return
    const item = edge === "start" ? pageWords[0] : pageWords[pageWords.length - 1]
    onSelect(item.pos)
    const node = edge === "start" ? listRef.current?.firstElementChild : listRef.current?.lastElementChild
    node?.scrollIntoView({ block: edge === "start" ? "start" : "end" })
  }

  const wordLabel = total === 0 ? "空" : `第 ${Math.min(book.cursor, Math.max(total - 1, 0)) + 1} / ${total}`
  const pager = (showSearch: boolean) => (
    <Pager
      pageDraft={pageDraft}
      pageCount={pageCount}
      onPageDraft={setPageDraft}
      onJump={jumpPage}
      query={query}
      onQuery={(value) => { setQuery(value); setMiss(false) }}
      onSearch={searchWord}
      miss={miss}
      showSearch={showSearch}
      wordLabel={wordLabel}
      onPageStart={() => goPageEdge("start")}
      onPageEnd={() => goPageEdge("end")}
      disablePrev={pageIndex === 0}
      disableNext={pageIndex >= pageCount - 1}
      onPrev={onPrevPage}
      onNext={onNextPage}
    />
  )
  return (
    <div>
      <header className="flex flex-wrap items-center gap-3 pb-6 border-b border-line">
        <button type="button" onClick={onBack} className="ghost-btn">
          <ArrowLeft size={16} />
          书库
        </button>
        <h1 className="font-serif text-3xl">{book.name}</h1>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={onCards} className="ghost-btn" disabled={total === 0}>
            <Layers size={16} />
            卡片
          </button>
          <button type="button" onClick={onReview} className="solid-btn" disabled={total === 0}>
            <Repeat size={16} />
            复习
          </button>
          <div className="flex overflow-hidden rounded-full border border-line">
            {PAGE_SIZES.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onPageSize(n)}
                className={`min-h-11 min-w-11 duration-180 ${book.pageSize === n ? "bg-accent text-ink" : "hover:bg-accent/15"}`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </header>

      {total === 0 ? (
        <div className="py-24 text-center text-mute">还没有收藏</div>
      ) : (
        <>
          {pager(true)}
          <ol ref={listRef} className="page-list border-t border-line">
            {pageWords.map(({ pos, word }) => {
              const active = pos === book.cursor
              return (
                <li key={`${word.word}-${pos}`} className={`border-b border-line ${active ? "row-current" : ""}`}>
                  <div
                    className="py-6 pr-2 pl-4 md:pl-5 flex gap-6 items-start"
                    onClick={() => onSelect(pos)}
                    onKeyDown={(e) => { if (e.key === "Enter") onSelect(pos) }}
                    role="button"
                    tabIndex={0}
                  >
                    <span className="w-8 shrink-0 text-mute tabular-nums text-sm pt-2">{pos + 1}</span>
                    <div className="w-[200px] shrink-0">
                      <div className="font-serif text-[32px] leading-none">{headword(word.word, handbook)}</div>
                      <div className="ipa text-mute text-sm mt-3 leading-6">
                        英 /{word.phonetic0}/
                        <br />
                        美 /{word.phonetic1}/
                      </div>
                      <div className="flex items-center -ml-2 mt-2">
                        <Speak word={headword(word.word, handbook)} />
                        <StarBtn on={favSet.has(word.word)} onToggle={() => onToggleFav(word.word)} />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1 pt-1">
                      <WordDetail word={word} note={noteFor(word.word, handbook)} dense marks={marks[word.word] || []} onChangeMarks={(next) => onChangeMarks(word.word, next)} remark={remarks[word.word] || ""} onChangeRemark={(text, flush) => onChangeRemark(word.word, text, flush)} />
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
          {pager(false)}
        </>
      )}
    </div>
  )
}

function CardView({
  book,
  total,
  word,
  starred,
  onBack,
  onBook,
  onPrev,
  onNext,
  onToggleFav,
}: {
  book: Book
  total: number
  word: Word | null
  starred: boolean
  onBack: () => void
  onBook: () => void
  onPrev: () => void
  onNext: () => void
  onToggleFav: () => void
}) {
  if (!word || total === 0) {
    return (
      <div>
        <button type="button" onClick={onBack} className="ghost-btn mb-8">
          <ArrowLeft size={16} />
          书库
        </button>
        <div className="text-mute">还没有收藏</div>
      </div>
    )
  }
  return (
    <div>
      <header className="flex flex-wrap items-center gap-3 pb-6 border-b border-line mb-12">
        <button type="button" onClick={onBack} className="ghost-btn">
          <ArrowLeft size={16} />
          书库
        </button>
        <h1 className="font-serif text-3xl">{book.name}</h1>
        <button type="button" onClick={onBook} className="ml-auto ghost-btn">
          <BookOpen size={16} />
          单词本
        </button>
      </header>

      <article className="max-w-[720px]">
        <div className="flex items-center justify-between text-sm text-mute">
          <span>第 {book.cursor + 1} / {total}</span>
          <StarBtn on={starred} onToggle={onToggleFav} />
        </div>
        <h2 className="mt-6 font-serif text-6xl md:text-7xl leading-none">{word.word}</h2>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-mute">
          <span>英 /{word.phonetic0}/</span>
          <span>美 /{word.phonetic1}/</span>
          <Speak word={word.word} />
        </div>
        <div className="mt-10 pt-8 border-t border-line">
          <SenseList word={word} large marks={[]} onChangeMarks={() => undefined} />
        </div>
        {word.sentences?.length > 0 && (
          <section className="mt-10 pt-8 border-t border-line">
            <h3 className="text-sm text-mute mb-4">例句</h3>
            <ul className="space-y-6">
              {word.sentences.map((s, i) => (
                <li key={i}>
                  <p className="font-serif text-[22px] leading-8">{highlightPhrase(s.c, word.word)}</p>
                  <p className="text-mute mt-1 leading-7">{s.cn}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="mt-12 flex justify-between border-t border-line pt-6">
          <button type="button" onClick={onPrev} disabled={book.cursor === 0} className="ghost-btn">
            上一张
          </button>
          <button type="button" onClick={onNext} disabled={book.cursor >= total - 1} className="solid-btn">
            下一张
          </button>
        </div>
      </article>
    </div>
  )
}

import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Star } from "lucide-react"
import type { Book, Word } from "./types"
import type { HandbookNote } from "./handbook"
import { WordDetail } from "./WordDetail"
import { playPronunciation } from "./audio"
import { highlightPhrase } from "./highlight"

export function FlipCard({
  book,
  index,
  total,
  word,
  starred,
  note,
  onBack,
  onBook,
  onPrev,
  onNext,
  onToggleFav,
  marks = [],
  onChangeMarks,
  remark = "",
  onChangeRemark,
}: {
  book: Book
  index: number
  total: number
  word: Word | null
  starred: boolean
  note?: HandbookNote
  onBack: () => void
  onBook: () => void
  onPrev: () => void
  onNext: () => void
  onToggleFav: () => void
  marks?: import('./marks').TextMark[]
  onChangeMarks?: (next: import('./marks').TextMark[]) => void
  remark?: string
  onChangeRemark?: (text: string, flush?: boolean) => void
}) {
  const shown = note?.word || word?.word || ""
  if (!word || total === 0) {
    return (
      <div>
        <button type="button" onClick={onBack} className="ghost-btn mb-8">
          <ArrowLeft size={16} />
          书库
        </button>
        <p className="font-serif text-3xl">没有单词</p>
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
          <span>第 {index + 1} / {total}</span>
          <button type="button" aria-label={starred ? "取消收藏" : "收藏"} aria-pressed={starred} className="icon-btn" onClick={onToggleFav}>
            <Star size={18} fill={starred ? "#2DD4BF" : "none"} />
          </button>
        </div>
        <h2 className="mt-6 font-serif text-6xl md:text-7xl leading-none">{shown}</h2>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-mute ipa">
          <span>英 /{word.phonetic0}/</span>
          <span>美 /{word.phonetic1}/</span>
          <button type="button" className="icon-btn" aria-label="英音" onClick={() => playPronunciation(shown, "uk")}>英</button>
          <button type="button" className="icon-btn" aria-label="美音" onClick={() => playPronunciation(shown, "us")}>美</button>
        </div>
        <div className="mt-10 pt-8 border-t border-line">
          <WordDetail word={word} note={note} marks={marks} onChangeMarks={onChangeMarks} remark={remark} onChangeRemark={onChangeRemark} />
        </div>
        {word.sentences?.[0] ? (
          <section className="mt-8">
            <p className="font-serif text-[22px] leading-8">{highlightPhrase(word.sentences[0].c, word.word)}</p>
            <p className="text-mute mt-1 leading-7">{word.sentences[0].cn}</p>
          </section>
        ) : null}
        <div className="mt-12 flex justify-between border-t border-line pt-6">
          <button type="button" className="ghost-btn" onClick={onPrev} disabled={index === 0}>
            <ChevronLeft size={16} />
            上一张
          </button>
          <button type="button" className="solid-btn" onClick={onNext} disabled={index >= total - 1}>
            下一张
            <ChevronRight size={16} />
          </button>
        </div>
      </article>
    </div>
  )
}

import { ArrowLeft, BookOpen, Star } from "lucide-react"
import type { Book, Word } from "./types"
import type { RateKey } from "./fsrs"
import { playPronunciation } from "./audio"
import { highlightPhrase } from "./highlight"

function Speak({ word }: { word: string }) {
  return (
    <span className="inline-flex items-center">
      <button type="button" className="icon-btn" aria-label="英音" onClick={(e) => { e.stopPropagation(); playPronunciation(word, "uk") }}>
        英
      </button>
      <button type="button" className="icon-btn" aria-label="美音" onClick={(e) => { e.stopPropagation(); playPronunciation(word, "us") }}>
        美
      </button>
    </span>
  )
}

export function ReviewCard({
  book,
  left,
  word,
  revealed,
  starred,
  onBack,
  onBook,
  onReveal,
  onRate,
  onToggleFav,
}: {
  book: Book
  left: number
  word: Word | null
  revealed: boolean
  starred: boolean
  onBack: () => void
  onBook: () => void
  onReveal: () => void
  onRate: (key: RateKey) => void
  onToggleFav: () => void
}) {
  if (!word) {
    return (
      <div>
        <button type="button" onClick={onBack} className="ghost-btn mb-8">
          <ArrowLeft size={16} />
          书库
        </button>
        <p className="font-serif text-3xl">没有到期</p>
      </div>
    )
  }
  const [first, ...rest] = word.trans || []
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
          <span>到期 {left}</span>
          <button type="button" aria-label={starred ? "取消收藏" : "收藏"} aria-pressed={starred} className="icon-btn" onClick={onToggleFav}>
            <Star size={18} fill={starred ? "#2DD4BF" : "none"} />
          </button>
        </div>
        <h2 className="mt-6 font-serif text-6xl md:text-7xl leading-none">{word.word}</h2>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-mute">
          <span>英 /{word.phonetic0}/</span>
          <span>美 /{word.phonetic1}/</span>
          <Speak word={word.word} />
        </div>
        {!revealed ? (
          <div className="mt-12">
            <button type="button" className="solid-btn" onClick={onReveal}>看释义</button>
          </div>
        ) : (
          <>
            <div className="mt-10 pt-8 border-t border-line space-y-6">
              {first ? (
                <p className="text-[18px] leading-8">
                  <span className="text-mute mr-2">常见义</span>
                  {first.pos ? <span className="text-mute mr-2">{first.pos}</span> : null}
                  {first.cn}
                </p>
              ) : null}
              {rest.length > 0 ? (
                <ul className="space-y-2">
                  {rest.map((sense, i) => (
                    <li key={i} className="text-[18px] leading-8">
                      <span className="mr-2" style={{ color: "#0F766E" }}>其他义</span>
                      {sense.pos ? <span className="text-mute mr-2">{sense.pos}</span> : null}
                      {sense.cn}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            {word.sentences?.[0] ? (
              <section className="mt-8">
                <p className="font-serif text-[22px] leading-8">{highlightPhrase(word.sentences[0].c, word.word)}</p>
                <p className="text-mute mt-1 leading-7">{word.sentences[0].cn}</p>
              </section>
            ) : null}
            <div className="mt-12 flex flex-wrap gap-3 border-t border-line pt-6">
              <button type="button" className="ghost-btn" onClick={() => onRate("again")}>忘了</button>
              <button type="button" className="ghost-btn" onClick={() => onRate("hard")}>模糊</button>
              <button type="button" className="solid-btn" onClick={() => onRate("good")}>秒懂</button>
            </div>
          </>
        )}
      </article>
    </div>
  )
}
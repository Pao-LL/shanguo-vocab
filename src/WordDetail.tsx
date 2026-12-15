import { useRef, type ReactNode } from "react"
import type { Word } from "./types"
import type { HandbookNote } from "./handbook"
import { addMark, clearCovering, markFromSelection, segments, type TextMark } from "./marks"

export function GlossMarks({ text, sense, marks, onChange }: { text: string; sense: number; marks: TextMark[]; onChange?: (next: TextMark[]) => void }) {
  const ref = useRef<HTMLSpanElement>(null)
  const dragged = useRef(false)
  const mine = marks.filter((mark) => mark.sense === sense)
  const parts = segments(text, mine)

  function remember() {
    const root = ref.current
    const sel = window.getSelection()
    if (!root || !sel || sel.isCollapsed || !onChange) return
    const range = sel.getRangeAt(0)
    if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return
    const before = document.createRange()
    before.selectNodeContents(root)
    before.setEnd(range.startContainer, range.startOffset)
    const mark = markFromSelection(before.toString(), range.toString(), sense)
    if (!mark || text.slice(mark.start, mark.end) !== mark.quote) return
    onChange(addMark(marks, mark))
  }

  return (
    <span ref={ref} className="sense-text" onMouseDown={() => { dragged.current = false }} onMouseMove={() => { dragged.current = true }} onMouseUp={(e) => { e.stopPropagation(); remember() }} onClick={(e) => e.stopPropagation()}>
      {parts.map((part) => part.on ? (
        <span
          key={part.start}
          className="sense-mark"
          onClick={(e) => {
            e.stopPropagation()
            if (dragged.current) return
            onChange?.(clearCovering(marks, sense, part.start, part.end))
          }}
        >
          {part.text}
        </span>
      ) : (
        <span key={part.start}>{part.text}</span>
      ))}
    </span>
  )
}

function Block({ label, body, children }: { label: string; body: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-[12px] leading-4 text-mute">{label}</div>
      <div className={`mt-0.5 ${body}`}>{children}</div>
    </div>
  )
}

function RootLine({ text }: { text: string }) {
  const arrow = text.indexOf("→")
  const ascii = text.indexOf("->")
  const cut = arrow >= 0 ? arrow : ascii
  if (cut < 0) return <p>{text}</p>
  const mark = arrow >= 0 ? 1 : 2
  return (
    <p>
      <span className="root-formula">{text.slice(0, cut).trim()}</span>
      <span>{" "}{text.slice(cut, cut + mark)} {text.slice(cut + mark).trim()}</span>
    </p>
  )
}

export function WordDetail({ word, note, dense, marks = [], onChangeMarks }: { word: Word; note?: HandbookNote; dense?: boolean; marks?: TextMark[]; onChangeMarks?: (next: TextMark[]) => void }) {
  const senses = word.trans || []
  const first = senses[0]
  const rest = senses.slice(1)
  const sense = dense ? "sense-main text-[17px] leading-7" : "sense-main text-[20px] leading-8"
  const other = dense ? "text-[15px] leading-6 text-[#3D474C]" : "text-[17px] leading-7 text-[#3D474C]"
  const root = dense ? "root-body text-[14px] leading-6" : "root-body text-[16px] leading-7"
  const anchor = dense ? "anchor-body text-[14px] leading-6" : "anchor-body text-[16px] leading-7"
  return (
    <div className={dense ? "space-y-4" : "space-y-5"}>
      {first ? (
        <Block label="常见义" body={sense}>
          {first.pos ? <span className="pos">{first.pos}</span> : null}
          <GlossMarks text={first.cn} sense={0} marks={marks} onChange={onChangeMarks} />
        </Block>
      ) : null}
      {rest.length > 0 ? (
        <Block label="其他义" body={other}>
          {rest.map((senseItem, i) => (
            <p key={i}>
              {senseItem.pos ? <span className="mr-2 text-mute">{senseItem.pos}</span> : null}
              <GlossMarks text={senseItem.cn} sense={i + 1} marks={marks} onChange={onChangeMarks} />
            </p>
          ))}
        </Block>
      ) : null}
      {note?.root ? (
        <Block label="词根" body={root}>
          <RootLine text={note.root} />
        </Block>
      ) : null}
      {note?.anchor ? (
        <Block label={note.anchorLabel || "锚点"} body={anchor}>
          <p>{note.anchor}</p>
        </Block>
      ) : null}
    </div>
  )
}

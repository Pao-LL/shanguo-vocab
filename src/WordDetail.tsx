import { useLayoutEffect, useRef, type ReactNode } from "react"
import type { Word } from "./types"
import type { HandbookNote } from "./handbook"
import { addMark, clearCovering, markFromSelection, segments, SENSE_ANCHOR, SENSE_ROOT, type TextMark } from "./marks"

export function GlossMarks({ text, sense, marks, onChange, emphasisEnd = -1 }: { text: string; sense: number; marks: TextMark[]; onChange?: (next: TextMark[]) => void; emphasisEnd?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const dragged = useRef(false)
  const mine = marks.filter((mark) => mark.sense === sense)
  const parts = splitAt(segments(text, mine), emphasisEnd)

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
    <span ref={ref} className="sense-text whitespace-pre-line" onMouseDown={() => { dragged.current = false }} onMouseMove={() => { dragged.current = true }} onMouseUp={(e) => { e.stopPropagation(); remember() }} onClick={(e) => e.stopPropagation()}>
      {parts.map((part) => {
        const formula = emphasisEnd > 0 && part.end <= emphasisEnd && !part.on
        const className = part.on ? "sense-mark" : formula ? "root-formula" : undefined
        return (
          <span
            key={part.start}
            className={className}
            onClick={part.on ? (e) => {
              e.stopPropagation()
              if (dragged.current) return
              onChange?.(clearCovering(marks, sense, part.start, part.end))
            } : undefined}
          >
            {part.text}
          </span>
        )
      })}
    </span>
  )
}

function splitAt(parts: { text: string; start: number; end: number; on: boolean }[], at: number) {
  if (at <= 0) return parts
  const out: { text: string; start: number; end: number; on: boolean }[] = []
  for (const part of parts) {
    if (at > part.start && at < part.end) {
      out.push({ ...part, text: part.text.slice(0, at - part.start), end: at })
      out.push({ ...part, text: part.text.slice(at - part.start), start: at })
    } else {
      out.push(part)
    }
  }
  return out
}

function Block({ label, body, children }: { label: string; body: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-[12px] leading-4 text-mute">{label}</div>
      <div className={`mt-0.5 ${body}`}>{children}</div>
    </div>
  )
}

function rootEmphasisEnd(text: string) {
  const arrow = text.indexOf("\u2192")
  if (arrow >= 0) return arrow
  return text.indexOf("->")
}

function RemarkField({ value, dense, onChange }: { value: string; dense?: boolean; onChange?: (text: string, flush?: boolean) => void }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || document.activeElement === el) return
    if ((el.textContent ?? "") !== value) el.textContent = value
  }, [value])

  function read() {
    return (ref.current?.textContent ?? "").replace(/\n/g, "")
  }

  return (
    <p
      className="remark-line"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        ref.current?.focus()
      }}
    >
      <span className="remark-label">备注</span>
      <span
        ref={ref}
        className="remark-text"
        contentEditable={!!onChange}
        suppressContentEditableWarning
        role="textbox"
        spellCheck={false}
        aria-label="备注"
        onInput={() => {
          const el = ref.current
          if (el && !el.textContent) el.replaceChildren()
          onChange?.(read())
        }}
        onBlur={() => onChange?.(read(), true)}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === "Enter") e.preventDefault()
        }}
        onPaste={(e) => {
          e.preventDefault()
          const pasted = e.clipboardData.getData("text/plain").replace(/\s*\n\s*/g, " ")
          document.execCommand("insertText", false, pasted)
        }}
      />
    </p>
  )
}

export function WordDetail({ word, note, dense, marks = [], onChangeMarks, remark = "", onChangeRemark }: { word: Word; note?: HandbookNote; dense?: boolean; marks?: TextMark[]; onChangeMarks?: (next: TextMark[]) => void; remark?: string; onChangeRemark?: (text: string, flush?: boolean) => void }) {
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
      <RemarkField value={remark} dense={dense} onChange={onChangeRemark} />
      {note?.root ? (
        <Block label="词根" body={root}>
          <p><GlossMarks text={note.root} sense={SENSE_ROOT} marks={marks} onChange={onChangeMarks} emphasisEnd={rootEmphasisEnd(note.root)} /></p>
        </Block>
      ) : null}
      {note?.anchor ? (
        <Block label={note.anchorLabel || "锚点"} body={anchor}>
          <p><GlossMarks text={note.anchor} sense={SENSE_ANCHOR} marks={marks} onChange={onChangeMarks} /></p>
        </Block>
      ) : null}
    </div>
  )
}

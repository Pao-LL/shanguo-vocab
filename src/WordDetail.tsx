import { type ReactNode } from "react"
import type { Word } from "./types"
import type { HandbookNote } from "./handbook"

function gloss(text: string) {
  return text
    .split(/[；;]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .join("，")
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

export function WordDetail({ word, note, dense }: { word: Word; note?: HandbookNote; dense?: boolean }) {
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
          <span>{gloss(first.cn)}</span>
        </Block>
      ) : null}
      {rest.length > 0 ? (
        <Block label="其他义" body={other}>
          {rest.map((senseItem, i) => (
            <p key={i}>
              {senseItem.pos ? <span className="mr-2 text-mute">{senseItem.pos}</span> : null}
              {gloss(senseItem.cn)}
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

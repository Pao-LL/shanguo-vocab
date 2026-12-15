import { addMark, clearCovering, markFromSelection, segments } from "./src/marks.ts"

const two = markFromSelection("爱慕，崇拜".slice(0, 0), "爱慕", 0)
const three = markFromSelection("", "爱慕，", 0)
if (!two || two.quote.length !== 2 || two.end - two.start !== 2) throw new Error("two-char mark failed")
if (!three || three.quote.length !== 3) throw new Error("three-char mark failed")

const text = "爱慕，崇拜"
let marks = addMark([], two)
marks = addMark(marks, markFromSelection("爱慕，", "崇拜", 0))
const drawn = segments(text, marks).filter((part) => part.on).map((part) => part.text)
if (drawn.join("|") !== "爱慕|崇拜") throw new Error("draw failed " + drawn.join("|"))
marks = addMark(marks, two)
if (marks.some((item) => item.quote === "爱慕")) throw new Error("toggle off failed")
marks = addMark([], three)
if (clearCovering(marks, 0, 0, 3).length !== 0) throw new Error("clear failed")
console.log("PASS")

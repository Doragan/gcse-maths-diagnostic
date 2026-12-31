/**
 * Tells a note written for us apart from a description of the question.
 *
 * The exam audit has one free-text field per question, `app_gap_note`, and it
 * was used for two things: describing the question ("median of a list of five
 * values") and recording what the app or its grader could not do ("fraction
 * answer needs equivalence checker"). The first is useful to a teacher. The
 * second means nothing to them, so it goes in `PaperQuestion.note`, which is
 * never shown.
 *
 * Used by scripts/generate-paper-from-audit.ts to sort new papers, and by
 * papers.test.ts to fail if a note ever ends up in `desc`.
 *
 * The rule was checked by eye against every distinct value in the 66 papers
 * (December 2026). It can only know wording it has seen, so add to it when a
 * new paper brings a new kind of note.
 */
const NOTE_PATTERNS: RegExp[] = [
  // What the app would have to be able to do.
  /\bneeds?\b/i,
  /\b(un)?supported\b/i,
  /\b\w*(markable|matchable|checkable|serveable|capturable)\b/i,
  /\bcheck(er|ing)\b/i,
  /exact-match|equivalent[- ]forms?\b|set-equality|order-insensitive|notation-sensitive/i,
  /\bapp\b|\bnode\b|image_url|\bstatic\b|on-screen|physical ruler|diagram image|\bimage\)|is an image|as image\b/i,
  /\b(plotting|drawing|matching|box) inputs?\b|\bentry\b|\banswer type\b/i,

  // What shape the answer takes.
  /^(genuine|clean|answer|open[- ](answer|ended|worded))\b/i,
  /^single[- ](numeric|clean|fraction|word)\b/i,
  /^two[- ](numeric|solution|value|root|letter answer|consecutive integers|blanks|separate box)\b/i,
  /^(two|three|four|twelve)-(blank|cell)\b(?! error interval for)/i,
  /\bmulti-(blank|cell)\b|\brow selections\b|\bchained values\b|\bclean\b/i,
  /\bMC\b|word-from-list|select from a displayed|range-toleran/i,
  /\bfree[- ](text|recall)\b|\bworded\b|\bprose\b/i,
  /\banswer combines\b|\bpart of the answer\b|\(answer given\)/i,
  /^tick\b|\btick-|\btick (is|decision)\b/i,
  /^(show|spot|explain|identify|describe|disprove|circle|choose)-\w/i,
  /\bshow-that\b|^(algebraic|geometric|vector) proof[;:]/i,

  // How the marks are given.
  /\bcredit(ed)?\b|\bgraded\b|\bbanded marks\b|\b[BM]\d\b/i,
  /\brequires? marking\b|\b(must|to) be evidenced\b/i,
  /^(?!.*\bthe answer is accepted\b).*\baccepted\b/i,
  /\b(choice|value|answer) alone\b|\bwhole answer\b|\bdeliverable\b|\bassessable\b|\bincidental\b/i,
  /\bDISCOUNTED\b/,
]

export function isInternalNote(text: string): boolean {
  return NOTE_PATTERNS.some(p => p.test(text))
}

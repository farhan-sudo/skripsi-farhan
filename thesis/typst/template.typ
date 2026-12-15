// UNJ FMIPA thesis layout. Rule sources: thesis/guidelines/THESIS_FORMAT_SPEC.json
// and FORMAT_RESOLUTION_POLICY.md (FC03–FC08 working decisions).

#let body-font = ("Times New Roman", "Liberation Serif", "TeX Gyre Termes")

// Word "1.5 lines" (20.7 pt pitch at 12 pt) and "single" (13.8 pt), measured against the M01 render.
// Times New Roman and Liberation Serif both span 0.905 em between ascender and descender edges.
#let leading-onehalf = 0.82em
#let leading-single = 0.245em

#let heading-numbering(..nums) = {
  let n = nums.pos()
  let last = n.last()
  if n.len() == 1 { "BAB " + numbering("I", last) }
  else if n.len() == 2 { numbering("A.", last) }
  else if n.len() == 3 { numbering("1.", last) }
  else if n.len() == 4 { numbering("a)", last) }
  else { numbering("(1)", last) }
}

#let chapter-scoped(n) = numbering("1.1", counter(heading).get().first(), n)

#let on-page-with(target) = {
  let page = here().page()
  query(target).any(e => e.location().page() == page)
}

#let thesis(body) = {
  set document(title: "Skripsi Farhan")
  set page(
    paper: "a4",
    margin: (left: 4cm, top: 3cm, right: 3cm, bottom: 3cm),
    numbering: none,
  )
  set text(font: body-font, size: 12pt, lang: "id", region: "ID", hyphenate: false,
    top-edge: "ascender", bottom-edge: "descender")
  set par(justify: true, leading: leading-onehalf, spacing: leading-onehalf,
    first-line-indent: (amount: 1.27cm, all: true))

  set heading(numbering: none, supplement: none)
  show heading: set text(size: 12pt, weight: "bold")
  show heading: set block(above: 1.5em, below: 1em)
  show heading.where(level: 1): it => {
    pagebreak(weak: true)
    if it.numbering != none {
      counter(figure.where(kind: table)).update(0)
      counter(figure.where(kind: image)).update(0)
      counter(math.equation).update(0)
    }
    set align(center)
    block(below: 2em, {
      if it.numbering != none { counter(heading).display(it.numbering); linebreak() }
      upper(it.body)
    })
  }

  set figure(numbering: chapter-scoped)
  show figure.where(kind: table): set figure.caption(position: top)
  show figure.where(kind: table): set block(breakable: true)
  // A table caption never stays alone at the foot of a page: it sticks to the table below it.
  show figure.caption.where(kind: table): it => block(sticky: true, it)
  set figure.caption(separator: [ ])
  show figure.caption: set par(leading: leading-single, first-line-indent: 0cm)
  set table(stroke: (x, y) => (top: 0.5pt, bottom: 0.5pt))
  show table: set par(leading: leading-single, justify: false, first-line-indent: 0cm)
  // G01 p.59 IV.F: integer values in tables are right aligned (checked by scripts/checks, rule group "tables").
  show table.cell: it => {
    let b = it.body
    if b.func() == text and b.text.match(regex("^\d+$")) != none { align(right, it) } else { it }
  }

  set outline(indent: auto)
  show outline: set par(leading: leading-single, first-line-indent: 0cm)

  // M01's Mendeley APA output is English ("et al.", "&"); keep that in citations and entries.
  show cite: set text(lang: "en")
  show bibliography: set text(lang: "en")
  show bibliography: set par(leading: leading-single, spacing: leading-onehalf)
  // A long direct quotation (40+ words) is an indented block, single spaced, without quotation
  // marks (G01 example p. 29; APA 7 8.27; U46). Short ones stay in the sentence in "...".
  show quote.where(block: true): it => pad(left: 1.27cm, {
    set par(leading: leading-single, first-line-indent: 0cm)
    it.body
  })

  body
}

// Unnumbered cover, title and approval pages, left out of DAFTAR ISI (FC05).
#let unnumbered(body) = {
  set page(numbering: none, header: none, footer: none)
  set heading(outlined: false)
  body
}

// Lower-Roman from the Keaslian page onward, centered in the footer (FC05).
#let front-matter(body) = {
  set page(numbering: "i", footer: context align(center, counter(page).display("i")))
  counter(page).update(1)
  body
}

// Equations are unnumbered unless the text refers to them (FC06):
// #numbered-equation[$ E = m c^2 $ <eq:energi>]
#let numbered-equation(body) = {
  set math.equation(numbering: n => "(" + chapter-scoped(n) + ")")
  body
}

// Continuous Arabic numbering from BAB I through the back matter: centered footer on
// chapter-opening pages, right header elsewhere, nothing on the LAMPIRAN divider (FC05, G01 p.56).
#let arabic-pages(body) = {
  set page(
    numbering: "1",
    header: context if not on-page-with(heading.where(level: 1)) {
      align(right, counter(page).display("1"))
    },
    footer: context if on-page-with(heading.where(level: 1)) and not on-page-with(<lampiran>) {
      align(center, counter(page).display("1"))
    },
  )
  counter(page).update(1)
  body
}

#let main-matter(body) = {
  set heading(numbering: heading-numbering)
  body
}

#let back-matter(body) = {
  set heading(numbering: none)
  body
}

// A Word list item with its literal label (computed from M01 numbering) and nesting level.
#let numbered(label, level, body) = pad(left: level * 0.75cm, grid(
  columns: (0.75cm, 1fr),
  label,
  { set par(first-line-indent: 0cm); body },
))

// Marks a section that has a heading but no text yet, so reviewers can see it in the PDF.
#let placeholder() = par(first-line-indent: 0cm, highlight(fill: rgb("#fff3b0"))[_\[Bagian ini belum ditulis.\]_])

// Source line under a figure, centered (supervisor revision, 2026-12-13): #sumber[Dokumentasi peneliti.]
#let sumber(body) = align(center, par(first-line-indent: 0cm, justify: false, leading: leading-single)[Sumber: #body])
// A figure whose source the researcher still has to supply: shown in yellow so it is not missed.
#let sumber-perlu(note) = align(center, par(first-line-indent: 0cm, justify: false, leading: leading-single,
  highlight(fill: rgb("#fff3b0"))[Sumber: _\[perlu dilengkapi peneliti: #note\]_]))

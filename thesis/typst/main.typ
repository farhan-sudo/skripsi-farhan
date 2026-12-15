#import "template.typ": *

#let lock = json("structure.lock.json")

#let render(entry) = {
  if "file" in entry { include entry.file }
  else if entry.generated == "contents" { outline(title: [DAFTAR ISI]) }
  else if entry.generated == "tables" { outline(title: [DAFTAR TABEL], target: figure.where(kind: table)) }
  else if entry.generated == "figures" { outline(title: [DAFTAR GAMBAR], target: figure.where(kind: image)) }
  else if entry.generated == "appendices" {
    outline(title: [DAFTAR LAMPIRAN], target: selector(heading.where(level: 2)).after(<lampiran>))
  }
  else if entry.generated == "bibliography" {
    for id in lock.uncited_bibliography.ids { cite(label(id), form: none) }
    bibliography(lock.bibliography, title: [DAFTAR PUSTAKA], style: "apa")
  }
}

#show: thesis

#unnumbered(for entry in lock.unnumbered { pagebreak(weak: true); render(entry) })
#front-matter(for entry in lock.front_matter { render(entry) })
#arabic-pages[
  #main-matter(for entry in lock.chapters { render(entry) })
  #back-matter(for entry in lock.back_matter { render(entry) })
]

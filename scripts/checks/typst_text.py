"""Read the thesis Typst sources as prose blocks and table figures, with source line numbers.

This is a reader for the subset of Typst that convert_m01.py writes and the chapters use:
headings, paragraphs, #emph/#strong, #cite, #figure(table(...)) and #figure(image(...)).
It is not a full Typst parser; the compiled PDF from `make verify` stays the reference.
"""
import re
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TYPST = ROOT / "thesis" / "typst"

CITE = re.compile(r"#cite\(\s*<([^>\s]+)>\s*(?:,\s*supplement:\s*\[([^\]]*)\])?[^)]*\)")
CITE_MARK = "⟦cite:{}⟧"  # ⟦cite:key⟧ stands in for a citation in plain text
CITE_MARK_RE = re.compile(r"⟦cite:([^⟧]+)⟧")


@dataclass
class Block:
    """One paragraph of body text."""
    file: str          # repo-relative path
    chapter: str       # bab-1 … bab-5, front-matter, back-matter
    start: int         # 1-based first line
    end: int           # 1-based last line
    source: str        # raw Typst
    section: str       # "BAB I › A. Latar Belakang" style breadcrumb (headings only, unnumbered)

    @property
    def text(self):
        return plain(self.source)

    @property
    def emph_spans(self):
        return [plain(m) for m in bracket_args(self.source, "#emph")]


@dataclass
class Figure:
    file: str
    chapter: str
    start: int
    end: int
    source: str              # the whole #figure(...) call
    kind: str                # "table" or "image"
    caption: str             # plain text
    caption_source: str
    label: str | None        # e.g. tbl-teknik-pengumpulan-data
    section: str
    next_block: Block | None = None
    extra: dict = field(default_factory=dict)


def chapter_of(rel):
    m = re.search(r"chapters/(bab-\d+)\.typ$", rel)
    if m:
        return m.group(1)
    if "/front/" in rel:
        return "front-matter"
    if "/back/" in rel:
        return "back-matter"
    return "other"


def match_close(text, i, open_ch, close_ch):
    """Index just past the bracket that closes text[i] (an open_ch). Skips strings and escapes."""
    depth, j, n = 0, i, len(text)
    in_str = False
    while j < n:
        c = text[j]
        if c == "\\":
            j += 2
            continue
        if in_str:
            if c == '"':
                in_str = False
        elif c == '"' and open_ch == "(":
            in_str = True
        elif c == open_ch:
            depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0:
                return j + 1
        j += 1
    return n


def bracket_args(src, func):
    """Contents of every func[...] call, e.g. #emph[...]."""
    out, i = [], 0
    while True:
        i = src.find(func + "[", i)
        if i < 0:
            return out
        k = i + len(func)
        end = match_close(src, k, "[", "]")
        out.append(src[k + 1:end - 1])
        i = end


def plain(src):
    """Typst markup → the text a reader sees. Citations become ⟦cite:key⟧ markers."""
    s = CITE.sub(lambda m: CITE_MARK.format(m.group(1)), src)
    for m in reversed(list(re.finditer(r"#[a-z][\w.]*\(", s))):  # #numbered("(1)", 0)[…] and the like: keep the content
        close = match_close(s, m.end() - 1, "(", ")")
        if s[close:close + 1] == "[":
            s = s[:m.start()] + "#text[" + s[close + 1:]
    for func in ("#sumber-perlu", "#sumber", "#emph", "#strong", "#underline", "#smallcaps", "#text", "#sub", "#super", "#need"):
        while func + "[" in s:
            i = s.find(func + "[")
            k = i + len(func)
            end = match_close(s, k, "[", "]")
            s = s[:i] + s[k + 1:end - 1] + s[end:]
    s = re.sub(r"\\(.)", r"\1", s)
    s = re.sub(r"#[a-z][\w.]*\([^)]*\)", "", s)
    return re.sub(r"[ \t]+", " ", s).strip()


def strip_cites(text):
    return re.sub(r"\s*" + CITE_MARK_RE.pattern, "", text)


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def _heading_trail(trail, level, title):
    trail = trail[: level - 1]
    trail += [""] * (level - 1 - len(trail))
    trail.append(title)
    return trail


def parse(rel):
    """Return (blocks, figures) for one .typ file."""
    text = read(rel)
    lines = text.split("\n")
    chapter = chapter_of(rel)
    blocks, figures, trail = [], [], []
    starts = [0]
    for ln in lines:
        starts.append(starts[-1] + len(ln) + 1)
    line_of = lambda pos: next(i for i in range(len(starts)) if starts[i + 1] > pos) + 1  # noqa: E731

    i, n = 0, len(lines)
    while i < n:
        raw = lines[i]
        line = raw.strip()
        if not line or line.startswith("//") or line.startswith("#import") or line.startswith("#set") \
                or line.startswith("#show") or line.startswith("#placeholder") or line.startswith("#pagebreak"):
            i += 1
            continue
        h = re.match(r"^(=+)\s+(.*)$", line)
        if h:
            trail = _heading_trail(trail, len(h.group(1)), plain(h.group(2)))
            i += 1
            continue
        if line.startswith("#figure("):
            pos = starts[i] + raw.index("#figure(")
            end = match_close(text, pos + len("#figure"), "(", ")")
            rest = text[end:].split("\n", 1)[0]
            lab = re.match(r"\s*<([\w\-:.]+)>", rest)
            src = text[pos:end]
            cap_i = src.find("caption:")
            cap_src = ""
            if cap_i >= 0:
                b = src.find("[", cap_i)
                cap_src = src[b + 1: match_close(src, b, "[", "]") - 1]
            first, last = i + 1, line_of(end - 1)
            figures.append(Figure(
                file=rel, chapter=chapter, start=first, end=last, source=src,
                kind="table" if re.search(r"(^|[^\w.])table\(", src) else "image",
                caption=plain(cap_src), caption_source=cap_src,
                label=lab.group(1) if lab else None, section=" › ".join(t for t in trail if t),
            ))
            i = last
            continue
        if line.startswith("$"):
            i += 1
            while i < n and lines[i].strip() and not lines[i - 1].rstrip().endswith("$"):
                i += 1
            continue
        start = i
        while i < n and lines[i].strip() and not re.match(r"^(=+\s|#figure\(|\$)", lines[i].strip()):
            i += 1
        src = "\n".join(lines[start:i])
        blk = Block(rel, chapter, start + 1, i, src, " › ".join(t for t in trail if t))
        blocks.append(blk)
        for f in figures:
            if f.next_block is None and f.end < blk.start:
                f.next_block = blk
    return blocks, figures


def thesis_files(lock, include_disabled=False):
    """Chapter files from the lock, in order. BAB V stays out while its drafting is disabled."""
    files = []
    for ch in lock["chapters"]:
        if ch["number"] == "V" and not include_disabled:
            continue
        files.append("thesis/typst/" + ch["file"])
    return files

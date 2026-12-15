// Review marks are GitHub issues. The issue body is readable by people and ends with a
// hidden JSON block that agents parse to find the exact file, lines and quoted text.

export const MARK_KINDS = [
  { id: "typo", label: "Typo / spelling", color: "d73a4a" },
  { id: "punctuation", label: "Punctuation / numbering", color: "e99695" },
  { id: "guideline", label: "Format guideline", color: "fbca04" },
  { id: "unclear", label: "Unclear / ambiguous", color: "f9d0c4" },
  { id: "rewrite", label: "Needs rewriting", color: "b60205" },
  { id: "citation", label: "Citation / source", color: "5319e7" },
  { id: "question", label: "Question for Farhan", color: "0052cc" },
  { id: "note", label: "Note / question", color: "c5def5" },
];

export const LABELS = {
  mark: { name: "review-mark", color: "0e8a16", description: "Created in the Review Desk" },
  agent: { name: "agent-ready", color: "1d76db", description: "A cloud agent may pick this up and propose a fix as a PR" },
  applied: { name: "claude-applied", color: "0e8a16", description: "Agent applied this accepted mark and the pull request is merged; Farhan can mark it resolved" },
  wontFix: { name: "wont-fix", color: "cfd3d7", description: "Dismissed in the Review Desk; the thesis checks will not raise it again" },
  check: { name: "source:check", color: "bfdadc", description: "Raised by the thesis checks (scripts/checks)" },
};

export const kindLabel = (kind) => `mark:${kind}`;

export function partLabel(file) {
  const m = /chapters\/bab-(\d+)\.typ$/.exec(file || "");
  if (m) return `bab-${m[1]}`;
  if (/\/front\//.test(file || "")) return "front-matter";
  if (/\/back\//.test(file || "")) return "back-matter";
  return null;
}

const MARKER = "review-mark";
const truncate = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export function buildIssue(mark) {
  const kind = MARK_KINDS.find((k) => k.id === mark.kind) || MARK_KINDS[MARK_KINDS.length - 1];
  const lines = mark.startLine === mark.endLine ? `line ${mark.startLine}` : `lines ${mark.startLine}–${mark.endLine}`;
  const quote = (mark.quote || "").replace(/\s+/g, " ").trim();
  const comment = (mark.comment || "").trim();
  const where = mark.section ? `${mark.section}: ` : "";
  const title = `[${kind.id}] ${truncate(where + (comment || `"${quote}"`), 110)}`;
  const data = {
    v: 1,
    file: mark.file,
    startLine: mark.startLine,
    endLine: mark.endLine,
    kind: kind.id,
    quote,
    section: mark.section || null,
    ref: mark.ref || null,
    commit: mark.commit || null,
  };
  const json = JSON.stringify(data).replace(/-->/g, "--\\u003e");
  const body = [
    `**Kind:** ${kind.label}`,
    `**Where:** \`${mark.file}\` ${lines}${mark.section ? ` (${mark.section})` : ""}${mark.commit ? ` at ${mark.commit.slice(0, 7)}` : ""}`,
    "",
    "**Selected text**",
    "",
    quote ? quote.split("\n").map((l) => `> ${l}`).join("\n") : "> (no text selected)",
    "",
    "**Comment**",
    "",
    comment || "(none)",
    "",
    mark.agentReady
      ? "_Agent-ready: an agent may propose a fix as a pull request; frozen chapters need Farhan to lift the freeze first._"
      : "_Note for Farhan only: agents should not act on this mark until it is labelled `agent-ready`._",
    "",
    `<!-- ${MARKER} ${json} -->`,
  ].join("\n");
  const labels = [LABELS.mark.name, kindLabel(kind.id)];
  const part = partLabel(mark.file);
  if (part) labels.push(part);
  if (mark.agentReady) labels.push(LABELS.agent.name);
  return { title, body, labels };
}

export function parseIssue(issue) {
  const m = new RegExp(`<!-- ${MARKER} (\\{[\\s\\S]*?\\}) -->`).exec(issue.body || "");
  if (!m) return null;
  try {
    const data = JSON.parse(m[1]);
    const comment = /\*\*Comment\*\*\n\n([\s\S]*?)\n\n_/.exec(issue.body);
    return {
      ...data,
      number: issue.number,
      url: issue.html_url,
      title: issue.title,
      state: issue.state,
      updated: issue.updated_at || "",
      comment: comment ? comment[1].trim() : "",
      agentReady: (issue.labels || []).some((l) => (l.name || l) === LABELS.agent.name),
      applied: (issue.labels || []).some((l) => (l.name || l) === LABELS.applied.name),
      dismissed: issue.state_reason === "not_planned" || (issue.labels || []).some((l) => (l.name || l) === LABELS.wontFix.name),
    };
  } catch {
    return null;
  }
}

// Which rendered block a mark belongs to: same file and overlapping lines, else the
// block whose text still contains the quote (lines shift after edits).
export function locateMark(mark, blocks) {
  const inFile = blocks.filter((b) => b.file === mark.file);
  const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const q = norm(mark.quote || "").slice(0, 80);
  if (q) {
    const exact = inFile.find((b) => b.startLine <= mark.endLine && b.endLine >= mark.startLine && norm(b.text).includes(q));
    if (exact) return exact;
    const moved = inFile.find((b) => norm(b.text).includes(q));
    if (moved) return moved;
  }
  return inFile.find((b) => b.startLine <= mark.endLine && b.endLine >= mark.startLine) || null;
}

// The marks list reads like the thesis: ordered by position in the document (files in the
// order the lock gives them, then paragraph, then place inside the paragraph), never by mark
// number. A mark whose text has moved is placed by its quote; one that cannot be found is
// placed by its recorded line. `blocks` are the rendered blocks in document order.
export function sortMarks(marks, blocks) {
  const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const firstOfFile = new Map();
  blocks.forEach((b, i) => { if (!firstOfFile.has(b.file)) firstOfFile.set(b.file, i); });
  const position = (m) => {
    const b = (m.blockId && blocks.find((x) => x.id === m.blockId)) || locateMark(m, blocks);
    if (b) {
      const text = norm(b.text);
      const at = m.quote ? text.indexOf(norm(m.quote).slice(0, 80)) : -1;
      return blocks.indexOf(b) + (at > 0 ? at / (text.length + 1) : 0);
    }
    if (!firstOfFile.has(m.file)) return Infinity;
    let last = firstOfFile.get(m.file) - 0.5;
    blocks.forEach((x, i) => { if (x.file === m.file && x.startLine <= m.startLine) last = i + 0.5; });
    return last;
  };
  return marks
    .map((m) => ({ m, pos: position(m) }))
    .sort((a, b) => a.pos - b.pos || (a.m.file || "").localeCompare(b.m.file || "") || a.m.startLine - b.m.startLine || a.m.number - b.m.number)
    .map((x) => x.m);
}

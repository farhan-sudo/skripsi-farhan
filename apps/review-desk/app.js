import { GitHub, encodePath } from "./lib/github.js";
import { LocalClient } from "./lib/local.js";
import { renderThesis, renderFile, renderInline, citeLabel, resolveRefs, escapeHtml } from "./lib/typst-html.js";
import { MARK_KINDS, LABELS, kindLabel, buildIssue, parseIssue, locateMark, partLabel, sortMarks } from "./lib/marks.js";
import { refUrl, findQuote, hasText } from "./lib/pdfquote.js";
import { storageKey, signIn, freshSession, signedUrl } from "./lib/supabase.js";
import { BANK_PATH, MENDELEY_PATH, UNREVIEWED, REVIEWED_LABEL, insertSnippet, citedKeys, parseMendeleyBib, libraryRows, bankPassages, matches, approvePassage, addPassage, savePdfPassage, splitSentences, usedIn, verifiedKeys } from "./lib/citations.js";
import { t, kindText } from "./lib/i18n.js";
import { wrapSelection, prefixLines, insertAtCursor, buildTableTypst, buildFigureTypst, buildEquationTypst, MATH_SYMBOLS, MATH_TEMPLATES } from "./lib/editor-tools.js";
import { sliceLines, spliceFileLines, insertAfterLine, classifyBlock, extractHeadingParts, typstInlineToVisualHtml, visualNodesToTypst } from "./lib/visual-editor.js";
import { highlightTypst } from "./lib/typst-highlight.js";

const LOCK_PATH = "thesis/typst/structure.lock.json";
const CSL_PATH = "thesis/references/REFERENCES_REVIEWED.csl.json";
const BUILD_BRANCH = "review-build";
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
const PDFJS_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
const CFG_KEY = "reviewDesk.cfg";
const LANG_KEY = "reviewDesk.lang";
const DEFAULTS = { mode: "local", token: "", repo: "farhan-sudo/skripsi-farhan", base: "main" };
// Supabase (U44): project URL, anon/publishable key, bucket, e-mail and the session. Never the password.
const SB_KEY = "reviewDesk.supabase";
const LANG_NAMES = { ru: "Rusia", de: "Jerman", fr: "Prancis", ar: "Arab", zh: "Mandarin", ja: "Jepang" };
const SB_DEFAULTS = { url: "", anon: "", bucket: "thesis-references", email: "", session: null };

const $ = (id) => document.getElementById(id);
const S = {
  cfg: { ...DEFAULTS, ...JSON.parse(localStorage.getItem(CFG_KEY) || "{}") },
  sb: { ...SB_DEFAULTS, ...JSON.parse(localStorage.getItem(SB_KEY) || "{}") },
  lang: localStorage.getItem(LANG_KEY) || "id",
  gh: null, ref: null, commit: null, lock: null, csl: null, files: new Map(), result: null,
  marks: [], markState: "open", markKind: "", markPart: "", markBlock: null,
  labelsReady: false, images: new Map(), sel: null, view: "read", editor: null, pdfLoadedFor: null, pdfBlobUrl: null,
  writeMode: false, inline: null, insertTarget: { mode: "editor" }, journalPdfs: {},
  cites: { loadedFor: null, query: "", filter: "all" }, activeMark: null, restore: null, bank: null,
};

const tr = (key) => t(S.lang, key);

function applyLang() {
  document.documentElement.lang = S.lang;
  $("brandSub").textContent = tr("brandSub");
  $("tabRead").textContent = tr("tabRead");
  $("tabPages").textContent = tr("tabPages");
  $("tabCites").textContent = tr("tabCites");
  $("refreshBtn").textContent = tr("refresh");
  $("marksBtnLabel").textContent = tr("marksBtn");
  $("langBtn").textContent = S.lang.toUpperCase();
  $("selMark").textContent = tr("markBtn");
  $("selEdit").textContent = tr("editBtn");
  $("edClose").textContent = tr("backBtn");
  $("edSave").textContent = S.gh?.isLocal ? tr("saveLocal") : S.ref?.startsWith("review/") ? tr("saveBranch") : tr("proposeChange");
  // Toolbar labels
  $("tbH2").textContent = tr("tbH2");
  $("tbH3").textContent = tr("tbH3");
  $("tbList").textContent = `• ${tr("tbList")}`;
  $("tbNumList").textContent = `1. ${tr("tbNumList")}`;
  $("tbImage").textContent = `🖼 ${tr("tbImage")}`;
  $("tbTable").textContent = `▦ ${tr("tbTable")}`;
  $("tbMath").textContent = `∑ ${tr("tbMath")}`;
  $("tbCite").textContent = `❝ ${tr("tbCite")}`;
  // Settings dialog
  $("settingsTitle").textContent = tr("settingsTitle");
  $("setLangLabel").textContent = tr("uiLang");
  $("setModeLabel").textContent = tr("storageMode");
  $("optModeLocal").textContent = tr("modeLocal");
  $("optModeGithub").textContent = tr("modeGithub");
  $("localHint").textContent = tr("localHint");
  $("setSave").textContent = tr("saveConnect");
  $("setForget").textContent = tr("forgetToken");
  $("setCancel").textContent = tr("cancelBtn");
  // Visual insert dialogs
  $("imgDlgTitle").textContent = tr("imgTitle");
  $("imgFileLabel").textContent = tr("imgFile");
  $("imgCaptionLabel").textContent = tr("imgCaption");
  $("imgCaption").placeholder = tr("imgCaptionPh");
  $("imgSourceLabel").textContent = tr("imgSource");
  $("imgSource").placeholder = tr("imgSourcePh");
  $("imgWidthLabel").textContent = tr("imgWidth");
  $("imgCancel").textContent = tr("cancelBtn");
  $("imgInsert").textContent = tr("insertBtn");
  $("tableDlgTitle").textContent = tr("tabTitle");
  $("tabCaptionLabel").textContent = tr("tabCaption");
  $("tabCaption").placeholder = tr("tabCaptionPh");
  $("tabAddRow").textContent = tr("tabAddRow");
  $("tabDelRow").textContent = tr("tabDelRow");
  $("tabAddCol").textContent = tr("tabAddCol");
  $("tabDelCol").textContent = tr("tabDelCol");
  $("tabHeaderLabel").textContent = tr("tabHeaderOpt");
  $("tabCancel").textContent = tr("cancelBtn");
  $("tabInsert").textContent = tr("insertBtn");
  $("mathDlgTitle").textContent = tr("mathTitle");
  $("mathModeLabel").textContent = tr("mathMode");
  $("mathOptDisplay").textContent = tr("mathDisplay");
  $("mathOptInline").textContent = tr("mathInline");
  $("mathTemplatesLabel").textContent = tr("mathTemplates");
  $("mathSymbolsLabel").textContent = tr("mathSymbols");
  $("mathInputLabel").textContent = tr("mathInput");
  $("mathPreviewLabel").textContent = tr("mathPreview");
  $("mathCancel").textContent = tr("cancelBtn");
  $("mathInsert").textContent = tr("insertBtn");
  $("citeDlgTitle").textContent = tr("citeTitle");
  $("citeSearch").placeholder = tr("citeSearchPh");
  $("citeCancel").textContent = tr("closeBtn");
  // Write Mode & Block Menu
  $("writeModeBtn").textContent = S.writeMode ? tr("writeModeOn") : tr("writeModeBtn");
  $("writeBanner").textContent = tr("writeBanner");
  $("bmPara").textContent = tr("bmPara");
  $("bmH2").textContent = tr("bmH2");
  $("bmH3").textContent = tr("bmH3");
  $("bmImage").textContent = tr("bmImage");
  $("bmTable").textContent = tr("bmTable");
  $("bmMath").textContent = tr("bmMath");
  $("bmCode").textContent = tr("bmCode");
  $("bmDelete").textContent = tr("bmDelete");
  // Priority 2: Project menu & dialogs
  $("projBtn").textContent = tr("projBtn");
  $("pmIdentity").textContent = tr("pmIdentity");
  $("pmDocx").textContent = tr("pmDocx");
  $("pmJournal").textContent = tr("pmJournal");
  $("pmAutoMatch").textContent = tr("pmAutoMatch");
  $("pdfSaveNewQuote").textContent = tr("pdfSaveNew");
  $("pdfReplaceQuote").textContent = tr("pdfReplaceCur");
  $("jDlgTitle").textContent = tr("jDlgTitle");
  $("jFileLbl").textContent = tr("jFileLbl");
  $("jTitleLbl").textContent = tr("jTitleLbl");
  $("jAuthorsLbl").textContent = tr("jAuthorsLbl");
  $("jYearLbl").textContent = tr("jYearLbl");
  $("jContainerLbl").textContent = tr("jContainerLbl");
  $("jDoiLbl").textContent = tr("jDoiLbl");
  $("jKeyLbl").textContent = tr("jKeyLbl");
  $("jCancel").textContent = tr("cancelBtn");
  $("jSave").textContent = tr("jSaveBtn");
  $("idDlgTitle").textContent = tr("idDlgTitle");
  $("idTitleLbl").textContent = tr("idTitleLbl");
  $("idAuthorLbl").textContent = tr("idAuthorLbl");
  $("idNimLbl").textContent = tr("idNimLbl");
  $("idDegreeLbl").textContent = tr("idDegreeLbl");
  $("idProgramLbl").textContent = tr("idProgramLbl");
  $("idFacultyLbl").textContent = tr("idFacultyLbl");
  $("idUnivLbl").textContent = tr("idUnivLbl");
  $("idYearLbl").textContent = tr("idYearLbl");
  $("idLogoLbl").textContent = tr("idLogoLbl");
  $("idCancel").textContent = tr("cancelBtn");
  $("idSave").textContent = tr("idSaveBtn");
  $("docxDlgTitle").textContent = tr("docxDlgTitle");
  $("docxWarn").textContent = tr("docxWarn");
  $("docxFileLbl").textContent = tr("docxFileLbl");
  $("docxChapLbl").textContent = tr("docxChapLbl");
  $("docxCancel").textContent = tr("cancelBtn");
  $("docxImport").textContent = tr("docxImportBtn");
  // Update gutter buttons already rendered
  document.querySelectorAll('.gutter button[data-act="add"]').forEach((b) => { b.title = tr("addBlockTitle"); });
  document.querySelectorAll('.gutter button[data-act="mark"]').forEach((b) => { b.textContent = tr("markBtn"); });
  document.querySelectorAll('.gutter button[data-act="edit"]').forEach((b) => { b.textContent = tr("editBtn"); });
  if (!$("side").classList.contains("hidden") && $("side").dataset.mode === "marks") showMarks();
  if (S.view === "pages") { S.pdfLoadedFor = null; loadPages(); }
}

$("langBtn").onclick = () => {
  S.lang = S.lang === "id" ? "en" : "id";
  localStorage.setItem(LANG_KEY, S.lang);
  applyLang();
};

// ---------- small UI helpers ----------

let toastTimer;
function toast(html, ms = 5000) {
  const t = $("toast");
  t.innerHTML = html;
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), ms);
}
const status = (text) => { $("status").textContent = text; };
const short = (sha) => (sha || "").slice(0, 7);

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) { const k = next++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

function decodeBase64Utf8(b64) {
  const bin = atob(b64.replace(/\n/g, ""));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

// ---------- settings / connection ----------

function syncModeUi(mode) {
  const isGh = mode === "github";
  $("ghFields").classList.toggle("hidden", !isGh);
  $("localHint").classList.toggle("hidden", isGh);
  $("setForget").classList.toggle("hidden", !isGh);
}

function openSettings(message = "") {
  $("setLang").value = S.lang;
  $("setMode").value = S.cfg.mode || "local";
  syncModeUi($("setMode").value);
  $("setToken").value = S.cfg.token;
  $("setRepo").value = S.cfg.repo;
  $("setBase").value = S.cfg.base;
  $("setErr").textContent = message;
  $("sbUrl").value = S.sb.url;
  $("sbAnon").value = S.sb.anon;
  $("sbBucket").value = S.sb.bucket;
  $("sbEmail").value = S.sb.email;
  $("sbPass").value = "";
  sbStatus();
  $("settings").showModal();
}
$("setMode").onchange = () => syncModeUi($("setMode").value);

const saveSb = () => localStorage.setItem(SB_KEY, JSON.stringify(S.sb));
function sbStatus(text) {
  $("sbStatus").textContent = text || (S.sb.session ? `Signed in as ${S.sb.email}. Source PDFs load from the private bucket "${S.sb.bucket}".`
    : "Not signed in. Source PDFs load from the local folders (make review) only.");
}
$("sbSignIn").onclick = async () => {
  Object.assign(S.sb, { url: $("sbUrl").value.trim(), anon: $("sbAnon").value.trim(), bucket: $("sbBucket").value.trim() || SB_DEFAULTS.bucket, email: $("sbEmail").value.trim() });
  if (!S.sb.url || !S.sb.anon || !S.sb.email || !$("sbPass").value) return sbStatus("Fill in the project URL, anon key, e-mail and password.");
  sbStatus("Signing in…");
  try {
    S.sb.session = await signIn(S.sb, S.sb.email, $("sbPass").value);
    saveSb();
    SRC.docs.clear();
    sbStatus();
  } catch (e) { S.sb.session = null; saveSb(); sbStatus(`Sign-in failed: ${e.message}`); }
  $("sbPass").value = "";
};
$("sbSignOut").onclick = () => { S.sb.session = null; saveSb(); SRC.docs.clear(); sbStatus(); };

$("settingsBtn").onclick = () => openSettings();
$("setCancel").onclick = () => $("settings").close();
$("setForget").onclick = () => { S.cfg.token = ""; localStorage.setItem(CFG_KEY, JSON.stringify(S.cfg)); $("setToken").value = ""; toast("Token removed from this browser."); };
$("setSave").onclick = async () => {
  const newLang = $("setLang").value || "id";
  if (newLang !== S.lang) {
    S.lang = newLang;
    localStorage.setItem(LANG_KEY, S.lang);
    applyLang();
  }
  S.cfg = {
    mode: $("setMode").value || "local",
    token: $("setToken").value.trim(),
    repo: $("setRepo").value.trim() || DEFAULTS.repo,
    base: $("setBase").value.trim() || DEFAULTS.base,
  };
  localStorage.setItem(CFG_KEY, JSON.stringify(S.cfg));
  $("settings").close();
  await connect();
};

async function connect() {
  if ((S.cfg.mode || "local") === "local") {
    const local = new LocalClient();
    try {
      status("Memuat folder lokal…");
      await local.repoInfo();
      S.gh = local;
      $("refSelect").classList.add("hidden");
      $("projBtn").classList.remove("hidden");
      await loadBranches("local");
      await loadJournalPdfMap();
      restartPolling();
      await loadRef("local");
      return;
    } catch {
      // Not served by scripts/review_server.py (e.g. static host): fall back to GitHub mode.
      S.cfg.mode = "github";
    }
  }
  $("refSelect").classList.remove("hidden");
  $("projBtn").classList.add("hidden");
  if (!S.cfg.token) return openSettings();
  const [owner, repo] = S.cfg.repo.split("/");
  S.gh = new GitHub({ token: S.cfg.token, owner, repo });
  try {
    status("Connecting…");
    await S.gh.repoInfo();
  } catch (e) {
    status("");
    return openSettings(e.status === 401 ? "GitHub rejected this token." : e.status === 404 ? "The token cannot see that repository." : e.message);
  }
  await loadBranches();
  restartPolling();
  const wanted = new URLSearchParams(location.hash.slice(1)).get("ref") || S.cfg.base;
  await loadRef([...$("refSelect").options].some((o) => o.value === wanted) ? wanted : S.cfg.base);
}

async function loadBranches(select) {
  const branches = (await S.gh.listBranches()).map((b) => b.name).filter((n) => n !== BUILD_BRANCH);
  const order = (n) => (n === S.cfg.base ? 0 : n.startsWith("review/") ? 1 : 2);
  branches.sort((a, b) => order(a) - order(b) || a.localeCompare(b));
  $("refSelect").innerHTML = branches.map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b === S.cfg.base ? `${b} (main)` : b)}</option>`).join("");
  if (select) $("refSelect").value = select;
}

$("refSelect").onchange = () => loadRef($("refSelect").value);

// ---------- loading and rendering the thesis ----------

async function loadRef(ref) {
  S.ref = ref;
  $("refSelect").value = ref;
  history.replaceState(null, "", `#ref=${encodeURIComponent(ref)}`);
  status(`Loading ${ref}…`);
  try {
    S.commit = await S.gh.branchSha(ref);
    S.lock = JSON.parse(await S.gh.fileText(LOCK_PATH, S.commit));
    S.csl = JSON.parse(await S.gh.fileText(CSL_PATH, S.commit));
    const paths = [];
    for (const g of ["unnumbered", "front_matter", "chapters", "back_matter"]) for (const e of S.lock[g] || []) if (e.file) paths.push(`thesis/typst/${e.file}`);
    S.files = new Map();
    await pool(paths, 6, async (p) => { try { S.files.set(p, await S.gh.fileText(p, S.commit)); } catch { /* shown as missing */ } });
    S.bank = await loadBank(S.commit);
    renderAll();
    status(`${ref} @ ${short(S.commit)}`);
  } catch (e) {
    status("");
    $("doc").innerHTML = `<p class="err" style="text-align:center">Could not load ${escapeHtml(ref)}: ${escapeHtml(e.message)}</p>`;
    return;
  }
  const restore = S.restore && S.restore.ref === ref ? S.restore : null;
  S.restore = null;
  await loadMarks();
  S.pdfLoadedFor = null;
  S.cites.loadedFor = null;
  if (restore) restorePos(restore);
  if (S.view === "pages") loadPages();
  if (S.view === "cites") loadCites();
}

function renderAll() {
  S.result = renderThesis({ lock: S.lock, files: S.files, csl: S.csl });
  const doc = $("doc");
  doc.innerHTML = S.result.html;
  decorate(doc);
  markUnverified(doc);
  addPdfIcons(doc);
  buildOutline();
  observeImages(doc);
  applyMarks();
}

// null when the branch has no readable bank: then nothing is marked.
async function loadBank(sha) {
  try { return JSON.parse(await S.gh.fileText(BANK_PATH, sha)); } catch { return null; }
}

// A small ○ after a citation whose source has no reviewed quote yet (drawn by CSS, not part of the text).
function markUnverified(root) {
  if (!S.bank) return;
  const ok = verifiedKeys(S.bank);
  for (const el of root.querySelectorAll("[data-cite]")) {
    if (ok.has(el.dataset.cite)) continue;
    el.classList.add("unverified");
    el.title = `${el.title ? `${el.title}\n` : ""}○ Belum diverifikasi: belum ada kutipan dari sumber ini yang ditinjau`;
  }
}

// Passages of `key` that have a PDF locator, prioritising the passage matching the clicked
// paragraph's thesis_sentence, then those on the cited page(s).
function pdfPassages(key, supp = "", contextText = "") {
  const all = (S.bank?.sources?.[key]?.passages || []).filter((p) => p.pdf && p.quote);
  const ctxNorm = (contextText || "").toLowerCase().replace(/[^a-z0-9]+/g, " ");
  const want = (supp.match(/\d+/g) || []).map(Number);
  const score = (p) => {
    let s = 0;
    if (ctxNorm && p.thesis_sentence) {
      const words = p.thesis_sentence.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w.length > 4);
      if (words.length) {
        const hits = words.filter((w) => ctxNorm.includes(w)).length;
        if (hits / words.length >= 0.45) s += 100 + hits;
      }
    }
    if ((String(p.page).split("(")[0].match(/\d+/g) || []).map(Number).some((n) => want.includes(n))) s += 50;
    return s;
  };
  return [...all].sort((a, b) => score(b) - score(a));
}

// A small PDF button after each citation whose source has a stored quotation with a PDF page,
// and marks the citation text itself as directly clickable.
function addPdfIcons(root) {
  if (!S.bank) return;
  for (const el of root.querySelectorAll(".cite[data-cite]")) {
    const ctx = el.closest(".blk")?.textContent || "";
    const list = pdfPassages(el.dataset.cite, el.dataset.supp || "", ctx);
    if (!list.length) continue;
    el.classList.add("has-pdf");
    const hint = `Klik untuk buka PDF sumber di hlm. ${list[0].page}`;
    el.title = el.title ? `${el.title}\n${hint}` : hint;
    const b = document.createElement("button");
    b.className = "pdf-btn cite-pdf";
    b.dataset.key = el.dataset.cite;
    b.dataset.supp = el.dataset.supp || "";
    b.title = `Buka sumber (PDF) di halaman kutipan: ${list[0].page}`;
    b.setAttribute("aria-label", b.title);
    el.after(b);
  }
}

function decorate(root) {
  const byId = new Map((S.result?.blocks || []).map((b) => [b.id, b]));
  for (const el of root.querySelectorAll(".blk[data-file]")) {
    const block = byId.get(el.id);
    if (block) {
      const raw = sliceLines(S.files.get(block.file) || "", block.startLine, block.endLine);
      el.dataset.vkind = classifyBlock(block, raw);
    }
    const g = document.createElement("span");
    g.className = "gutter";
    g.innerHTML = `<button data-act="add" class="add-blk-btn" title="${escapeHtml(tr("addBlockTitle"))}">+</button><button data-act="mark" title="${escapeHtml(tr("markBtn"))}">${escapeHtml(tr("markBtn"))}</button><button data-act="edit" title="${escapeHtml(tr("editBtn"))}">${escapeHtml(tr("editBtn"))}</button>`;
    el.prepend(g);
  }
}

$("doc").addEventListener("click", async (ev) => {
  // Inside active inline editor
  if (S.inline && S.inline.el.contains(ev.target)) {
    const rmCite = ev.target.closest(".v-cite-x");
    if (rmCite) { rmCite.closest(".v-cite")?.remove(); return; }
    return;
  }
  const pdfBtn = ev.target.closest(".cite-pdf");
  if (pdfBtn) {
    const list = pdfPassages(pdfBtn.dataset.key, pdfBtn.dataset.supp, pdfBtn.closest(".blk")?.textContent || "");
    if (list.length) openSource(pdfBtn.dataset.key, list, 0);
    return;
  }
  const citeEl = ev.target.closest(".cite[data-cite]");
  if (citeEl && !S.writeMode && !window.getSelection()?.toString()) {
    const list = pdfPassages(citeEl.dataset.cite, citeEl.dataset.supp || "", citeEl.closest(".blk")?.textContent || "");
    if (list.length) { openSource(citeEl.dataset.cite, list, 0); return; }
    const rec = (S.csl || []).find((r) => r.id === citeEl.dataset.cite);
    toast(rec ? `<b>${escapeHtml(rec.title || citeEl.dataset.cite)}</b> — PDF sumber belum tersedia di folder jurnal/.` : `Sumber <code>${escapeHtml(citeEl.dataset.cite)}</code> belum memiliki PDF.`, 5000);
    return;
  }
  const hl = ev.target.closest("mark.q-hl");
  if (hl && !S.writeMode && !window.getSelection()?.toString()) { S.sideRequested = true; S.markBlock = hl.closest(".blk").id; S.markState = "open"; showMarks(); return; }
  const btn = ev.target.closest(".gutter button, .badge");
  if (btn) {
    const blk = btn.closest(".blk");
    const block = S.result.blocks.find((b) => b.id === blk.id);
    if (btn.classList.contains("badge")) { S.sideRequested = true; S.markBlock = block.id; S.markState = "open"; showMarks(); return; }
    if (btn.dataset.act === "add") { openBlockMenu(btn, block); return; }
    const sel = { file: block.file, startLine: block.startLine, endLine: block.endLine, quote: block.text.slice(0, 600), section: block.section };
    if (btn.dataset.act === "mark") showMarkForm(sel);
    else openEditor(block.file, block.startLine);
    return;
  }
  // In Write Mode, clicking directly on an editable block opens inline visual editing on the paper
  if (S.writeMode && !window.getSelection()?.toString()) {
    const blk = ev.target.closest(".blk[data-file]");
    if (!blk) return;
    const block = S.result.blocks.find((b) => b.id === blk.id);
    if (!block) return;
    if (["paragraph", "heading", "placeholder"].includes(blk.dataset.vkind)) {
      if (S.inline) await finishInlineEdit(true);
      const freshEl = $(block.id) || blk;
      const freshBlock = S.result.blocks.find((b) => b.file === block.file && b.startLine === block.startLine) || block;
      startInlineEdit(freshEl, freshBlock);
    } else {
      openBlockMenu(blk, block);
    }
  }
});

function buildOutline() {
  const counts = new Map();
  for (const m of S.marks) if (m.state === "open" && m.blockId) counts.set(m.blockId, (counts.get(m.blockId) || 0) + 1);
  // count marks under each heading until the next heading of the same or higher level
  const blocks = S.result.blocks;
  const perHeading = new Map();
  let stack = [];
  for (const b of blocks) {
    if (b.kind === "h") {
      const level = Number($(b.id)?.dataset.level || 1);
      stack = stack.filter((h) => h.level < level);
      stack.push({ id: b.id, level });
    }
    const c = counts.get(b.id) || 0;
    if (c) for (const h of stack) perHeading.set(h.id, (perHeading.get(h.id) || 0) + c);
  }
  $("outline").innerHTML = S.result.outline.filter((o) => o.level <= 3).map((o) => {
    const n = perHeading.get(o.id);
    return `<a class="l${o.level}" href="#" data-target="${o.id}">${escapeHtml(o.text)}${n ? `<span class="n">● ${n}</span>` : ""}</a>`;
  }).join("");
}

$("outline").addEventListener("click", (ev) => {
  const a = ev.target.closest("a[data-target]");
  if (!a) return;
  ev.preventDefault();
  if (S.view !== "read") setView("read");
  document.getElementById(a.dataset.target)?.scrollIntoView({ block: "start" });
  $("outline").classList.remove("open");
});
$("outlineBtn").onclick = () => $("outline").classList.toggle("open");

// ---------- images (fetched from the private repo, never hot-linked) ----------

const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", svg: "image/svg+xml", webp: "image/webp" };
const imgObserver = new IntersectionObserver((entries) => {
  for (const en of entries) if (en.isIntersecting) { imgObserver.unobserve(en.target); loadImage(en.target); }
}, { rootMargin: "800px" });

function observeImages(root) { root.querySelectorAll("img[data-src]").forEach((img) => imgObserver.observe(img)); }

async function loadImage(img) {
  const path = img.dataset.src;
  const key = `${S.commit}:${path}`;
  if (!S.images.has(key)) {
    S.images.set(key, S.gh.fileBytes(path, S.commit).then((buf) => URL.createObjectURL(new Blob([buf], { type: MIME[path.split(".").pop().toLowerCase()] || "application/octet-stream" }))));
  }
  try { img.src = await S.images.get(key); } catch { img.alt = `Could not load ${path}`; }
}

// ---------- selecting text ----------

function blockOf(node) {
  const el = node && (node.nodeType === 1 ? node : node.parentElement);
  return el && el.closest(".blk[data-file]");
}

function readSelection() {
  const s = window.getSelection();
  if (!s || s.isCollapsed || !s.rangeCount) return null;
  const range = s.getRangeAt(0);
  const root = S.editor ? null : $("doc");
  if (!root || !root.contains(range.commonAncestorContainer)) return null;
  let a = blockOf(range.startContainer), b = blockOf(range.endContainer);
  if (!a && !b) return null;
  a = a || b; b = b || a;
  const quote = s.toString().replace(/\s+/g, " ").trim();
  if (!quote) return null;
  const blockA = S.result.blocks.find((x) => x.id === a.id);
  const blockB = S.result.blocks.find((x) => x.id === b.id);
  const sameFile = blockA.file === blockB.file;
  return {
    file: blockA.file,
    startLine: blockA.startLine,
    endLine: sameFile ? Math.max(blockA.endLine, blockB.endLine) : blockA.endLine,
    quote: quote.slice(0, 1500),
    section: blockA.section,
    rect: range.getBoundingClientRect(),
  };
}

function updateSelbar() {
  const sel = readSelection();
  const bar = $("selbar");
  if (!sel) { bar.classList.add("hidden"); return; }
  S.sel = sel;
  const vp = $("viewport");
  const vr = vp.getBoundingClientRect();
  bar.classList.remove("hidden");
  const top = sel.rect.top - vr.top + vp.scrollTop - bar.offsetHeight - 8;
  const left = Math.max(8, Math.min(sel.rect.left - vr.left + sel.rect.width / 2 - bar.offsetWidth / 2, vp.clientWidth - bar.offsetWidth - 8));
  bar.style.top = `${Math.max(vp.scrollTop + 4, top)}px`;
  bar.style.left = `${left}px`;
}

let selTimer;
document.addEventListener("selectionchange", () => { clearTimeout(selTimer); selTimer = setTimeout(updateSelbar, 220); });
$("selbar").addEventListener("mousedown", (e) => e.preventDefault());
$("selMark").onclick = () => { if (S.sel) showMarkForm(S.sel); $("selbar").classList.add("hidden"); };
$("selEdit").onclick = () => { if (S.sel) openEditor(S.sel.file, S.sel.startLine); $("selbar").classList.add("hidden"); };

// ---------- marks (GitHub issues) ----------

async function loadMarks() {
  try {
    const issues = await S.gh.listIssues(LABELS.mark.name, apiState());
    S.marks = issues.map(parseIssue).filter(Boolean);
  } catch (e) {
    S.marks = [];
    toast(`Could not load marks: ${escapeHtml(e.message)}`);
  }
  applyMarks();
  showMarks();
  if (window.matchMedia("(max-width: 900px)").matches && !S.sideRequested) $("side").classList.add("hidden");
}

// ---------- remembered position ----------
// Saved in this browser (on scroll, on leaving the page) so a reload, the Refresh button and
// the auto-refresh all bring Boris back to the same paragraph, mark and list position.

let polling = false;
const POS_KEY = "reviewDesk.pos";

function savePos() {
  if (!S.ref || !S.result || S.editor) return;
  try {
    const side = $("side");
    if (S.view === "read") S.pos = { doc: readingAnchor() };
    localStorage.setItem(POS_KEY, JSON.stringify({
      ref: S.ref, view: S.view, doc: S.pos?.doc || null,
      sideTop: side.scrollTop, sideOpen: !side.classList.contains("hidden"),
      active: S.activeMark, markBlockText: blockKey(S.markBlock), markState: S.markState,
    }));
  } catch { /* storage unavailable: nothing is remembered */ }
}

function blockKey(id) {
  const b = id && S.result?.blocks.find((x) => x.id === id);
  return b ? { file: b.file, text: b.text.slice(0, 80) } : null;
}

let saveTimer;
const savePosSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(savePos, 400); };

function restorePos(pos) {
  S.pos = pos;
  S.activeMark = pos.active ?? null;
  const k = pos.markBlockText;
  const b = k && S.result.blocks.find((x) => x.file === k.file && x.text.startsWith(k.text));
  S.markBlock = b ? b.id : null;
  if (pos.sideOpen) showMarks();
  $("side").scrollTop = pos.sideTop || 0;
  if (pos.view && pos.view !== S.view) setView(pos.view);
  if (pos.doc) restoreAnchor(pos.doc);
}

try {
  const saved = JSON.parse(localStorage.getItem(POS_KEY) || "null");
  if (saved?.ref) { S.restore = saved; if (saved.markState) S.markState = saved.markState; }
} catch { /* ignore a damaged entry */ }
$("viewport").addEventListener("scroll", savePosSoon, { passive: true });
$("side").addEventListener("scroll", savePosSoon, { passive: true });
window.addEventListener("pagehide", savePos);
document.addEventListener("visibilitychange", () => { if (document.hidden) savePos(); });

// Refresh button: reload everything from GitHub now, staying where you are.
$("refreshBtn").onclick = async () => {
  if (!S.gh || !S.result || polling) return;
  polling = true;
  const btn = $("refreshBtn");
  btn.disabled = true;
  try {
    savePos();
    S.gh.etags?.clear();
    await loadBranches(S.ref);
    const sha = await S.gh.branchSha(S.ref);
    if (S.editor) S.pendingCommit = sha;
    else { S.pendingCommit = null; await reloadText(sha); }
    S.marks = (await S.gh.listIssues(LABELS.mark.name, apiState())).map(parseIssue).filter(Boolean);
    applyMarks();
    if (!$("side").classList.contains("hidden") && $("side").querySelector("h3")?.textContent.startsWith("Review marks")) showMarks();
    if (S.view === "pages") { const top = $("viewport").scrollTop; S.pdfLoadedFor = null; await loadPages(); $("viewport").scrollTop = top; }
    markUpdated(`Refreshed ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}${S.editor ? " (close the editor to load the new text)" : ""}`);
  } catch (e) {
    toast(`Could not refresh: ${escapeHtml(e.message)}`);
  } finally {
    btn.disabled = false;
    polling = false;
  }
};

// ---------- live updates ----------
// Every 25 s while the tab is visible (and when it becomes visible) ask GitHub, with ETags,
// whether the branch moved or the marks changed. A new commit re-renders the text and keeps
// the reading position; a half-typed mark or an open editor is never touched.

const POLL_MS = 25000;
const LOCAL_POLL_MS = 3000;
let pollTimer = null;
function restartPolling() {
  clearInterval(pollTimer);
  pollTimer = setInterval(poll, S.gh?.isLocal ? LOCAL_POLL_MS : POLL_MS);
}

function markUpdated(text) {
  const el = $("updated");
  el.textContent = text;
  el.classList.add("flash");
  setTimeout(() => el.classList.remove("flash"), 4000);
}

function readingAnchor() {
  const vp = $("viewport"), top = vp.getBoundingClientRect().top;
  for (const el of $("doc").querySelectorAll(".blk")) {
    const r = el.getBoundingClientRect();
    if (r.bottom > top + 1) {
      const b = S.result.blocks.find((x) => x.id === el.id);
      return { file: b?.file, text: b?.text.slice(0, 80), offset: r.top - top, scrollTop: vp.scrollTop };
    }
  }
  return { scrollTop: vp.scrollTop };
}

function restoreAnchor(a) {
  const vp = $("viewport");
  const b = a.text && S.result.blocks.find((x) => x.file === a.file && x.text.startsWith(a.text));
  const el = b && $(b.id);
  if (el) vp.scrollTop += el.getBoundingClientRect().top - vp.getBoundingClientRect().top - a.offset;
  else vp.scrollTop = a.scrollTop;
}

async function reloadText(sha) {
  const lock = JSON.parse(await S.gh.fileText(LOCK_PATH, sha));
  const csl = JSON.parse(await S.gh.fileText(CSL_PATH, sha));
  const paths = [];
  for (const g of ["unnumbered", "front_matter", "chapters", "back_matter"]) for (const e of lock[g] || []) if (e.file) paths.push(`thesis/typst/${e.file}`);
  const files = new Map();
  let failed = false;
  await pool(paths, 6, async (p) => { try { files.set(p, await S.gh.fileText(p, sha)); } catch { failed = true; } });
  if (failed) throw new Error("a file could not be read");
  const anchor = readingAnchor();
  const bank = await loadBank(sha);
  Object.assign(S, { commit: sha, lock, csl, files, bank });
  renderAll();
  restoreAnchor(anchor);
  status(`${S.ref} @ ${short(sha)}`);
  S.pdfLoadedFor = null;
  S.cites.loadedFor = null;
  if (S.view === "cites") loadCites();
  if (!$("side").classList.contains("hidden")) showMarks();
}

async function pollBranch() {
  let sha = (S.editor || S.inline) ? null : S.pendingCommit;
  if (!sha) {
    const r = await S.gh.changed(`ref:${S.ref}`, S.gh.repoPath(`/git/ref/heads/${encodePath(S.ref)}`));
    if (r.same) return false;
    sha = r.data.object.sha;
  }
  if (sha === S.commit) return false;
  if (S.editor || S.inline) {
    if (S.pendingCommit !== sha) { S.pendingCommit = sha; markUpdated("New version waiting; finish editing to load it"); }
    return false;
  }
  S.pendingCommit = null;
  await reloadText(sha);
  return true;
}

async function pollMarks() {
  const state = apiState();
  const q = `/issues?labels=${encodeURIComponent(LABELS.mark.name)}&state=${state}&per_page=100&page=1`;
  const r = await S.gh.changed(`marks:${state}`, S.gh.repoPath(q));
  if (r.same) return false;
  const marks = (await S.gh.listIssues(LABELS.mark.name, state)).map(parseIssue).filter(Boolean);
  const sig = (list) => list.map((m) => `${m.number}:${m.state}:${m.title}:${m.agentReady}:${m.applied}:${m.dismissed}:${m.updated}`).join("|");
  if (sig(marks) === sig(S.marks)) return false;
  S.marks = marks;
  applyMarks();
  const side = $("side");
  if (!side.classList.contains("hidden") && side.querySelector("h3")?.textContent.startsWith("Review marks")) showMarks();
  return true;
}

async function pollBuild() {
  const key = `build:${S.ref}`, seen = S.gh.etags?.has(key);
  const r = await S.gh.changed(key, S.gh.repoPath(`/contents/${encodePath(`${S.ref}/build.json`)}?ref=${BUILD_BRANCH}`)).catch(() => ({ same: true }));
  if (r.same || !seen || S.view !== "pages") return false;
  const vp = $("viewport"), top = vp.scrollTop;
  S.pdfLoadedFor = null;
  await loadPages();
  vp.scrollTop = top;
  return true;
}

async function poll() {
  if (polling || !S.gh || !S.result || document.hidden) return;
  polling = true;
  try {
    const parts = [];
    if (await pollBranch()) parts.push("text");
    if (await pollMarks()) parts.push("marks");
    if (await pollBuild()) parts.push("pages");
    if (parts.length) markUpdated(`Updated ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} (${parts.join(", ")})`);
  } catch {
    /* offline or rate limited: try again next time */
  } finally {
    polling = false;
  }
}
document.addEventListener("visibilitychange", poll);

function unwrap(node) {
  const parent = node.parentNode;
  while (node.firstChild) parent.insertBefore(node.firstChild, node);
  parent.removeChild(node);
  parent.normalize();
}

// Wraps the text matching `quote` (whitespace and case ignored) in <mark> elements,
// across inline tags such as italics and citations. Returns false when the quote is
// missing or covers nearly the whole paragraph.
function highlightQuote(el, quote, number, applied) {
  const q = (quote || "").replace(/\s+/g, " ").trim().toLowerCase();
  if (!q) return false;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement.closest(".gutter, .badge") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  let text = "";
  const map = []; // map[i] = [textNode, offset] for each char of `text`
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    for (let i = 0; i < n.data.length; i++) {
      const ch = /\s/.test(n.data[i]) ? " " : n.data[i].toLowerCase();
      if (ch === " " && (text.endsWith(" ") || text === "")) continue;
      text += ch;
      map.push([n, i]);
    }
  }
  const start = text.indexOf(q);
  if (start < 0 || q.length > 0.9 * text.trim().length) return false;
  const end = start + q.length; // exclusive
  const spans = new Map(); // textNode -> [from, to)
  for (let i = start; i < end; i++) {
    const [n, off] = map[i];
    const r = spans.get(n);
    spans.set(n, r ? [r[0], off + 1] : [off, off + 1]);
  }
  for (const [n, [from, to]] of spans) {
    const range = document.createRange();
    range.setStart(n, from);
    range.setEnd(n, to);
    const mk = document.createElement("mark");
    mk.className = applied ? "q-hl applied" : "q-hl";
    mk.dataset.n = number;
    mk.title = applied ? `Mark #${number}: selesai diproses oleh Claude` : `Mark #${number}`;
    range.surroundContents(mk);
  }
  return true;
}

// "Applied" is a client-side view of the open marks, so GitHub is asked for open issues.
function apiState() { return S.markState === "applied" ? "open" : S.markState; }

function applyMarks() {
  if (!S.result) return;
  const doc = $("doc");
  doc.querySelectorAll(".has-mark, .has-applied").forEach((el) => el.classList.remove("has-mark", "has-applied"));
  doc.querySelectorAll(".badge").forEach((el) => el.remove());
  doc.querySelectorAll("mark.q-hl").forEach(unwrap);
  const counts = new Map();
  for (const m of S.marks) {
    const b = locateMark(m, S.result.blocks);
    m.blockId = b ? b.id : null;
    if (!b || m.state !== "open") continue;
    counts.set(b.id, (counts.get(b.id) || 0) + 1);
    const el = $(b.id);
    // Highlight only the quoted words; fall back to the whole paragraph when the
    // quote is the paragraph (a "Mark" on the gutter) or cannot be found.
    // Citation marks get only the small badge: highlighting them made the page hard to read.
    if (el && m.kind !== "citation" && !highlightQuote(el, m.quote, m.number, m.applied)) el.classList.add(m.applied ? "has-applied" : "has-mark");
  }
  for (const [id, n] of counts) {
    const el = $(id);
    if (!el) continue;
    const badge = document.createElement("button");
    badge.className = "badge";
    badge.textContent = n === 1 ? "1 mark" : `${n} marks`;
    el.appendChild(badge);
  }
  $("markCount").textContent = String(S.marks.filter((m) => m.state === "open").length);
  buildOutline();
}

function kindChip(kind) {
  const k = MARK_KINDS.find((x) => x.id === kind) || MARK_KINDS[MARK_KINDS.length - 1];
  return `<span class="chip" style="background:#${k.color}33">${escapeHtml(kindText(S.lang, k.id, k.label))}</span>`;
}

function partName(file) {
  const info = S.result && S.result.fileInfo[file];
  return info ? info.part : file;
}

function showMarks() {
  const side = $("side");
  side.classList.remove("hidden");
  side.dataset.mode = "marks";
  let list = S.result ? sortMarks(S.marks, S.result.blocks) : S.marks;
  if (S.markKind) list = list.filter((m) => m.kind === S.markKind);
  if (S.markPart) list = list.filter((m) => partLabel(m.file) === S.markPart);
  if (S.markBlock) list = list.filter((m) => m.blockId === S.markBlock);
  if (S.markState === "applied") list = list.filter((m) => m.applied);
  const parts = [...new Set(S.marks.map((m) => partLabel(m.file)).filter(Boolean))].sort();
  const keep = captureSide(side);
  side.innerHTML = `
    <h3>${escapeHtml(tr("marksHeading"))}<button class="ghost close" id="sideClose" title="${escapeHtml(tr("closeBtn"))}">×</button></h3>
    <div class="filters">
      <select id="fState"><option value="open">${escapeHtml(tr("stateOpen"))}</option><option value="applied">${escapeHtml(tr("stateApplied"))}</option><option value="closed">${escapeHtml(tr("stateClosed"))}</option><option value="all">${escapeHtml(tr("stateAll"))}</option></select>
      <select id="fKind"><option value="">${escapeHtml(tr("allKinds"))}</option>${MARK_KINDS.map((k) => `<option value="${k.id}">${escapeHtml(kindText(S.lang, k.id, k.label))}</option>`).join("")}</select>
      <select id="fPart"><option value="">${escapeHtml(tr("wholeThesis"))}</option>${parts.map((p) => `<option>${p}</option>`).join("")}</select>
      ${S.markBlock ? '<button id="fClear">Show all</button>' : ""}
    </div>
    ${S.markState === "applied" && list.some((m) => m.state === "open") ? `<div class="applied-bar"><span>${list.length} mark${list.length === 1 ? "" : "s"} already processed.</span><button id="resolveApplied" class="primary">Resolve all applied</button></div>` : ""}
    ${list.length ? "" : `<p class="muted">${S.marks.length ? tr("noMarksFilter") : tr("noMarks")}</p>`}
    ${list.map((m) => `
      <div class="mark-item ${m.state}${m.applied ? " applied" : ""}" data-n="${m.number}">
        <div>${kindChip(m.kind)} ${m.applied ? `<span class="chip applied">✓ ${escapeHtml(tr("stateApplied"))}</span> ` : ""}${m.agentReady && !m.applied ? '<span class="chip">accepted</span>' : ""}${m.dismissed ? ' <span class="chip">dismissed</span>' : ""}${m.check ? ` <span class="chip">check ${escapeHtml(m.check)}</span>` : ""}</div>
        <div style="margin-top:6px">${escapeHtml((m.comment || "(no comment)").split(/\n\n\*\*(?:Question|Pertanyaan):\*\*/)[0])}</div>
        ${m.question ? `<div class="question"><b>Pertanyaan:</b> ${escapeHtml(m.question.text)}</div>` : ""}
        ${m.quote ? `<blockquote>${escapeHtml(m.quote.length > 220 ? m.quote.slice(0, 219) + "…" : m.quote)}</blockquote>` : ""}
        <div class="meta">${escapeHtml(partName(m.file))} · line ${m.startLine}${m.endLine !== m.startLine ? `–${m.endLine}` : ""} · ${m.url ? `<a href="${m.url}" target="_blank" rel="noopener">#${m.number}</a>` : `#${m.number}`}${m.blockId ? "" : " · <i>text not found</i>"}</div>
        <div class="actions">
          ${m.blockId ? `<button data-act="go">${escapeHtml(tr("goTo"))}</button>` : ""}
          <button data-act="edit">${escapeHtml(tr("editText"))}</button>
          ${m.state === "open" && !m.agentReady ? `<button data-act="accept" class="primary">${escapeHtml(tr("accept"))}</button>` : ""}
          ${m.state === "open" ? `<button data-act="close">${escapeHtml(tr("markResolved"))}</button>` : ""}
          ${m.state === "open" ? `<button data-act="dismiss">${escapeHtml(tr("dismiss"))}</button>` : ""}
        </div>
        <div class="accept-form hidden">
          ${m.question?.yes_no ? '<div class="row"><button data-act="answer" data-answer="Ya">Ya</button><button data-act="answer" data-answer="Tidak">Tidak</button><span class="muted">or explain below</span></div>' : ""}
          <textarea placeholder="${m.question ? "Your answer. Claude uses only what you write here." : "Optional: your instruction for Claude"}"></textarea>
          <div class="row"><button data-act="accept-cancel">Cancel</button><span style="flex:1"></span><button data-act="accept-save" class="primary">${m.question ? "Send answer" : "Accept and let Claude fix it"}</button></div>
        </div>
        <div class="dismiss-form hidden">
          <textarea placeholder="Optional: why it stays as it is"></textarea>
          <div class="row"><button data-act="dismiss-cancel">Cancel</button><span style="flex:1"></span><button data-act="dismiss-save">Dismiss (won't fix)</button></div>
        </div>
      </div>`).join("")}
  `;
  $("fState").value = S.markState;
  $("fKind").value = S.markKind;
  $("fPart").value = S.markPart;
  $("fState").onchange = (e) => { S.markState = e.target.value; loadMarks(); };
  $("fKind").onchange = (e) => { S.markKind = e.target.value; showMarks(); };
  $("fPart").onchange = (e) => { S.markPart = e.target.value; showMarks(); };
  $("sideClose").onclick = () => { S.sideRequested = false; side.classList.add("hidden"); };
  if ($("resolveApplied")) $("resolveApplied").onclick = resolveAllApplied;
  if ($("fClear")) $("fClear").onclick = () => { S.markBlock = null; showMarks(); };
  restoreSide(side, keep);
}

// A redraw (auto-refresh, button, filter) keeps the list's scroll position, the open
// Accept/Dismiss boxes with what was typed in them, and the mark the reader last went to.
function captureSide(side) {
  const forms = [];
  side.querySelectorAll(".mark-item").forEach((it) => {
    for (const cls of ["accept-form", "dismiss-form"]) {
      const f = it.querySelector(`.${cls}`);
      if (f && !f.classList.contains("hidden")) forms.push({ n: it.dataset.n, cls, text: f.querySelector("textarea").value });
    }
  });
  return { top: side.scrollTop, forms };
}

function restoreSide(side, keep) {
  for (const f of keep.forms) {
    const it = side.querySelector(`.mark-item[data-n="${f.n}"]`);
    const box = it?.querySelector(`.${f.cls}`);
    if (!box) continue;
    box.classList.remove("hidden");
    box.querySelector("textarea").value = f.text;
    it.querySelector(`[data-act="${f.cls === "accept-form" ? "accept" : "dismiss"}"]`)?.classList.add("hidden");
  }
  side.querySelector(`.mark-item[data-n="${S.activeMark}"]`)?.classList.add("active");
  side.scrollTop = keep.top;
}

$("side").addEventListener("click", async (ev) => {
  const btn = ev.target.closest(".mark-item button");
  if (!btn) return;
  const m = S.marks.find((x) => String(x.number) === btn.closest(".mark-item").dataset.n);
  S.activeMark = m.number;
  savePos();
  $("side").querySelectorAll(".mark-item.active").forEach((e) => e.classList.remove("active"));
  btn.closest(".mark-item").classList.add("active");
  if (btn.dataset.act === "go") { goToBlock(m.blockId); if (window.matchMedia("(max-width: 900px)").matches) $("side").classList.add("hidden"); }
  if (btn.dataset.act === "edit") openEditor(m.file, (S.result.blocks.find((b) => b.id === m.blockId) || m).startLine, m);
  const form = btn.closest(".mark-item").querySelector(".accept-form");
  if (btn.dataset.act === "accept") { form.classList.remove("hidden"); btn.classList.add("hidden"); form.querySelector("textarea").focus(); }
  if (btn.dataset.act === "accept-cancel") { form.classList.add("hidden"); btn.closest(".mark-item").querySelector('[data-act="accept"]').classList.remove("hidden"); }
  if (btn.dataset.act === "answer") form.querySelector("textarea").value = btn.dataset.answer;
  const dform = btn.closest(".mark-item").querySelector(".dismiss-form");
  if (btn.dataset.act === "dismiss") { dform.classList.remove("hidden"); btn.classList.add("hidden"); dform.querySelector("textarea").focus(); }
  if (btn.dataset.act === "dismiss-cancel") { dform.classList.add("hidden"); btn.closest(".mark-item").querySelector('[data-act="dismiss"]').classList.remove("hidden"); }
  if (btn.dataset.act === "dismiss-save") {
    btn.disabled = true;
    try {
      await dismissMark(m, dform.querySelector("textarea").value);
      applyMarks();
      showMarks();
      toast(`Dismissed #${m.number}. Later scans will not raise it again.`);
    } catch (e) {
      toast(e.status === 403 ? "The token needs Issues: Read and write." : escapeHtml(e.message));
      btn.disabled = false;
    }
  }
  if (btn.dataset.act === "accept-save") {
    btn.disabled = true;
    try {
      await acceptMark(m, form.querySelector("textarea").value);
      applyMarks();
      showMarks();
      toast(`Accepted #${m.number}. Claude will propose the fix as a pull request.`);
    } catch (e) {
      toast(e.status === 403 ? "The token needs Issues: Read and write." : escapeHtml(e.message));
      btn.disabled = false;
    }
  }
  if (btn.dataset.act === "close") {
    btn.disabled = true;
    try { await S.gh.closeIssue(m.number); m.state = "closed"; S.gh.notifyInbox(`Review Desk: Farhan marked #${m.number} resolved.`); applyMarks(); showMarks(); toast(`Closed #${m.number}.`); }
    catch (e) { toast(escapeHtml(e.message)); btn.disabled = false; }
  }
});

// Closes every open applied mark after one confirmation. One inbox ping for the batch.
async function resolveAllApplied() {
  const todo = S.marks.filter((m) => m.applied && m.state === "open");
  if (!todo.length) return;
  if (!confirm(`Resolve ${todo.length} marks that Claude already processed?\nMarks: ${todo.map((m) => "#" + m.number).join(", ")}`)) return;
  const done = [];
  try {
    for (const m of todo) { await S.gh.closeIssue(m.number); m.state = "closed"; done.push(m.number); }
  } catch (e) { toast(escapeHtml(e.message)); }
  if (done.length) S.gh.notifyInbox(`Review Desk: Farhan marked ${done.map((n) => "#" + n).join(", ")} resolved.`);
  applyMarks(); showMarks();
  if (done.length) toast(`Resolved ${done.length} marks.`);
}

// Dismissing = won't fix: the wont-fix label and a not_planned close. The checks' ledger reads
// both, so the same finding is not raised again unless its text changes.
async function dismissMark(m, reason) {
  const text = reason.trim();
  if (text) await S.gh.comment(m.number, `**Dismissed in the Review Desk (won't fix).** Reason from Farhan:\n\n${text}`);
  await S.gh.ensureLabels([LABELS.wontFix]);
  await S.gh.addLabels(m.number, [LABELS.wontFix.name]);
  await S.gh.closeIssue(m.number, "not_planned");
  m.state = "closed";
  m.dismissed = true;
  await S.gh.notifyInbox(`Review Desk: Farhan dismissed #${m.number} (wont-fix).${text ? ` Reason: ${text}` : ""}`);
}

// Accepting = the existing agent-ready label, plus Boris's note as an issue comment.
async function acceptMark(m, note) {
  const text = note.trim();
  if (text) await S.gh.comment(m.number, `**Accepted in the Review Desk.** Instruction from Farhan:\n\n${text}`);
  await S.gh.addLabels(m.number, [LABELS.agent.name]);
  m.agentReady = true;
  await S.gh.notifyInbox(`Review Desk: Farhan accepted #${m.number} (agent-ready). Fix it now with /fix-accepted-marks ${m.number}.${text ? ` Note: ${text}` : ""}`);
}

$("marksBtn").onclick = () => {
  const side = $("side");
  if (!side.classList.contains("hidden") && side.dataset.mode === "marks") side.classList.add("hidden");
  else { S.markBlock = null; S.sideRequested = true; showMarks(); }
};

function goToBlock(id) {
  if (S.view !== "read") setView("read");
  const el = $(id);
  if (!el) return;
  el.scrollIntoView({ block: "center" });
  el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
}

function showMarkForm(sel) {
  const side = $("side");
  side.classList.remove("hidden");
  side.dataset.mode = "new-mark";
  let kind = "typo";
  side.innerHTML = `
    <h3>New mark<button class="ghost close" id="sideClose" title="Close">×</button></h3>
    <div class="muted">${escapeHtml(sel.section || partName(sel.file))}<br><code>${escapeHtml(sel.file.replace("thesis/typst/", ""))}</code> line ${sel.startLine}${sel.endLine !== sel.startLine ? `–${sel.endLine}` : ""}</div>
    <div class="form">
      <blockquote>${escapeHtml(sel.quote)}</blockquote>
      <div class="chips" id="kindChips">${MARK_KINDS.map((k) => `<button data-k="${k.id}" class="${k.id === kind ? "on" : ""}">${escapeHtml(k.label)}</button>`).join("")}</div>
      <textarea id="mComment" placeholder="What needs to change? (e.g. 'Numbering should be 1), 2), 3) per UNJ guideline')"></textarea>
      <label class="row"><input type="checkbox" id="mAgent" checked> Let a cloud agent propose a fix</label>
      <div class="row"><button id="mCancel">Cancel</button><span class="spacer" style="flex:1"></span><button class="primary" id="mSave">Save mark</button></div>
      <p id="mMsg"></p>
    </div>`;
  $("kindChips").onclick = (e) => {
    const b = e.target.closest("button[data-k]");
    if (!b) return;
    kind = b.dataset.k;
    $("kindChips").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
  };
  $("sideClose").onclick = () => showMarks();
  $("mComment").focus();
  $("mCancel").onclick = () => showMarks();
  $("mSave").onclick = async () => {
    $("mSave").disabled = true;
    $("mMsg").className = "muted";
    $("mMsg").textContent = "Saving to GitHub…";
    const mark = { ...sel, kind, comment: $("mComment").value, agentReady: $("mAgent").checked, ref: S.ref, commit: S.commit };
    try {
      if (!S.labelsReady) {
        await S.gh.ensureLabels([LABELS.mark, LABELS.agent, ...MARK_KINDS.map((k) => ({ name: kindLabel(k.id), color: k.color, description: `Review mark: ${k.label}` }))]);
        S.labelsReady = true;
      }
      const issue = await S.gh.createIssue(buildIssue(mark));
      const parsed = parseIssue(issue);
      S.marks.unshift(parsed);
      if (mark.agentReady) S.gh.notifyInbox(`Review Desk: Farhan added agent-ready mark #${issue.number}. Fix it now with /fix-accepted-marks ${issue.number}.`);
      window.getSelection()?.removeAllRanges();
      applyMarks();
      showMarks();
      toast(issue.html_url ? `Saved as <a href="${issue.html_url}" target="_blank" rel="noopener">issue #${issue.number}</a>.` : `Mark #${issue.number} tersimpan lokal.`);
    } catch (e) {
      $("mSave").disabled = false;
      $("mMsg").className = "err";
      $("mMsg").textContent = e.status === 403 ? "The token needs Issues: Read and write." : e.message;
    }
  };
}

// ---------- editing with live preview ----------

function chapterState(file) {
  const info = S.result.fileInfo[file] || {};
  const entry = (S.lock.chapters || []).find((c) => `thesis/typst/${c.file}` === file);
  const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  return { nextId: 1, outline: [], counters: [], chapter: entry ? ROMAN.indexOf(entry.number) : 0, fig: 0, tab: 0, section: info.heading || "", numbered: info.group === "chapters" };
}

function renderPreview() {
  const ed = S.editor;
  const bib = new Map(S.csl.map((r) => [r.id, r]));
  const state = chapterState(ed.file);
  state.nextId = 1;
  const text = $("edText").value;
  const definedLabels = new Set([...S.result.labels.keys(), ...[...text.matchAll(/<([A-Za-z][\w:.-]*)>/g)].map((m) => m[1])]);
  const ctx = { bib, cited: new Set(), labels: new Map(S.result.labels), definedLabels };
  const r = renderFile(text, ed.file, ctx, state);
  const pv = $("edPreview");
  pv.innerHTML = `<section class="part">${resolveRefs(r.html, ctx).replace(/ id="b(\d+)"/g, ' id="pv$1"')}</section>`;
  observeImages(pv);
  syncPreviewToCursor();
}

function cursorLine() {
  const ta = $("edText");
  return ta.value.slice(0, ta.selectionStart).split("\n").length;
}

function syncPreviewToCursor() {
  const line = cursorLine();
  const pv = $("edPreview");
  const target = [...pv.querySelectorAll(".blk[data-start]")].find((el) => Number(el.dataset.start) <= line && Number(el.dataset.end) >= line);
  pv.querySelectorAll(".flash").forEach((el) => el.classList.remove("flash"));
  if (target) {
    const box = pv.parentElement;
    const tr = target.getBoundingClientRect(), br = box.getBoundingClientRect();
    if (tr.top < br.top || tr.bottom > br.bottom) box.scrollTop += tr.top - br.top - br.height / 3;
    target.style.background = "#eef3ff";
    if (S.editor.lastTarget && S.editor.lastTarget !== target) S.editor.lastTarget.style.background = "";
    S.editor.lastTarget = target;
  }
  $("edLines").textContent = `Line ${line}`;
}

function syncHighlight() {
  const hl = $("edHighlight");
  if (!hl) return;
  hl.innerHTML = highlightTypst($("edText").value);
  hl.scrollTop = $("edText").scrollTop;
  hl.scrollLeft = $("edText").scrollLeft;
}

function scrollTextareaToLine(line) {
  const ta = $("edText");
  const lines = ta.value.split("\n");
  const offset = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
  const mirror = document.createElement("div");
  const cs = getComputedStyle(ta);
  Object.assign(mirror.style, { position: "absolute", visibility: "hidden", whiteSpace: "pre-wrap", overflowWrap: "anywhere", width: `${ta.clientWidth}px`, font: cs.font, padding: cs.padding, lineHeight: cs.lineHeight, boxSizing: "border-box" });
  mirror.textContent = ta.value.slice(0, offset) || " ";
  document.body.appendChild(mirror);
  ta.scrollTop = Math.max(0, mirror.scrollHeight - 80);
  mirror.remove();
  if ($("edHighlight")) $("edHighlight").scrollTop = ta.scrollTop;
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(offset, offset);
}

async function openEditor(file, line, mark = null) {
  window.getSelection()?.removeAllRanges();
  status(`Opening ${file}…`);
  let meta;
  try { meta = await S.gh.fileMeta(file, S.ref); }
  catch (e) { toast(escapeHtml(e.message)); status(`${S.ref} @ ${short(S.commit)}`); return; }
  const text = meta.content ? decodeBase64Utf8(meta.content) : await S.gh.fileText(file, S.ref);
  S.editor = { file, sha: meta.sha, original: text, mark, lastTarget: null };
  const info = S.result.fileInfo[file] || {};
  $("edFile").textContent = file.replace("thesis/typst/", "");
  $("edMessage").value = "";
  $("edMessage").placeholder = `Describe the change, e.g. "Fix typos in ${info.part || file}"`;
  const warn = [];
  if (info.frozen) warn.push(`${info.part} is frozen. Its PR will fail <code>make verify</code> until Farhan clears <code>frozen_sha256</code> for this chapter in <code>structure.lock.json</code>.`);
  if (/Generated from M01/.test(text.slice(0, 200))) warn.push("This chapter was generated from M01. Edits here change the Typst copy only, not the Word original.");
  if (S.ref.startsWith("review/")) warn.push(`You are on <b>${escapeHtml(S.ref)}</b>: saving adds a commit to this branch and its open pull request.`);
  $("edWarn").innerHTML = warn.join("<br>");
  $("edWarn").classList.toggle("hidden", !warn.length);
  $("edMessage").classList.toggle("hidden", !!S.gh?.isLocal);
  $("edSave").textContent = S.gh?.isLocal ? tr("saveLocal") : S.ref.startsWith("review/") ? tr("saveBranch") : tr("proposeChange");
  $("edText").value = text;
  syncHighlight();
  $("editor").classList.remove("hidden");
  $("selbar").classList.add("hidden");
  renderPreview();
  scrollTextareaToLine(line || 1);
  syncPreviewToCursor();
  status(`${S.ref} @ ${short(S.commit)}`);
}

let previewTimer;
$("edText").addEventListener("input", () => { syncHighlight(); clearTimeout(previewTimer); previewTimer = setTimeout(renderPreview, 250); });
$("edText").addEventListener("scroll", () => {
  const hl = $("edHighlight");
  if (!hl) return;
  hl.scrollTop = $("edText").scrollTop;
  hl.scrollLeft = $("edText").scrollLeft;
});
["click", "keyup"].forEach((ev) => $("edText").addEventListener(ev, syncPreviewToCursor));

function closeEditor() {
  if (S.editor && $("edText").value !== S.editor.original && !confirmDiscard()) return;
  $("editor").classList.add("hidden");
  S.editor = null;
  if (S.pendingCommit) poll();
}
function confirmDiscard() {
  const b = $("edClose");
  if (b.dataset.armed) { delete b.dataset.armed; b.textContent = "← Back"; return true; }
  b.dataset.armed = "1";
  b.textContent = "Discard changes?";
  setTimeout(() => { delete b.dataset.armed; b.textContent = "← Back"; }, 4000);
  return false;
}
$("edClose").onclick = closeEditor;

function changedLines(a, b) {
  const x = a.split("\n"), y = b.split("\n");
  let s = 0;
  while (s < x.length && s < y.length && x[s] === y[s]) s++;
  let e = 0;
  while (e < x.length - s && e < y.length - s && x[x.length - 1 - e] === y[y.length - 1 - e]) e++;
  return { from: s + 1, to: y.length - e };
}

// Every write goes to a review/… branch: from the main branch a new branch and pull request
// are made; on a review/… branch the commit is added to it. Then the page switches to that branch.
async function commitFile({ path, text, sha, message, branchName, prBody }) {
  if (S.gh?.isLocal) {
    await S.gh.putFile({ path, text, message, branch: "local", sha });
    S.gh.etags?.clear();
    await loadRef("local");
    toast(`Tersimpan langsung ke <code>${escapeHtml(path)}</code>.`, 5000);
    return;
  }
  let branch = S.ref;
  let pr = null;
  const fresh = !S.ref.startsWith("review/");
  if (fresh) {
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    branch = `review/${branchName}-${stamp}`;
    await S.gh.createBranch(branch, S.commit);
  }
  await S.gh.putFile({ path, text, message, branch, sha });
  if (fresh) pr = await S.gh.createPull({ title: message, body: prBody, head: branch, base: S.ref });
  await loadBranches(branch);
  await loadRef(branch);
  toast(pr
    ? `Opened <a href="${pr.html_url}" target="_blank" rel="noopener">pull request #${pr.number}</a>. You are now viewing its branch.`
    : `Saved to ${escapeHtml(branch)}.`, 9000);
}

function writeError(e) {
  toast(e.status === 409 ? (S.gh?.isLocal ? "File berubah di komputer sejak Anda membukanya. Salin teks Anda, refresh, lalu coba simpan lagi." : "The file changed on GitHub since you opened it. Copy your text, reload, and try again.") : e.status === 403 ? "The token needs Contents and Pull requests: Read and write." : escapeHtml(e.message), 9000);
}

$("edSave").onclick = async () => {
  const ed = S.editor;
  const text = $("edText").value;
  if (text === ed.original) { toast("Nothing changed yet."); return; }
  const info = S.result.fileInfo[ed.file] || {};
  const part = info.part || ed.file;
  const { from, to } = changedLines(ed.original, text);
  const message = $("edMessage").value.trim() || `Edit ${part} (lines ${from}–${Math.max(from, to)})`;
  const prBody = [
    "Edit proposed in Review Desk.",
    "",
    `- File: \`${ed.file}\` (changed lines ${from}–${Math.max(from, to)})`,
    `- Based on \`${S.ref}\` at ${short(S.commit)}`,
    ed.mark ? `- Refs #${ed.mark.number}` : null,
    info.frozen ? `- ${part} is frozen (U12): \`make verify\` fails until its \`frozen_sha256\` is cleared or updated in a reviewed PR.` : null,
    "",
    "No automated verification ran in the Review Desk. Check the Pages view or run `make verify` before merging.",
  ].filter((l) => l !== null).join("\n");
  $("edSave").disabled = true;
  try {
    await commitFile({ path: ed.file, text, sha: ed.sha, message, branchName: partLabel(ed.file) || "edit", prBody });
    $("editor").classList.add("hidden");
    S.editor = null;
  } catch (e) {
    writeError(e);
  } finally {
    $("edSave").disabled = false;
  }
};

// ---------- pages view (PDF built by the Review build workflow) ----------

function setView(view) {
  S.view = view;
  $("tabRead").classList.toggle("on", view === "read");
  $("tabPages").classList.toggle("on", view === "pages");
  $("tabCites").classList.toggle("on", view === "cites");
  $("doc").classList.toggle("hidden", view !== "read");
  $("pages").classList.toggle("hidden", view !== "pages");
  $("cites").classList.toggle("hidden", view !== "cites");
  $("selbar").classList.add("hidden");
  if (view === "pages") loadPages();
  if (view === "cites") loadCites();
}
$("tabRead").onclick = () => setView("read");
$("tabPages").onclick = () => setView("pages");
$("tabCites").onclick = () => setView("cites");

async function triggerLocalBuild() {
  const btn = $("buildPdfBtn");
  if (btn) { btn.disabled = true; btn.textContent = tr("compilingPdf"); }
  try {
    await S.gh.buildPdf();
    S.gh.etags?.clear();
    S.pdfLoadedFor = null;
    await loadPages();
    toast(tr("pdfCompiledToast"));
  } catch (e) {
    toast(escapeHtml(e.message), 9000);
    if (btn) { btn.disabled = false; btn.textContent = tr("recompilePdf"); }
  }
}

async function loadPages() {
  if (S.pdfLoadedFor === S.commit) return;
  const box = $("pages");
  box.innerHTML = `<p class="info">${escapeHtml(tr("loadingPdf"))}</p>`;
  let build;
  try { build = JSON.parse(await S.gh.fileText(`${S.ref}/build.json`, BUILD_BRANCH)); }
  catch {
    if (S.gh?.isLocal) {
      box.innerHTML = `<p class="info">${escapeHtml(tr("noLocalPdf"))}<br><br><button id="buildPdfBtn" class="primary">${escapeHtml(tr("compileNow"))}</button></p>`;
      $("buildPdfBtn").onclick = triggerLocalBuild;
    } else {
      box.innerHTML = `<p class="info">No compiled PDF for <b>${escapeHtml(S.ref)}</b> yet. The <i>Review build</i> GitHub Action makes one on every push to the main branch and to <code>review/…</code> branches; it can also be started by hand from the Actions tab.</p>`;
    }
    return;
  }
  const stale = build.sha !== S.commit;
  const verifyCls = build.verify === "PASSED" ? "okmsg" : "err";
  const dlHref = S.gh?.isLocal ? S.gh.pdfDownloadUrl("skripsi.pdf") : "#";
  const localBtn = S.gh?.isLocal ? ` <button id="buildPdfBtn" style="margin-left:8px">${escapeHtml(tr("recompilePdf"))}</button>` : "";
  const dlBtn = ` <a id="downloadPdfBtn" class="btn-link primary" style="margin-left:6px" href="${escapeHtml(dlHref)}" download="skripsi.pdf">⬇ ${escapeHtml(tr("downloadPdf"))}</a>`;
  const head = `<p class="info">Typst ${escapeHtml(build.typst || "")} · ${short(build.sha)} · ${new Date(build.built_at).toLocaleString()} · <span class="${verifyCls}">verify: ${escapeHtml(build.verify)}</span>${stale ? ` · <b>${escapeHtml(tr("staleLocal"))}</b>` : ""}${localBtn}${dlBtn}${build.verify !== "PASSED" && build.verify_tail ? `<br><code style="white-space:pre-wrap">${escapeHtml(build.verify_tail)}</code>` : ""}</p>`;
  box.innerHTML = head + `<p class="info">${escapeHtml(tr("loadingPdf"))}</p>`;
  if (S.gh?.isLocal && $("buildPdfBtn")) $("buildPdfBtn").onclick = triggerLocalBuild;
  try {
    const [pdfjs, data] = await Promise.all([import(PDFJS), S.gh.fileBytes(`${S.ref}/thesis.pdf`, BUILD_BRANCH)]);
    pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    const pdf = await pdfjs.getDocument({ data: data.slice(0) }).promise;
    box.innerHTML = head;
    if (S.gh?.isLocal && $("buildPdfBtn")) $("buildPdfBtn").onclick = triggerLocalBuild;
    if (!S.gh?.isLocal && $("downloadPdfBtn")) {
      if (S.pdfBlobUrl) URL.revokeObjectURL(S.pdfBlobUrl);
      S.pdfBlobUrl = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
      $("downloadPdfBtn").href = S.pdfBlobUrl;
    }
    const obs = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) { obs.unobserve(en.target); drawPage(pdf, en.target); }
    }, { root: $("viewport"), rootMargin: "1200px" });
    const first = await pdf.getPage(1);
    const vp1 = first.getViewport({ scale: 1 });
    for (let n = 1; n <= pdf.numPages; n++) {
      const wrap = document.createElement("div");
      wrap.className = "pg";
      wrap.dataset.n = n;
      wrap.innerHTML = `<canvas width="${Math.round(vp1.width)}" height="${Math.round(vp1.height)}"></canvas><span class="pgno">${n}</span>`;
      box.appendChild(wrap);
      obs.observe(wrap);
    }
    S.pdfLoadedFor = S.commit;
  } catch (e) {
    box.innerHTML = head + `<p class="info err">Could not show the PDF: ${escapeHtml(e.message)}</p>`;
  }
}

async function drawPage(pdf, wrap) {
  const page = await pdf.getPage(Number(wrap.dataset.n));
  const canvas = wrap.querySelector("canvas");
  const cssWidth = Math.min($("viewport").clientWidth - 40, 820);
  const base = page.getViewport({ scale: 1 });
  const scale = (cssWidth / base.width) * (window.devicePixelRatio || 1);
  const vp = page.getViewport({ scale });
  canvas.width = vp.width;
  canvas.height = vp.height;
  canvas.style.width = `${cssWidth}px`;
  await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
}

// ---------- source viewer: a reference PDF opened at a stored quotation ----------

const SRC = { docs: new Map(), doc: null, list: [], i: 0, page: 1, key: "", selectedText: "" };

function resetPdfSelBar() {
  SRC.selectedText = "";
  $("pdfSelText").textContent = tr("pdfSelHint");
  $("pdfSelText").className = "muted";
  $("pdfSaveNewQuote").classList.add("hidden");
  $("pdfReplaceQuote").classList.add("hidden");
}

async function openSource(key, list, i) {
  Object.assign(SRC, { key, list, i });
  const p = list[i];
  const dlg = $("pdfDlg");
  const label = S.cites.rows?.find((r) => r.key === key)?.label || S.bank?.sources?.[key]?.label || (S.csl?.find((r) => r.id === key) ? citeLabel(S.csl.find((r) => r.id === key)) : key);
  $("pdfTitle").textContent = p._browseOnly ? `${label} (PDF)` : `${label}, ${S.bank?.page_prefix || "hlm."} ${p.page}`;
  $("pdfQuote").textContent = p.quote || (S.lang === "en" ? "(No quotation selected yet — drag across text on the PDF below to save one.)" : "(Belum ada kutipan terpilih — blok kalimat langsung di halaman PDF di bawah untuk menyimpannya.)");
  $("pdfOther").innerHTML = list.length > 1 ? list.map((x, j) => `<button data-j="${j}" class="${j === i ? "primary" : ""}">${escapeHtml(x.page)}</button>`).join("") : "";
  $("pdfOpen").removeAttribute("href");
  $("pdfView").innerHTML = '<p class="info">Membuka PDF…</p>';
  resetPdfSelBar();
  if (!dlg.open) dlg.showModal();
  const opened = await loadSourcePdf(p.pdf);
  if (SRC.list[SRC.i] !== p) return; // another passage was opened meanwhile
  if (!opened.doc) {
    const sb = !S.sb.session ? "Supabase belum tersambung (Settings → Source PDFs)"
      : `Supabase: ${escapeHtml(opened.sbErr || "file tidak ada di bucket")}`;
    $("pdfView").innerHTML = `<p class="info err">PDF tidak dapat dibuka (<code>${escapeHtml(p.pdf.root)}/${escapeHtml(p.pdf.path)}</code>). ${sb}. Folder lokal: hanya tersedia saat Review Desk dijalankan dengan <code>make review</code> di komputer yang menyimpan folder referensi. File ini tidak pernah disimpan di GitHub.</p>`;
    return;
  }
  SRC.doc = opened.doc;
  $("pdfOpen").href = `${opened.url}#page=${p.pdf.page}`;
  await showSourcePage(p.pdf.page, true);
}

// Where a PDF can come from, in order: a signed link from the private Supabase bucket (when
// signed in), then the local folders served by `make review`.
async function sourceUrls(pdf) {
  const urls = [];
  let sbErr = "";
  if (S.sb.url && S.sb.anon && S.sb.session) {
    try {
      const s = await freshSession(S.sb, S.sb.session);
      if (s !== S.sb.session) { S.sb.session = s; saveSb(); }
      urls.push(await signedUrl(S.sb, s.access_token, await storageKey(pdf)));
    } catch (e) { sbErr = e.message; }
  }
  urls.push(refUrl(pdf));
  return { urls, sbErr };
}

// Opened documents are cached by root/path (a signed link changes on every request).
async function loadSourcePdf(pdf) {
  const id = `${pdf.root}/${pdf.path}`;
  if (!SRC.docs.has(id)) {
    SRC.docs.set(id, (async () => {
      const pdfjs = await import(PDFJS);
      pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
      SRC.pdfjs = pdfjs;
      const { urls, sbErr } = await sourceUrls(pdf);
      for (const url of urls) {
        try { return { doc: await pdfjs.getDocument({ url }).promise, url }; } catch { /* try the next source */ }
      }
      SRC.docs.delete(id);
      return { doc: null, sbErr };
    })());
  }
  return SRC.docs.get(id);
}

// Draw page n with the quotation highlighted. On the first draw, a quote that is not on the
// recorded page but is on the next or previous one moves there (a sentence across a page break).
async function showSourcePage(n, first = false) {
  const doc = SRC.doc, p = SRC.list[SRC.i];
  n = Math.max(1, Math.min(doc.numPages, n));
  let page = await doc.getPage(n), items = (await page.getTextContent()).items, spans = findQuote(items, p.quote);
  if (first && !spans.length && hasText(items)) {
    for (const m of [n + 1, n - 1].filter((x) => x >= 1 && x <= doc.numPages)) {
      const pg = await doc.getPage(m), it = (await pg.getTextContent()).items, sp = findQuote(it, p.quote);
      if (sp.length) { [n, page, items, spans] = [m, pg, it, sp]; break; }
    }
  }
  SRC.page = n;
  $("pdfPage").textContent = `PDF ${n} / ${doc.numPages}`;
  const box = $("pdfView");
  const cssWidth = Math.min(box.clientWidth - 24, 900);
  const base = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: cssWidth / base.width });
  const ratio = window.devicePixelRatio || 1;
  const wrap = document.createElement("div");
  wrap.className = "pdf-page";
  wrap.style.width = `${vp.width}px`;
  wrap.style.height = `${vp.height}px`;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(vp.width * ratio);
  canvas.height = Math.round(vp.height * ratio);
  canvas.style.width = `${vp.width}px`;
  wrap.appendChild(canvas);
  const note = !hasText(items)
    ? '<p class="info">Halaman ini hasil pindaian tanpa lapisan teks, sehingga kalimatnya tidak dapat disorot otomatis.</p>'
    : (!p._browseOnly && p.quote && !spans.length) ? '<p class="info">Kalimat kutipan tidak ditemukan otomatis di halaman ini. Gunakan ‹ › untuk melihat halaman lain, lalu blok teks untuk memperbaruinya.</p>' : "";
  box.innerHTML = note;
  box.appendChild(wrap);
  resetPdfSelBar();
  await page.render({ canvasContext: canvas.getContext("2d"), viewport: page.getViewport({ scale: (cssWidth / base.width) * ratio }) }).promise;
  // Add selectable transparent text layer over canvas so users can drag-select any sentence to save as quote
  const textLayer = document.createElement("div");
  textLayer.className = "pdf-text-layer";
  for (const it of items) {
    if (!it.str) continue;
    const tx = SRC.pdfjs.Util.transform(vp.transform, it.transform);
    const h = Math.hypot(tx[2], tx[3]) || 10;
    const sp = document.createElement("span");
    sp.textContent = it.str + (it.hasEOL ? " " : "");
    sp.style.left = `${tx[4]}px`;
    sp.style.top = `${tx[5] - h * 0.88}px`;
    sp.style.fontSize = `${h}px`;
    textLayer.appendChild(sp);
  }
  wrap.appendChild(textLayer);
  let firstHl = null;
  for (const s of spans) {
    const it = items[s.item];
    const tx = SRC.pdfjs.Util.transform(vp.transform, it.transform);
    const h = Math.hypot(tx[2], tx[3]);
    const w = it.width * vp.scale;
    const len = Math.max(1, it.str.length);
    const hl = document.createElement("div");
    hl.className = "pdf-hl";
    Object.assign(hl.style, { left: `${tx[4] + (w * s.from) / len}px`, top: `${tx[5] - h}px`, width: `${(w * (s.to - s.from)) / len}px`, height: `${h * 1.2}px` });
    wrap.appendChild(hl);
    firstHl = firstHl || hl;
  }
  if (firstHl) box.scrollTop = firstHl.offsetTop + wrap.offsetTop - box.clientHeight / 3;
}

$("pdfPrev").onclick = () => SRC.doc && showSourcePage(SRC.page - 1);
$("pdfNext").onclick = () => SRC.doc && showSourcePage(SRC.page + 1);
$("pdfClose").onclick = () => $("pdfDlg").close();
$("pdfOther").onclick = (ev) => { const b = ev.target.closest("button[data-j]"); if (b) openSource(SRC.key, SRC.list, Number(b.dataset.j)); };

// ---------- citations view (citation bank + reference library) ----------

const STATE_CHIP = {
  NO_PARAPHRASE: ["No paraphrase yet", ""],
  STALE_PARAPHRASE: ["Out of date: the quote changed after the paraphrase was written", "warn"],
  UNREVIEWED: [UNREVIEWED, "warn"],
  REVIEWED: [REVIEWED_LABEL, "ok"],
  UNVERIFIED: ["Belum diverifikasi: tidak ada kutipan dari sumber", "warn"],
};

async function loadCites() {
  const C = S.cites;
  if (C.loadedFor === S.commit) return;
  const box = $("cites");
  box.innerHTML = '<p class="muted">Loading the citation library…</p>';
  try {
    const bankText = await S.gh.fileText(BANK_PATH, S.commit).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    C.bank = S.bank = bankText ? JSON.parse(bankText) : null;
    const bib = await S.gh.fileText(MENDELEY_PATH, S.commit).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    C.mendeley = bib === null ? null : parseMendeleyBib(bib);
    C.passages = await bankPassages(C.bank, S.csl);
    C.rows = libraryRows({ csl: S.csl, bank: C.bank, mendeley: C.mendeley || [], cited: citedKeys(S.files) });
    C.loadedFor = S.commit;
  } catch (e) {
    box.innerHTML = `<p class="err">Could not load the citation library: ${escapeHtml(e.message)}</p>`;
    return;
  }
  renderCites();
}

// Every sentence on this branch that cites `key`, read from the rendered Read view, so it is never out of date.
function citeUses(key) {
  const seen = new Map();
  for (const el of $("doc").querySelectorAll(`[data-cite="${CSS.escape(key)}"]`)) {
    const blk = el.closest(".blk");
    if (!blk) continue;
    const walker = document.createTreeWalker(blk, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let text = "", at = 0;
    const nodes = []; // [text node, its offset in `text`]
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n === el) at = text.length;
      else if (n.nodeType === 3 && !n.parentElement.closest(".gutter, .badge")) { nodes.push([n, text.length]); text += n.data; }
    }
    const [from, to] = splitSentences(text).find(([a, b]) => at >= a && at < b) || [0, text.length];
    const id = `${blk.id}:${from}`;
    if (seen.has(id)) continue;
    const range = document.createRange();
    const first = nodes.findLast(([, o]) => o <= from), last = nodes.findLast(([, o]) => o < to);
    if (first && last) { range.setStart(first[0], from - first[1]); range.setEnd(last[0], to - last[1]); }
    else range.selectNodeContents(blk);
    seen.set(id, { range, sentence: text.slice(from, to).trim(), section: S.result.blocks.find((b) => b.id === blk.id)?.section || "" });
  }
  return [...seen.values()];
}

// Open the Read view with this sentence in the upper middle, tinted for a few seconds.
let gotoTimers = [];
function goToSentence(range) {
  if (S.view !== "read") setView("read");
  const vp = $("viewport");
  const centre = () => { vp.scrollTop += range.getBoundingClientRect().top - vp.getBoundingClientRect().top - vp.clientHeight / 3; };
  gotoTimers.forEach(clearTimeout);
  centre();
  if (window.Highlight && CSS.highlights) CSS.highlights.set("goto", new Highlight(range)); // tints the text without changing the page
  gotoTimers = [setTimeout(centre, 700), setTimeout(() => CSS.highlights?.delete("goto"), 5000)]; // images above may load late and push it down
}

function usedChips(items) {
  return items.flatMap(({ passage: q, used }) => [
    used.quote ? `<span class="chip ok">Kutipan langsung dipakai · ${escapeHtml(q.page)}</span>` : "",
    used.paraphrase ? `<span class="chip ok">Parafrase dipakai · ${escapeHtml(q.page)}</span>` : "",
    used.sentence && !used.quote && !used.paraphrase ? `<span class="chip ok">Dasar kalimat skripsi${q.support === "sebagian" ? " (sebagian)" : ""} · ${escapeHtml(q.page)}</span>` : "",
  ]).join(" ");
}

function showUses(key) {
  const C = S.cites;
  const uses = citeUses(key);
  const label = C.rows.find((r) => r.key === key)?.label || key;
  const mine = C.passages.filter((p) => p.key === key && p.passage.quote);
  const dlg = $("uses");
  $("usesTitle").textContent = `${label}: cited in ${uses.length} sentence${uses.length === 1 ? "" : "s"}`;
  $("usesList").innerHTML = uses.length ? uses.map((u, i) => `
    <button class="use" data-i="${i}">
      <span class="muted">${escapeHtml(u.section)}</span>
      <span class="use-text">${escapeHtml(u.sentence)}</span>
      <span>${usedChips(mine.map((p) => ({ passage: p.passage, used: usedIn(p.passage, u.sentence) })))}</span>
    </button>`).join("") : '<p class="muted">This source is not cited in the thesis on this branch.</p>';
  $("usesList").onclick = (ev) => {
    const b = ev.target.closest(".use");
    if (!b) return;
    const u = uses[Number(b.dataset.i)];
    dlg.close();
    goToSentence(u.range);
  };
  dlg.showModal();
}
$("usesClose").onclick = () => $("uses").close();

function renderCites() {
  const C = S.cites;
  const box = $("cites");
  const prefix = C.bank?.page_prefix || "hlm.";
  const reviewed = C.rows.filter((r) => r.library === "reviewed");
  const mendeleyOnly = C.rows.filter((r) => r.library === "mendeley");
  const needsReview = (p) => p.state !== "REVIEWED" || !p.passage.quote_checked;
  const uses = new Map([...citedKeys(S.files)].map((k) => [k, citeUses(k)]));
  const textOf = (key) => (uses.get(key) || []).map((u) => u.sentence).join(" ");
  for (const p of C.passages) p.used = p.passage.quote ? usedIn(p.passage, textOf(p.key)) : { quote: false, paraphrase: false, sentence: false };
  const isUsed = (p) => p.used.quote || p.used.paraphrase || p.used.sentence;
  const showButton = (key) => (uses.get(key)?.length ? `<button data-act="uses">Show in thesis (${uses.get(key).length})</button>` : "");
  const passages = C.passages.filter((p) => matches(p, C.query) && (C.filter !== "review" || needsReview(p)) && (C.filter !== "used" || isUsed(p)));
  const rows = C.filter === "review" ? [] : C.rows.filter((r) => matches(r, C.query) && (
    C.filter === "all" ||
    (C.filter === "cited" && r.cited) || (C.filter === "used" && C.passages.some((p) => p.key === r.key && isUsed(p))) || (C.filter === "quotes" && r.passages) ||
    (C.filter === "reviewed" && r.library === "reviewed") || (C.filter === "mendeley" && r.library === "mendeley")));
  const onBranch = S.ref.startsWith("review/") ? `adds a commit to <b>${escapeHtml(S.ref)}</b>` : "opens a pull request";

  box.innerHTML = `
    <div class="cite-wrap">
      <div class="cite-tools">
        <input id="ciQuery" type="search" placeholder="Search author, title, quote, page…" value="${escapeHtml(C.query)}">
        <select id="ciFilter">
          <option value="all">Everything</option>
          <option value="review">Needs your review</option>
          <option value="used">Used in the thesis (quote, paraphrase or source of a sentence)</option>
          <option value="quotes">Sources with stored quotes</option>
          <option value="cited">Cited in the thesis</option>
          <option value="reviewed">Reviewed library only</option>
          <option value="mendeley">Mendeley only</option>
        </select>
        ${S.gh?.isLocal ? `<button type="button" id="ciAddJournal" class="primary">${escapeHtml(tr("addJournalBtn"))}</button><button type="button" id="ciAutoMatch">${escapeHtml(tr("autoMatchBtn"))}</button>` : ""}
      </div>

      <h2>Quotations and paraphrases <span class="muted">(${C.passages.length})</span></h2>
      ${!C.bank ? `<p class="info">There is no citation bank on <b>${escapeHtml(S.ref)}</b> (<code>${BANK_PATH}</code>).</p>`
        : !C.passages.length ? `<div class="info">
            <p><b>The bank is still empty.</b> A quotation is stored only when you paste the exact words from the PDF with their page, so nothing has been filled in for you.</p>
            <p>To add one, find the source under <b>Library</b> below and click <b>Add quote</b>, or ask Claude <code>/cite-bank</code> with the page and the words. Claude then writes a paraphrase from that stored text only, labelled <i>${UNREVIEWED}</i> until you mark it reviewed here.</p>
          </div>`
        : !passages.length ? '<p class="muted">No quotations match.</p>' : ""}
      ${passages.map((p) => {
        const q = p.passage, para = q.paraphrase, [stateChip, cls] = STATE_CHIP[p.state];
        const chip = p.state === "REVIEWED" ? para.label : stateChip; // says who reviewed it
        const block = p.words >= 40;
        const foreign = !!q.lang && !["id", "en"].includes(q.lang);
        if (p.state === "UNVERIFIED") return `
        <div class="cite-card" data-id="${escapeHtml(p.id)}" data-key="${escapeHtml(p.key)}">
          <div class="cite-head"><b>${escapeHtml(p.label)}</b> <span class="chip">○ belum diverifikasi</span></div>
          ${p.title ? `<div class="muted cite-title">${escapeHtml(p.title)}</div>` : ""}
          <div class="cite-sub">Kutipan langsung: <b>tidak ada</b>. Claude tidak membaca teks sumber ini; halaman: ${escapeHtml(q.locator || "belum diketahui")}. Periksa sendiri di bukunya.</div>
          <div class="cite-sub">Kalimat di skripsi (${escapeHtml(q.thesis_location || "")})</div>
          <p class="cite-para">${escapeHtml(para ? para.text : "")}</p>
          ${q.note ? `<p class="muted">${escapeHtml(q.note)}</p>` : ""}
          <div class="actions">${showButton(p.key)}<span class="muted cite-id">${escapeHtml(p.id)} · added ${escapeHtml(q.added || "")}</span></div>
        </div>`;
        return `
        <div class="cite-card" data-id="${escapeHtml(p.id)}" data-key="${escapeHtml(p.key)}">
          <div class="cite-head"><b>${escapeHtml(p.label)}</b> · ${escapeHtml(prefix)} ${escapeHtml(q.page)}
            ${usedChips([{ passage: q, used: p.used }])}
            ${q.origin === "mendeley-note" ? `<span class="chip ${q.quote_checked ? "" : "warn"}">${q.quote_checked ? "Mendeley note, confirmed" : "Mendeley note, not yet confirmed as the source's words"}</span>` : ""}
            ${p.insertable ? "" : '<span class="chip warn" title="Not in REFERENCES_REVIEWED.csl.json: the thesis cannot cite it until you approve adding it">not in reviewed library</span>'}
          </div>
          ${p.title ? `<div class="muted cite-title">${escapeHtml(p.title)}</div>` : ""}
          <div class="cite-sub">${foreign ? `Teks asli (bahasa ${escapeHtml(LANG_NAMES[q.lang] || q.lang)}), dibaca dari PDF` : `Kutipan langsung${block ? " (40+ words: block quotation)" : ""}`}
            ${q.pdf ? `<button data-act="pdf" class="pdf-btn" title="Buka sumber (PDF) di ${escapeHtml(prefix)} ${escapeHtml(q.page)}, kalimat ini disorot" aria-label="Buka PDF sumber"></button>` : ""}
            ${p.state === "REVIEWED" && q.quote_checked ? '<span class="chip ok" title="Kutipan dicocokkan dengan PDF sumber dan parafrasenya sudah ditinjau">✓ verified</span>' : ""}</div>
          <blockquote class="cite-quote" ${foreign ? `lang="${escapeHtml(q.lang)}"` : ""}>${escapeHtml(q.quote)}</blockquote>
          ${foreign && q.translation ? `<div class="cite-sub">Terjemahan <span class="chip">${escapeHtml(q.translation.label || "")}</span></div><p class="cite-para">${escapeHtml(q.translation.text)}</p>` : ""}
          ${foreign ? `<p class="muted">Terjemahan sendiri dari sumber berbahasa asing ditulis sebagai parafrase berbahasa Indonesia, tanpa tanda kutip, dengan nama, tahun dan halaman (APA 7, 8.31). Gunakan parafrase di bawah, bukan kutipan langsung.</p>` : ""}
          <div class="actions">
            <button data-act="copy-quote" ${p.insertable && !foreign ? "" : "disabled"} ${foreign ? 'title="Sumber berbahasa asing: pakai parafrase"' : ""}>Copy quotation with citation</button>
            ${showButton(p.key)}
            <span class="muted cite-id">${escapeHtml(p.id)} · added ${escapeHtml(q.added || "")}</span>
          </div>
          <div class="cite-sub">Parafrase <span class="chip ${cls}">${escapeHtml(chip)}</span></div>
          ${para ? `<p class="cite-para">${escapeHtml(para.text)}</p>` : `<p class="muted">${q.quote_checked ? "Ask Claude <code>/cite-bank</code> to write one from this quotation." : "Confirm the note first (<code>citebank.py confirm " + escapeHtml(p.id) + "</code>)."}</p>`}
          ${para ? `<div class="actions">
            <button data-act="copy-para" ${p.insertable && (p.state === "UNREVIEWED" || p.state === "REVIEWED") ? "" : "disabled"}>Copy paraphrase with citation</button>
            ${p.state === "UNREVIEWED" ? `<button data-act="approve" class="primary" title="You have read it against ${escapeHtml(prefix)} ${escapeHtml(q.page)} of the source. Saving ${onBranch}.">Mark reviewed</button>` : ""}
            ${p.state === "REVIEWED" ? `<span class="muted">Reviewed ${escapeHtml(para.reviewed_on || "")}</span>` : ""}
          </div>` : ""}
        </div>`;
      }).join("")}

      <h2>Library <span class="muted">(${reviewed.length} reviewed${C.mendeley ? `, ${mendeleyOnly.length} more in Mendeley` : ""})</span></h2>
      <p class="muted">${reviewed.filter((r) => r.cited).length} of the reviewed sources are cited in the thesis on this branch.
        ${C.mendeley ? "Mendeley-only sources can be stored but not cited until you approve adding them to the reviewed library."
          : "The synced Mendeley library is not on this branch yet; it arrives when PR #8 (<code>MENDELEY_LIBRARY.bib</code>) is merged."}</p>
      ${rows.length ? "" : `<p class="muted">${C.filter === "review" ? "Only quotations and paraphrases need review." : "No sources match."}</p>`}
      ${rows.map((r) => `
        <div class="lib-row" data-key="${escapeHtml(r.key)}">
          <div><b>${escapeHtml(r.label)}</b>
            ${r.cited ? '<span class="chip ok">cited</span>' : ""}
            ${r.passages ? `<span class="chip">${r.passages} quote${r.passages > 1 ? "s" : ""}</span>` : ""}
            ${["quote", "paraphrase"].map((kind) => { const n = C.passages.filter((p) => p.key === r.key && p.used[kind]).length; return n ? `<span class="chip ok">${n} ${kind}${n > 1 ? "s" : ""} used</span>` : ""; }).join("")}
            ${((n) => (n ? `<span class="chip ok">${n} passage${n > 1 ? "s" : ""} behind thesis sentences</span>` : ""))(C.passages.filter((p) => p.key === r.key && p.used.sentence).length)}
            ${r.cited && S.bank && !verifiedKeys(S.bank).has(r.key) ? '<span class="chip">○ belum diverifikasi</span>' : ""}
            ${r.library === "mendeley" ? '<span class="chip warn">Mendeley only</span>' : ""}
          </div>
          <div class="cite-title">${escapeHtml(r.title)}${r.doi ? ` · <a href="https://doi.org/${encodeURI(r.doi)}" target="_blank" rel="noopener">doi:${escapeHtml(r.doi)}</a>` : ""}</div>
          <div class="actions">
            ${showButton(r.key)}
            ${pdfPassages(r.key).length
              ? `<button data-act="lib-pdf" class="lib-pdf" title="Buka PDF sumber di halaman kutipan; ${pdfPassages(r.key).length} kutipan dengan halaman PDF"><span class="pdf-btn" aria-hidden="true"></span> PDF sumber</button>`
              : S.journalPdfs?.[r.key]
                ? `<button data-act="lib-open-pdf" class="lib-pdf" title="Buka file PDF untuk membaca dan memblok kutipan"><span class="pdf-btn" aria-hidden="true"></span> ${escapeHtml(tr("openPdfBtn"))}</button>`
                : ""}
            ${r.library === "reviewed" ? '<button data-act="copy-cite">Copy #cite</button>' : ""}
            ${C.bank ? '<button data-act="add">Add quote</button>' : ""}
          </div>
          <div class="add-form hidden">
            <label>Page <input class="add-page" placeholder="12" size="6"></label>
            <textarea class="add-quote" placeholder="Paste the exact words from the PDF"></textarea>
            <div class="row"><button data-act="add-cancel">Cancel</button><span style="flex:1"></span><button data-act="add-save" class="primary" title="Saving ${onBranch}">Save quote</button></div>
          </div>
        </div>`).join("")}
    </div>`;
  $("ciFilter").value = C.filter;
  $("ciFilter").onchange = (e) => { C.filter = e.target.value; renderCites(); };
  if ($("ciAddJournal")) $("ciAddJournal").onclick = openJournalDialog;
  if ($("ciAutoMatch")) $("ciAutoMatch").onclick = runAutoMatchCitations;
  let t;
  $("ciQuery").oninput = (e) => {
    clearTimeout(t);
    t = setTimeout(() => { C.query = e.target.value; renderCites(); const q = $("ciQuery"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 200);
  };
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

$("cites").addEventListener("click", async (ev) => {
  const btn = ev.target.closest("button[data-act]");
  if (!btn) {
    // a click on a library entry (not on a link or its form) opens the same popup as its button
    const entry = !ev.target.closest("a, input, textarea, label, .add-form") && ev.target.closest(".lib-row");
    if (entry && !window.getSelection()?.toString()) showUses(entry.dataset.key);
    return;
  }
  if (btn.dataset.act === "uses") { showUses(btn.closest("[data-key]").dataset.key); return; }
  const C = S.cites;
  const prefix = C.bank?.page_prefix || "hlm.";
  const card = btn.closest(".cite-card");
  const row = btn.closest(".lib-row");
  const p = card && C.passages.find((x) => x.id === card.dataset.id);
  const act = btn.dataset.act;
  if (act === "pdf") { openSource(p.key, [p.passage], 0); return; }
  if (act === "lib-pdf") { openSource(row.dataset.key, pdfPassages(row.dataset.key), 0); return; }
  if (act === "lib-open-pdf") {
    const loc = S.journalPdfs?.[row.dataset.key];
    if (loc) openSource(row.dataset.key, [{ page: "1", quote: "", pdf: { ...loc, page: 1 }, _browseOnly: true }], 0);
    return;
  }
  if (act === "copy-quote") { await copyText(insertSnippet(p.key, p.passage, { prefix })); toast("Copied. Paste it after the sentence in the Typst source."); }
  if (act === "copy-para") {
    await copyText(insertSnippet(p.key, p.passage, { paraphrase: true, prefix }));
    toast(p.state === "REVIEWED" ? "Copied the reviewed paraphrase with its citation."
      : `Copied. It is still <i>${UNREVIEWED}</i>: read it against ${escapeHtml(prefix)} ${escapeHtml(p.passage.page)} before keeping it.`, 7000);
  }
  if (act === "copy-cite") { await copyText(`#cite(<${row.dataset.key}>)`); toast(`Copied <code>#cite(&lt;${escapeHtml(row.dataset.key)}&gt;)</code>.`); }
  if (act === "approve") {
    btn.disabled = true;
    try { await saveBank((text) => approvePassage(text, p.id), `Citation bank: mark paraphrase ${p.id} reviewed`, `- Farhan marked the paraphrase of \`${p.id}\` (${p.label}, ${prefix} ${p.passage.page}) as reviewed.`); }
    catch (e) { writeError(e); btn.disabled = false; }
  }
  const form = row?.querySelector(".add-form");
  if (act === "add") { form.classList.remove("hidden"); btn.classList.add("hidden"); form.querySelector(".add-page").focus(); }
  if (act === "add-cancel") { form.classList.add("hidden"); row.querySelector('[data-act="add"]').classList.remove("hidden"); }
  if (act === "add-save") {
    const key = row.dataset.key;
    const rec = S.csl.find((r) => r.id === key);
    const mendeley = rec ? null : (C.mendeley || []).find((m) => m.key === key);
    const label = C.rows.find((r) => r.key === key)?.label || key;
    const page = form.querySelector(".add-page").value;
    const quote = form.querySelector(".add-quote").value;
    btn.disabled = true;
    try {
      let id = null;
      await saveBank((text) => {
        const r = addPassage(text, { key, page, quote, rec, mendeley });
        if (r.duplicate) throw new Error(`That quotation is already stored as ${r.id}.`);
        id = r.id;
        return r.text;
      }, `Citation bank: add a quotation from ${label}, ${prefix} ${page.trim()}`, () => `- Farhan pasted a quotation from ${label} (\`${key}\`), ${prefix} ${page.trim()}, stored as \`${id}\`.\n- AI writes its paraphrase from this text only (\`/cite-bank\`).`);
    } catch (e) { writeError(e); btn.disabled = false; }
  }
});

// Read bank.json fresh from GitHub, apply one change, and commit it to a review/… branch.
async function saveBank(change, message, details) {
  const meta = await S.gh.fileMeta(BANK_PATH, S.ref);
  const next = await change(decodeBase64Utf8(meta.content));
  const prBody = [
    "Change made in the Citations view of Review Desk.",
    "",
    typeof details === "function" ? details() : details,
    `- Based on \`${S.ref}\` at ${short(S.commit)}`,
    "",
    "Check: `python3 thesis/references/citation_bank/citebank.py check`.",
  ].join("\n");
  await commitFile({ path: BANK_PATH, text: next, sha: meta.sha, message, branchName: "citations", prBody });
}

// ---------- visual editor toolbar & insert dialogs ----------

function applyEditResult(res) {
  const ta = $("edText");
  ta.value = res.text;
  syncHighlight();
  ta.focus();
  ta.setSelectionRange(res.selStart, res.selEnd);
  renderPreview();
}

$("edToolbar").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button");
  if (!btn || !S.editor) return;
  const ta = $("edText");
  const { selectionStart: a, selectionEnd: b, value: text } = ta;
  const fmt = btn.dataset.fmt;
  if (fmt === "bold") return applyEditResult(wrapSelection(text, a, b, "*", "*", "teks tebal"));
  if (fmt === "italic") return applyEditResult(wrapSelection(text, a, b, "#emph[", "]", "istilah asing"));
  if (fmt === "h2") return applyEditResult(prefixLines(text, a, b, "== ", "Judul Subbab"));
  if (fmt === "h3") return applyEditResult(prefixLines(text, a, b, "=== ", "Judul Sub-subbab"));
  if (fmt === "ul") return applyEditResult(prefixLines(text, a, b, "- ", "Poin pertama"));
  if (fmt === "ol") return applyEditResult(prefixLines(text, a, b, "+ ", "Item pertama"));
  const tool = btn.dataset.tool;
  S.insertTarget = { mode: "editor" };
  if (tool === "image") openImageDialog();
  else if (tool === "table") openTableDialog();
  else if (tool === "math") openMathDialog();
  else if (tool === "cite") openCiteDialog();
});

async function commitInsertedSnippet(snippet) {
  if (S.insertTarget?.mode === "inline-block" && S.insertTarget.block) {
    const blk = S.insertTarget.block;
    S.insertTarget = { mode: "editor" };
    await mutateFileBlock(blk.file, (text) => insertAfterLine(text, blk.endLine, snippet), `Insert block in ${partName(blk.file)}`);
    return;
  }
  const ta = $("edText");
  applyEditResult(insertAtCursor(ta.value, ta.selectionStart, ta.selectionEnd, snippet));
}

// 1. Image upload & insert dialog
let pendingImg = null;
function openImageDialog() {
  pendingImg = null;
  $("imgFile").value = "";
  $("imgCaption").value = "";
  $("imgSource").value = "";
  $("imgWidth").value = "75%";
  $("imgErr").textContent = "";
  $("imgPreviewWrap").classList.add("hidden");
  $("imgDlg").showModal();
}
$("imgCancel").onclick = () => $("imgDlg").close();
$("imgFile").onchange = () => {
  const f = $("imgFile").files?.[0];
  $("imgErr").textContent = "";
  if (!f) { pendingImg = null; $("imgPreviewWrap").classList.add("hidden"); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || "");
    const b64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : "";
    pendingImg = { filename: f.name, data: b64 };
    $("imgPreview").src = dataUrl;
    $("imgPreviewWrap").classList.remove("hidden");
  };
  reader.readAsDataURL(f);
};
$("imgInsert").onclick = async () => {
  if (!pendingImg) { $("imgErr").textContent = S.lang === "en" ? "Please choose an image file first." : "Pilih file gambar terlebih dahulu."; return; }
  if (!S.gh?.isLocal) { $("imgErr").textContent = S.lang === "en" ? "Image upload is available in Local Mode." : "Upload gambar langsung tersedia pada Mode Lokal."; return; }
  $("imgInsert").disabled = true;
  try {
    const res = await S.gh.uploadImage(pendingImg);
    const snippet = buildFigureTypst({
      relPath: res.rel_from_chapter,
      caption: $("imgCaption").value.trim() || pendingImg.filename,
      width: $("imgWidth").value,
      source: $("imgSource").value.trim(),
    });
    await commitInsertedSnippet(snippet);
    $("imgDlg").close();
    toast(`${S.lang === "en" ? "Image uploaded" : "Gambar diunggah"}: <code>${escapeHtml(res.filename)}</code>`);
  } catch (e) {
    $("imgErr").textContent = e.message;
  } finally {
    $("imgInsert").disabled = false;
  }
};

// 2. Visual Table grid builder dialog
let tabRows = [];
function renderTabGrid() {
  const tbl = $("tabGrid");
  tbl.innerHTML = tabRows.map((row, r) => `<tr>${row.map((cell, c) => `<td><input data-r="${r}" data-c="${c}" value="${escapeHtml(cell)}"></td>`).join("")}</tr>`).join("");
}
function openTableDialog() {
  tabRows = [
    ["No", "Parameter", "Nilai"],
    ["1", "", ""],
    ["2", "", ""],
  ];
  $("tabCaption").value = "";
  $("tabHeader").checked = true;
  renderTabGrid();
  $("tableDlg").showModal();
}
$("tabGrid").addEventListener("input", (ev) => {
  const inp = ev.target.closest("input");
  if (!inp) return;
  tabRows[Number(inp.dataset.r)][Number(inp.dataset.c)] = inp.value;
});
$("tabAddRow").onclick = () => { tabRows.push(Array(tabRows[0]?.length || 3).fill("")); renderTabGrid(); };
$("tabDelRow").onclick = () => { if (tabRows.length > 1) { tabRows.pop(); renderTabGrid(); } };
$("tabAddCol").onclick = () => { tabRows.forEach((r, i) => r.push(i === 0 ? `Kolom ${r.length + 1}` : "")); renderTabGrid(); };
$("tabDelCol").onclick = () => { if ((tabRows[0]?.length || 0) > 1) { tabRows.forEach((r) => r.pop()); renderTabGrid(); } };
$("tabCancel").onclick = () => $("tableDlg").close();
$("tabInsert").onclick = async () => {
  const snippet = buildTableTypst({ rows: tabRows, caption: $("tabCaption").value.trim() || "Judul Tabel", hasHeader: $("tabHeader").checked });
  $("tableDlg").close();
  await commitInsertedSnippet(snippet);
};

// 3. Visual Equation builder dialog
function updateMathPreview() {
  const expr = $("mathExpr").value.trim();
  const display = $("mathMode").value === "display";
  if (!expr) { $("mathPrev").innerHTML = '<span class="muted">…</span>'; return; }
  const raw = display ? `$ ${expr} $` : `$${expr}$`;
  $("mathPrev").innerHTML = renderInline(raw, { bib: new Map(), cited: new Set() });
}
function openMathDialog() {
  $("mathTemplates").innerHTML = MATH_TEMPLATES.map((tpl) => `<button type="button" data-expr="${escapeHtml(tpl.expr)}">${escapeHtml(tpl.label)}</button>`).join("");
  $("mathSymbols").innerHTML = MATH_SYMBOLS.map((sym) => `<button type="button" data-sym="${escapeHtml(sym.insert)}" title="${escapeHtml(sym.title)}">${escapeHtml(sym.label)}</button>`).join("");
  $("mathMode").value = "display";
  $("mathExpr").value = "";
  updateMathPreview();
  $("mathDlg").showModal();
  $("mathExpr").focus();
}
$("mathTemplates").onclick = (ev) => {
  const b = ev.target.closest("button[data-expr]");
  if (!b) return;
  $("mathExpr").value = b.dataset.expr;
  updateMathPreview();
};
$("mathSymbols").onclick = (ev) => {
  const b = ev.target.closest("button[data-sym]");
  if (!b) return;
  const ta = $("mathExpr");
  const r = insertAtCursor(ta.value, ta.selectionStart, ta.selectionEnd, b.dataset.sym);
  ta.value = r.text;
  ta.focus();
  ta.setSelectionRange(r.selStart, r.selEnd);
  updateMathPreview();
};
$("mathExpr").addEventListener("input", updateMathPreview);
$("mathMode").addEventListener("change", updateMathPreview);
$("mathCancel").onclick = () => $("mathDlg").close();
$("mathInsert").onclick = async () => {
  const snippet = buildEquationTypst({ expr: $("mathExpr").value, display: $("mathMode").value === "display" });
  if (!snippet) return;
  $("mathDlg").close();
  await commitInsertedSnippet(snippet);
};

// 4. Citation picker dialog
function renderCitePicker() {
  const q = $("citeSearch").value.trim().toLowerCase();
  const list = (S.csl || []).filter((r) => {
    if (!q) return true;
    const lbl = citeLabel(r).toLowerCase();
    return lbl.includes(q) || (r.title || "").toLowerCase().includes(q) || (r.id || "").toLowerCase().includes(q);
  }).slice(0, 40);
  $("citeResults").innerHTML = list.length
    ? list.map((r) => `<button type="button" class="cite-pick-item" data-id="${escapeHtml(r.id)}"><b>${escapeHtml(citeLabel(r))}</b><span class="ct-title">${escapeHtml(r.title || r.id)}</span></button>`).join("")
    : `<p class="muted">${escapeHtml(tr("citeEmpty"))}</p>`;
}
function openCiteDialog() {
  $("citeSearch").value = "";
  renderCitePicker();
  $("citeDlg").showModal();
  $("citeSearch").focus();
}
$("citeSearch").addEventListener("input", renderCitePicker);
$("citeCancel").onclick = () => $("citeDlg").close();
$("citeResults").onclick = (ev) => {
  const item = ev.target.closest("button[data-id]");
  if (!item) return;
  const key = item.dataset.id;
  if (S.insertTarget?.mode === "inline-cite" && S.inline) {
    insertCiteChipInline(key, S.insertTarget.range);
    S.insertTarget = { mode: "editor" };
    $("citeDlg").close();
    return;
  }
  const ta = $("edText");
  applyEditResult(insertAtCursor(ta.value, ta.selectionStart, ta.selectionEnd, `#cite(<${key}>)`));
  $("citeDlg").close();
};

// ---------- inline visual write mode (Approach B: Notion/Word-like on paper) ----------

function setWriteMode(on) {
  S.writeMode = !!on;
  document.body.classList.toggle("write-mode", S.writeMode);
  $("writeModeBtn").classList.toggle("on", S.writeMode);
  $("writeModeBtn").textContent = S.writeMode ? tr("writeModeOn") : tr("writeModeBtn");
  $("writeBanner").classList.toggle("hidden", !S.writeMode);
  $("selbar").classList.add("hidden");
  closeBlockMenu();
  if (S.writeMode && S.view !== "read") setView("read");
  if (!S.writeMode && S.inline) finishInlineEdit(true);
}
$("writeModeBtn").onclick = () => setWriteMode(!S.writeMode);

async function mutateFileBlock(file, transform, message) {
  const anchor = readingAnchor();
  const meta = await S.gh.fileMeta(file, S.ref);
  const current = meta.content ? decodeBase64Utf8(meta.content) : await S.gh.fileText(file, S.ref);
  const next = transform(current);
  if (next === current) return false;
  await commitFile({ path: file, text: next, sha: meta.sha, message, branchName: partLabel(file) || "edit", prBody: message });
  restoreAnchor(anchor);
  return true;
}

function insertCiteChipInline(key, savedRange) {
  if (!S.inline) return;
  const ed = S.inline.editEl;
  ed.focus();
  const rec = (S.csl || []).find((r) => r.id === key);
  const label = rec ? citeLabel(rec) : key;
  const chip = document.createElement("span");
  chip.className = "v-cite";
  chip.dataset.cite = key;
  chip.contentEditable = "false";
  chip.innerHTML = `(${escapeHtml(label)})<button type="button" class="v-cite-x" tabindex="-1" title="×">×</button>`;
  const space = document.createTextNode(" ");
  const sel = window.getSelection();
  if (savedRange && ed.contains(savedRange.commonAncestorContainer)) {
    sel.removeAllRanges();
    sel.addRange(savedRange);
    savedRange.deleteContents();
    savedRange.insertNode(space);
    savedRange.insertNode(chip);
    savedRange.setStartAfter(space);
    savedRange.collapse(true);
  } else {
    ed.appendChild(document.createTextNode(" "));
    ed.appendChild(chip);
    ed.appendChild(space);
  }
}

function startInlineEdit(blkEl, block, selectAll = false) {
  closeBlockMenu();
  const fileText = S.files.get(block.file) || "";
  const raw = sliceLines(fileText, block.startLine, block.endLine);
  const kind = classifyBlock(block, raw);
  if (!["paragraph", "heading", "placeholder"].includes(kind)) return;

  const bibMap = new Map((S.csl || []).map((r) => [r.id, r]));
  let headingPrefix = "";
  let initialHtml = "";
  if (kind === "placeholder") {
    initialHtml = "";
  } else if (kind === "heading") {
    const hp = extractHeadingParts(raw);
    headingPrefix = hp ? `${hp.hashes} ` : "== ";
    initialHtml = hp ? typstInlineToVisualHtml(hp.text, bibMap) : "";
  } else {
    initialHtml = typstInlineToVisualHtml(raw, bibMap);
  }

  const originalHtml = blkEl.innerHTML;
  blkEl.classList.add("v-editing");

  const bar = document.createElement("div");
  bar.className = "v-bar";
  bar.innerHTML = `
    ${kind === "heading" ? "" : `<button type="button" data-vact="bold" title="${escapeHtml(tr("tbBold"))}"><b>B</b></button><button type="button" data-vact="italic" title="${escapeHtml(tr("tbItalic"))}"><i>I</i></button><button type="button" data-vact="cite">❝ ${escapeHtml(tr("tbCite"))}</button><span class="v-sep"></span>`}
    <span class="v-spacer"></span>
    <button type="button" data-vact="code">${escapeHtml(tr("vCode"))}</button>
    <button type="button" data-vact="cancel">${escapeHtml(tr("vCancel"))}</button>
    <button type="button" data-vact="save" class="primary">${escapeHtml(tr("vSave"))}</button>
  `;

  const ed = document.createElement("div");
  ed.className = "v-editable";
  ed.contentEditable = "true";
  ed.dataset.ph = tr("vPlaceholderPh");
  ed.innerHTML = initialHtml;

  blkEl.innerHTML = "";
  blkEl.appendChild(bar);
  blkEl.appendChild(ed);

  S.inline = { block, el: blkEl, kind, raw, headingPrefix, originalHtml, editEl: ed, barEl: bar };

  bar.addEventListener("mousedown", (ev) => {
    // Keep selection inside contenteditable when clicking B / I / Cite
    if (ev.target.closest("button[data-vact='bold'], button[data-vact='italic'], button[data-vact='cite']")) ev.preventDefault();
  });
  bar.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button[data-vact]");
    if (!b) return;
    ev.stopPropagation();
    const act = b.dataset.vact;
    if (act === "bold") { document.execCommand("bold"); ed.focus(); }
    else if (act === "italic") { document.execCommand("italic"); ed.focus(); }
    else if (act === "cite") {
      const sel = window.getSelection();
      const range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
      S.insertTarget = { mode: "inline-cite", range };
      openCiteDialog();
    } else if (act === "code") {
      const target = S.inline.block;
      cancelInlineEdit();
      openEditor(target.file, target.startLine);
    } else if (act === "cancel") cancelInlineEdit();
    else if (act === "save") await finishInlineEdit(true);
  });

  ed.addEventListener("keydown", async (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
      ev.preventDefault();
      await finishInlineEdit(true);
    } else if (ev.key === "Escape") {
      ev.preventDefault();
      cancelInlineEdit();
    } else if (ev.key === "Enter" && kind === "heading") {
      ev.preventDefault();
      const targetFile = block.file;
      const afterLine = block.endLine;
      await finishInlineEdit(true);
      await addBlockAndEdit(targetFile, afterLine, "#placeholder()", false);
    }
  });

  ed.focus();
  if (selectAll && ed.firstChild) {
    const range = document.createRange();
    range.selectNodeContents(ed);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
}

function cancelInlineEdit() {
  if (!S.inline) return;
  const { el, originalHtml } = S.inline;
  el.classList.remove("v-editing");
  el.innerHTML = originalHtml;
  S.inline = null;
}

async function finishInlineEdit(save = true) {
  if (!S.inline) return;
  const cur = S.inline;
  if (!save) { cancelInlineEdit(); return; }
  const serialized = visualNodesToTypst(cur.editEl);
  let nextBlock = serialized;
  if (cur.kind === "heading") {
    const single = serialized.replace(/\n+/g, " ").trim();
    nextBlock = single ? `${cur.headingPrefix}${single}` : cur.raw;
  } else if (!serialized && cur.kind === "placeholder") {
    cancelInlineEdit();
    return;
  }
  S.inline = null;
  if (nextBlock === cur.raw.trim()) {
    cur.el.classList.remove("v-editing");
    cur.el.innerHTML = cur.originalHtml;
    return;
  }
  try {
    await mutateFileBlock(cur.block.file, (text) => spliceFileLines(text, cur.block.startLine, cur.block.endLine, nextBlock), `Edit ${partName(cur.block.file)}`);
    toast(tr("vSavedToast"), 3000);
  } catch (e) {
    writeError(e);
  }
}

async function addBlockAndEdit(file, afterLine, snippet, selectAll = false) {
  await mutateFileBlock(file, (text) => insertAfterLine(text, afterLine, snippet), `Add block in ${partName(file)}`);
  const created = S.result.blocks.find((b) => b.file === file && b.startLine > afterLine);
  if (created && $(created.id)) {
    startInlineEdit($(created.id), created, selectAll);
  }
}

// Notion-style "+" block inserter menu
let menuBlock = null;
function openBlockMenu(anchorEl, block) {
  menuBlock = block;
  const menu = $("blkMenu");
  menu.classList.remove("hidden");
  const r = anchorEl.getBoundingClientRect();
  const top = Math.min(window.innerHeight - menu.offsetHeight - 12, Math.max(54, r.bottom + 4));
  const left = Math.min(window.innerWidth - menu.offsetWidth - 12, Math.max(12, r.left));
  menu.style.top = `${top}px`;
  menu.style.left = `${left}px`;
}
function closeBlockMenu() {
  $("blkMenu").classList.add("hidden");
  menuBlock = null;
}
document.addEventListener("click", (ev) => {
  if (!$("blkMenu").classList.contains("hidden") && !ev.target.closest("#blkMenu, .add-blk-btn")) closeBlockMenu();
  if (!$("projMenu").classList.contains("hidden") && !ev.target.closest("#projMenu, #projBtn")) $("projMenu").classList.add("hidden");
});
$("blkMenu").addEventListener("click", async (ev) => {
  const b = ev.target.closest("button[data-bm]");
  if (!b || !menuBlock) return;
  const target = menuBlock;
  closeBlockMenu();
  if (S.inline) await finishInlineEdit(true);
  const act = b.dataset.bm;
  if (act === "para") return addBlockAndEdit(target.file, target.endLine, "#placeholder()", false);
  if (act === "h2") return addBlockAndEdit(target.file, target.endLine, "== Judul Subbab Baru", true);
  if (act === "h3") return addBlockAndEdit(target.file, target.endLine, "=== Judul Sub-subbab Baru", true);
  if (act === "image") { S.insertTarget = { mode: "inline-block", block: target }; return openImageDialog(); }
  if (act === "table") { S.insertTarget = { mode: "inline-block", block: target }; return openTableDialog(); }
  if (act === "math") { S.insertTarget = { mode: "inline-block", block: target }; return openMathDialog(); }
  if (act === "code") return openEditor(target.file, target.startLine);
  if (act === "delete") {
    const raw = sliceLines(S.files.get(target.file) || "", target.startLine, target.endLine).trim();
    if (raw !== "#placeholder()" && !confirm(tr("vDeleteConfirm"))) return;
    await mutateFileBlock(target.file, (text) => spliceFileLines(text, target.startLine, target.endLine, ""), `Delete block in ${partName(target.file)}`);
    toast(tr("vDeletedToast"), 3000);
  }
});

// ---------- Priority 2: PDF highlight-to-save quote, Journal PDF upload, Auto-Match, Identity, DOCX ----------

async function loadJournalPdfMap() {
  if (!S.gh?.isLocal) { S.journalPdfs = {}; return; }
  try {
    const res = await S.gh.journalPdfs();
    S.journalPdfs = res.pdfs || {};
  } catch { S.journalPdfs = {}; }
}

// Capture text selection inside the PDF viewer text layer
function capturePdfSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed) return;
  if (!$("pdfView").contains(sel.anchorNode) && !$("pdfView").contains(sel.focusNode)) return;
  const text = sel.toString().replace(/\s+/g, " ").trim();
  if (text.length < 8) return;
  SRC.selectedText = text;
  const preview = text.length > 110 ? text.slice(0, 109) + "…" : text;
  $("pdfSelText").textContent = `Hlm. ${SRC.page}: “${preview}”`;
  $("pdfSelText").className = "";
  $("pdfSaveNewQuote").classList.remove("hidden");
  const cur = SRC.list[SRC.i];
  $("pdfReplaceQuote").classList.toggle("hidden", !cur || !!cur._browseOnly || !cur.id);
}
$("pdfView").addEventListener("mouseup", capturePdfSelection);
$("pdfView").addEventListener("keyup", capturePdfSelection);

async function saveSelectedPdfQuote(replaceExisting = false) {
  if (!SRC.selectedText) return;
  const cur = SRC.list[SRC.i];
  const key = SRC.key;
  const rec = (S.csl || []).find((r) => r.id === key);
  const pdf = cur?.pdf ? { root: cur.pdf.root, path: cur.pdf.path, page: SRC.page } : (S.journalPdfs?.[key] ? { ...S.journalPdfs[key], page: SRC.page } : null);
  const quote = SRC.selectedText;
  const btn = replaceExisting ? $("pdfReplaceQuote") : $("pdfSaveNewQuote");
  btn.disabled = true;
  try {
    let savedId = null;
    await saveBank((bankText) => {
      const r = savePdfPassage(bankText, {
        key,
        page: String(SRC.page),
        quote,
        rec,
        pdf,
        replaceId: replaceExisting ? cur?.id : null,
      });
      if (r.duplicate) throw new Error(S.lang === "en" ? "This exact quote is already saved." : "Kutipan yang sama persis sudah tersimpan.");
      savedId = r.id;
      return r.text;
    }, `Save PDF quotation for ${key} p.${SRC.page}`, `- Selected directly in PDF viewer (p.${SRC.page}).`);
    // Refresh SRC list from updated S.bank and re-render current page with yellow highlight
    const updatedList = pdfPassages(key);
    const idx = Math.max(0, updatedList.findIndex((p) => p.id === savedId));
    if (updatedList.length) {
      SRC.list = updatedList;
      SRC.i = idx;
      $("pdfTitle").textContent = `${S.bank?.sources?.[key]?.label || key}, ${S.bank?.page_prefix || "hlm."} ${updatedList[idx].page}`;
      $("pdfQuote").textContent = updatedList[idx].quote;
      $("pdfOther").innerHTML = updatedList.length > 1 ? updatedList.map((x, j) => `<button data-j="${j}" class="${j === idx ? "primary" : ""}">${escapeHtml(x.page)}</button>`).join("") : "";
      await showSourcePage(SRC.page, false);
    }
    toast(S.lang === "en" ? `Saved quotation (p. ${SRC.page}).` : `Kutipan tersimpan (hlm. ${SRC.page}).`);
  } catch (e) {
    toast(escapeHtml(e.message), 6000);
  } finally {
    btn.disabled = false;
  }
}
$("pdfSaveNewQuote").onclick = () => saveSelectedPdfQuote(false);
$("pdfReplaceQuote").onclick = () => saveSelectedPdfQuote(true);

// Project Popover Menu (Identity, DOCX Import, Add Journal PDF, Auto-Match)
$("projBtn").onclick = (ev) => {
  ev.stopPropagation();
  const menu = $("projMenu");
  if (!menu.classList.contains("hidden")) { menu.classList.add("hidden"); return; }
  menu.classList.remove("hidden");
  const r = $("projBtn").getBoundingClientRect();
  menu.style.top = `${r.bottom + 4}px`;
  menu.style.left = `${Math.min(window.innerWidth - menu.offsetWidth - 12, Math.max(12, r.left))}px`;
};
$("projMenu").addEventListener("click", (ev) => {
  const b = ev.target.closest("button[data-pm]");
  if (!b) return;
  $("projMenu").classList.add("hidden");
  const act = b.dataset.pm;
  if (act === "identity") openIdentityDialog();
  else if (act === "docx") openDocxDialog();
  else if (act === "journal") openJournalDialog();
  else if (act === "automatch") runAutoMatchCitations();
});

// 1. Add Journal PDF Dialog
let pendingJournalPdf = null;
function openJournalDialog() {
  pendingJournalPdf = null;
  $("jFile").value = "";
  $("jInspectStatus").textContent = "";
  $("jTitle").value = "";
  $("jAuthors").value = "";
  $("jYear").value = "";
  $("jContainer").value = "";
  $("jDoi").value = "";
  $("jKey").value = "";
  $("jErr").textContent = "";
  $("journalDlg").showModal();
}
$("jCancel").onclick = () => $("journalDlg").close();
$("jFile").onchange = () => {
  const f = $("jFile").files?.[0];
  $("jErr").textContent = "";
  if (!f) { pendingJournalPdf = null; return; }
  $("jInspectStatus").textContent = S.lang === "en" ? "Reading PDF metadata…" : "Membaca metadata PDF…";
  const reader = new FileReader();
  reader.onload = async () => {
    const dataUrl = String(reader.result || "");
    const b64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : "";
    pendingJournalPdf = { filename: f.name, data: b64 };
    try {
      const meta = await S.gh.inspectPdf(pendingJournalPdf);
      $("jTitle").value = meta.title || "";
      $("jAuthors").value = meta.authors || "";
      $("jYear").value = meta.year || "";
      $("jContainer").value = meta.container || "";
      $("jDoi").value = meta.doi || "";
      $("jKey").value = meta.key || "";
      $("jInspectStatus").textContent = `${meta.pages || "?"} ${S.lang === "en" ? "pages detected. Verify fields below before saving." : "halaman terdeteksi. Periksa data di bawah sebelum disimpan."}`;
    } catch (e) {
      $("jInspectStatus").textContent = "";
      $("jErr").textContent = e.message;
    }
  };
  reader.readAsDataURL(f);
};
$("jSave").onclick = async () => {
  if (!pendingJournalPdf) { $("jErr").textContent = S.lang === "en" ? "Choose a PDF file first." : "Pilih file PDF terlebih dahulu."; return; }
  $("jSave").disabled = true;
  $("jErr").textContent = "";
  try {
    const res = await S.gh.addJournalPdf({
      ...pendingJournalPdf,
      title: $("jTitle").value.trim(),
      authors: $("jAuthors").value.trim(),
      year: $("jYear").value.trim(),
      container: $("jContainer").value.trim(),
      doi: $("jDoi").value.trim(),
      key: $("jKey").value.trim(),
    });
    $("journalDlg").close();
    await loadJournalPdfMap();
    S.gh.etags?.clear();
    await loadRef("local");
    toast(`${S.lang === "en" ? "Journal added" : "Jurnal ditambahkan"}: <b>${escapeHtml(res.label)}</b>`, 6000);
    // Open immediately in PDF viewer so user can highlight & capture quotes right away
    openSource(res.key, [{ page: "1", quote: "", pdf: res.pdf, _browseOnly: true }], 0);
  } catch (e) {
    $("jErr").textContent = e.message;
  } finally {
    $("jSave").disabled = false;
  }
};

// 2. Auto-Match Citations from PDFs
async function runAutoMatchCitations() {
  if (!S.gh?.isLocal) return;
  toast(S.lang === "en" ? "Matching thesis citations against local journal PDFs…" : "Sedang mencocokkan sitasi naskah dengan PDF jurnal lokal…", 10000);
  try {
    const res = await S.gh.autoMatchCitations();
    await loadJournalPdfMap();
    S.gh.etags?.clear();
    await loadRef("local");
    toast(S.lang === "en"
      ? `Auto-match done: +${res.added_passages} new quote(s) across ${res.matched_sources} source(s) (${res.total_sources} total).`
      : `Selesai mencocokkan PDF: +${res.added_passages} kutipan baru dari ${res.matched_sources} jurnal (total ${res.total_sources} sumber).`, 7000);
  } catch (e) {
    toast(escapeHtml(e.message), 8000);
  }
}

// 3. Thesis Identity (Cover Page / sampul.typ) Dialog
let pendingLogoPath = "";
async function openIdentityDialog() {
  $("idErr").textContent = "";
  $("idLogoFile").value = "";
  try {
    const id = await S.gh.getIdentity();
    $("idTitle").value = id.title || "";
    $("idAuthor").value = id.author || "";
    $("idNim").value = id.nim || "";
    $("idDegree").value = id.degree || "";
    $("idProgram").value = id.program || "";
    $("idFaculty").value = id.faculty || "";
    $("idUniv").value = id.university || "";
    $("idYear").value = id.year || "";
    pendingLogoPath = id.logo || "";
    $("idLogoStatus").textContent = pendingLogoPath ? `Logo aktif: ${pendingLogoPath}` : "";
    $("identityDlg").showModal();
  } catch (e) {
    toast(escapeHtml(e.message), 6000);
  }
}
$("idCancel").onclick = () => $("identityDlg").close();
$("idLogoFile").onchange = () => {
  const f = $("idLogoFile").files?.[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = async () => {
    const dataUrl = String(reader.result || "");
    const b64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : "";
    try {
      const up = await S.gh.uploadImage({ filename: f.name, data: b64 });
      pendingLogoPath = up.rel_from_chapter;
      $("idLogoStatus").textContent = `Logo diunggah: ${up.filename}`;
    } catch (e) {
      $("idErr").textContent = e.message;
    }
  };
  reader.readAsDataURL(f);
};
$("idSave").onclick = async () => {
  $("idSave").disabled = true;
  $("idErr").textContent = "";
  try {
    await S.gh.saveIdentity({
      title: $("idTitle").value.trim(),
      author: $("idAuthor").value.trim(),
      nim: $("idNim").value.trim(),
      degree: $("idDegree").value.trim(),
      program: $("idProgram").value.trim(),
      faculty: $("idFaculty").value.trim(),
      university: $("idUniv").value.trim(),
      year: $("idYear").value.trim(),
      logo: pendingLogoPath,
    });
    $("identityDlg").close();
    S.gh.etags?.clear();
    await loadRef("local");
    toast(S.lang === "en" ? "Cover page updated." : "Identitas & halaman sampul diperbarui.");
  } catch (e) {
    $("idErr").textContent = e.message;
  } finally {
    $("idSave").disabled = false;
  }
};

// 4. Word (.docx) Chapter Importer Dialog
let pendingDocx = null;
function openDocxDialog() {
  pendingDocx = null;
  $("docxFile").value = "";
  $("docxErr").textContent = "";
  const opts = [];
  for (const c of S.lock?.chapters || []) {
    opts.push({ value: `thesis/typst/${c.file}`, label: `BAB ${c.number} — ${c.heading}` });
  }
  $("docxChapter").innerHTML = opts.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join("");
  $("docxDlg").showModal();
}
$("docxCancel").onclick = () => $("docxDlg").close();
$("docxFile").onchange = () => {
  const f = $("docxFile").files?.[0];
  $("docxErr").textContent = "";
  if (!f) { pendingDocx = null; return; }
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || "");
    pendingDocx = { filename: f.name, data: dataUrl.includes(",") ? dataUrl.split(",")[1] : "" };
  };
  reader.readAsDataURL(f);
};
$("docxImport").onclick = async () => {
  if (!pendingDocx) { $("docxErr").textContent = S.lang === "en" ? "Choose a .docx file first." : "Pilih file Word (.docx) terlebih dahulu."; return; }
  $("docxImport").disabled = true;
  $("docxErr").textContent = "";
  try {
    const res = await S.gh.importDocx({ chapter: $("docxChapter").value, data: pendingDocx.data });
    $("docxDlg").close();
    S.gh.etags?.clear();
    await loadRef("local");
    toast(S.lang === "en"
      ? `Imported ${res.paragraphs} paragraphs, ${res.images} images, ${res.tables} tables into ${res.chapter}.`
      : `Berhasil mengimpor ${res.paragraphs} paragraf, ${res.images} gambar, ${res.tables} tabel ke ${res.chapter}.`, 7000);
  } catch (e) {
    $("docxErr").textContent = e.message;
  } finally {
    $("docxImport").disabled = false;
  }
};

// ---------- start ----------

applyLang();
window.addEventListener("beforeunload", (e) => { if ((S.editor && $("edText").value !== S.editor.original) || S.inline) e.preventDefault(); });
connect();

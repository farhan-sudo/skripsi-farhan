// Local-first backend client for Review Desk.
// Implements the same interface as lib/github.js so Read, Edit, Marks, Citations and Pages
// work directly against scripts/review_server.py with zero GitHub token or internet needed.

export class LocalClient {
  constructor({ baseUrl = "", fetchImpl } = {}) {
    this.isLocal = true;
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.fetch = fetchImpl || ((...a) => fetch(...a));
    this.etags = new Map();
    this._lastState = null;
  }

  async request(method, path, { body, raw } = {}) {
    const res = await this.fetch(`${this.baseUrl}${path}`, {
      method,
      cache: "no-store",
      headers: body !== undefined ? { "Content-Type": "application/json" } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let detail = "";
      try {
        const j = await res.json();
        detail = j.error || j.message || "";
      } catch { /* not JSON */ }
      const err = new Error(detail || `Local API ${method} ${path} failed: ${res.status}`);
      err.status = res.status;
      throw err;
    }
    if (raw === "text") return res.text();
    if (raw === "bytes") return res.arrayBuffer();
    if (res.status === 204) return null;
    return res.json();
  }

  repoPath(rest) { return rest; }

  async repoInfo() {
    this.info = await this.request("GET", "/api/info");
    return this.info;
  }

  async listBranches() {
    return [{ name: "local" }];
  }

  async state() {
    const st = await this.request("GET", "/api/state");
    this._lastState = st;
    return st;
  }

  async branchSha() {
    return (await this.state()).sha;
  }

  // Matches GitHub.changed() contract for pollBranch / pollMarks / pollBuild.
  async changed(key) {
    const st = await this.state();
    const val = key.startsWith("marks:") ? st.marks_sha
      : key.startsWith("build:") ? st.build_sha
      : st.sha;
    const prev = this.etags.get(key);
    this.etags.set(key, val);
    if (prev !== undefined && prev === val) return { same: true };
    if (key.startsWith("ref:")) return { same: false, data: { object: { sha: st.sha } } };
    return { same: false, data: st };
  }

  fileText(path) {
    return this.request("GET", `/api/file?path=${encodeURIComponent(path)}`, { raw: "text" });
  }

  fileBytes(path) {
    return this.request("GET", `/api/file?path=${encodeURIComponent(path)}`, { raw: "bytes" });
  }

  fileMeta(path) {
    return this.request("GET", `/api/file-meta?path=${encodeURIComponent(path)}`);
  }

  putFile({ path, text, sha }) {
    return this.request("PUT", "/api/file", { body: { path, text, sha } });
  }

  listIssues(label, state = "open") {
    return this.request("GET", `/api/marks?label=${encodeURIComponent(label || "")}&state=${encodeURIComponent(state)}`);
  }

  async ensureLabels() { return null; }

  createIssue({ title, body, labels }) {
    return this.request("POST", "/api/marks", { body: { title, body, labels } });
  }

  addLabels(number, labels) {
    return this.request("POST", `/api/marks/${number}/labels`, { body: { labels } });
  }

  comment(number, body) {
    return this.request("POST", `/api/marks/${number}/comments`, { body: { body } });
  }

  closeIssue(number, reason = "completed") {
    return this.request("PATCH", `/api/marks/${number}`, { body: { state: "closed", state_reason: reason } });
  }

  async createBranch() { return null; }
  async createPull() { return null; }
  async notifyInbox() { return true; }

  buildPdf() {
    return this.request("POST", "/api/build-pdf");
  }

  uploadImage({ filename, data }) {
    return this.request("POST", "/api/upload-image", { body: { filename, data } });
  }

  pdfDownloadUrl(filename = "skripsi.pdf") {
    return `${this.baseUrl}/api/file?path=${encodeURIComponent("local/thesis.pdf")}&download=1&filename=${encodeURIComponent(filename)}`;
  }

  journalPdfs() {
    return this.request("GET", "/api/journals");
  }

  inspectPdf({ filename, data }) {
    return this.request("POST", "/api/pdf-inspect", { body: { filename, data } });
  }

  addJournalPdf(payload) {
    return this.request("POST", "/api/journals", { body: payload });
  }

  autoMatchCitations() {
    return this.request("POST", "/api/auto-match-citations");
  }

  getIdentity() {
    return this.request("GET", "/api/identity");
  }

  saveIdentity(payload) {
    return this.request("PUT", "/api/identity", { body: payload });
  }

  importDocx(payload) {
    return this.request("POST", "/api/import-docx", { body: payload });
  }
}

// Minimal GitHub REST client for the Review Desk. Runs in the browser with the
// owner's fine-grained token; nothing passes through any other server.

const API = "https://api.github.com";

export function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

export function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

const INBOX_LABEL = "review-inbox";
const INBOX_FILE = "apps/review-desk/INBOX.md";
const INBOX_TEXT = "Review Desk inbox. Each click in the Review Desk (Accept, Dismiss, Mark resolved, new agent-ready mark) posts one comment here so Claude's watching session wakes at once. Never merge this pull request.";

export class GitHub {
  constructor({ token, owner, repo, fetchImpl }) {
    this.token = token;
    this.owner = owner;
    this.repo = repo;
    this.fetch = fetchImpl || ((...a) => fetch(...a));
  }

  async request(method, path, { body, accept, raw } = {}) {
    const url = path.startsWith("http") ? path : `${API}${path}`;
    const res = await this.fetch(url, {
      method,
      ...(method === "GET" ? { cache: "no-store" } : {}),
      headers: {
        Accept: accept || "application/vnd.github+json",
        Authorization: `Bearer ${this.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let detail = "";
      try { detail = (await res.json()).message || ""; } catch { /* not JSON */ }
      const err = new Error(`GitHub ${method} ${path.replace(API, "")} failed: ${res.status} ${detail}`.trim());
      err.status = res.status;
      throw err;
    }
    if (raw === "text") return res.text();
    if (raw === "bytes") return res.arrayBuffer();
    if (res.status === 204) return null;
    return res.json();
  }

  // Cheap change check for polling. Sends the last ETag, so GitHub answers 304 (which does not
  // count against the rate limit) when nothing changed. "no-store" keeps the browser's own
  // 60-second cache from hiding a change. Returns { same: true } or { same: false, data }.
  async changed(key, path) {
    this.etags = this.etags || new Map();
    const etag = this.etags.get(key);
    const res = await this.fetch(`${API}${path}`, {
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${this.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(etag ? { "If-None-Match": etag } : {}),
      },
    });
    if (res.status === 304) return { same: true };
    if (!res.ok) throw new Error(`GitHub GET ${path} failed: ${res.status}`);
    const tag = res.headers.get("ETag");
    if (tag) this.etags.set(key, tag);
    return { same: false, data: await res.json() };
  }

  repoPath(rest) { return `/repos/${this.owner}/${this.repo}${rest}`; }

  user() { return this.request("GET", "/user"); }
  repoInfo() { return this.request("GET", this.repoPath("")); }

  async branchSha(branch) {
    const ref = await this.request("GET", this.repoPath(`/git/ref/heads/${encodePath(branch)}`));
    return ref.object.sha;
  }

  listBranches() { return this.request("GET", this.repoPath("/branches?per_page=100")); }

  fileText(path, ref) {
    return this.request("GET", this.repoPath(`/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`), { accept: "application/vnd.github.raw+json", raw: "text" });
  }

  fileBytes(path, ref) {
    return this.request("GET", this.repoPath(`/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`), { accept: "application/vnd.github.raw+json", raw: "bytes" });
  }

  fileMeta(path, ref) {
    return this.request("GET", this.repoPath(`/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`));
  }

  async listIssues(label, state = "open") {
    const out = [];
    for (let page = 1; page < 20; page++) {
      const batch = await this.request("GET", this.repoPath(`/issues?labels=${encodeURIComponent(label)}&state=${state}&per_page=100&page=${page}`));
      out.push(...batch.filter((i) => !i.pull_request));
      if (batch.length < 100) break;
    }
    return out;
  }

  async ensureLabels(labels) {
    const existing = new Set();
    for (let page = 1; page < 10; page++) {
      const batch = await this.request("GET", this.repoPath(`/labels?per_page=100&page=${page}`));
      batch.forEach((l) => existing.add(l.name));
      if (batch.length < 100) break;
    }
    for (const l of labels) {
      if (existing.has(l.name)) continue;
      try { await this.request("POST", this.repoPath("/labels"), { body: l }); } catch (e) { if (e.status !== 422) throw e; }
    }
  }

  createIssue({ title, body, labels }) {
    return this.request("POST", this.repoPath("/issues"), { body: { title, body, labels } });
  }

  addLabels(number, labels) {
    return this.request("POST", this.repoPath(`/issues/${number}/labels`), { body: { labels } });
  }

  comment(number, body) {
    return this.request("POST", this.repoPath(`/issues/${number}/comments`), { body: { body } });
  }

  // reason "completed" (resolved) or "not_planned" (dismissed: the thesis checks skip it from then on)
  closeIssue(number, reason = "completed") {
    return this.request("PATCH", this.repoPath(`/issues/${number}`), { body: { state: "closed", state_reason: reason } });
  }

  createBranch(name, sha) {
    return this.request("POST", this.repoPath("/git/refs"), { body: { ref: `refs/heads/${name}`, sha } });
  }

  putFile({ path, text, message, branch, sha }) {
    return this.request("PUT", this.repoPath(`/contents/${encodePath(path)}`), {
      body: { message, content: utf8ToBase64(text), branch, sha },
    });
  }

  // The inbox is one never-merged draft pull request. Claude's session watches it, so a comment
  // posted here reaches Claude at once (issues cannot be watched). Found by its label, else created.
  async inboxPull() {
    if (this._inbox) return this._inbox;
    const open = await this.request("GET", this.repoPath("/pulls?state=open&per_page=100"));
    let pr = open.find((p) => p.labels?.some((l) => l.name === INBOX_LABEL));
    if (!pr) {
      const base = (await this.request("GET", this.repoPath(""))).default_branch;
      const head = "review/inbox";
      try { await this.createBranch(head, await this.branchSha(base)); } catch (e) { if (e.status !== 422) throw e; }
      try { await this.putFile({ path: INBOX_FILE, text: INBOX_TEXT, message: "Review inbox", branch: head }); } catch (e) { if (e.status !== 422) throw e; }
      pr = await this.createPull({ title: "Review Desk inbox (do not merge)", body: INBOX_TEXT, head, base, draft: true });
      await this.ensureLabels([{ name: INBOX_LABEL, color: "BFD4F2", description: "Review Desk clicks for Claude" }]);
      await this.addLabels(pr.number, [INBOX_LABEL]);
    }
    return (this._inbox = pr);
  }

  // Best effort: a failed ping never fails the click that caused it.
  async notifyInbox(text) {
    try { await this.comment((await this.inboxPull()).number, text); return true; } catch { return false; }
  }

  createPull({ title, body, head, base, draft = false }) {
    return this.request("POST", this.repoPath("/pulls"), { body: { title, body, head, base, draft } });
  }
}

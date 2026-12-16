// Tests for apps/review-desk/lib/local.js
import test from "node:test";
import assert from "node:assert/strict";
import { LocalClient } from "../lib/local.js";

test("LocalClient reads, writes, tracks marks and detects state changes", async () => {
  const calls = [];
  let stateSeq = 0;
  const states = [
    { sha: "aaa", marks_sha: "m1", build_sha: "b1" },
    { sha: "aaa", marks_sha: "m1", build_sha: "b1" },
    { sha: "bbb", marks_sha: "m2", build_sha: "b1" },
  ];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, method: init.method || "GET", body: init.body ? JSON.parse(init.body) : undefined });
    if (url === "/api/info") return { ok: true, status: 200, json: async () => ({ mode: "local", default_branch: "local", typst_available: true }) };
    if (url === "/api/state") {
      const s = states[Math.min(stateSeq++, states.length - 1)];
      return { ok: true, status: 200, json: async () => s };
    }
    if (url.startsWith("/api/file?path=")) return { ok: true, status: 200, text: async () => "= BAB I\n" };
    if (url === "/api/file" && init.method === "PUT") return { ok: true, status: 200, json: async () => ({ content: { sha: "newsha" } }) };
    if (url === "/api/marks" && init.method === "POST") return { ok: true, status: 201, json: async () => ({ number: 1, state: "open" }) };
    if (url === "/api/build-pdf" && init.method === "POST") return { ok: true, status: 200, json: async () => ({ branch: "local", verify: "PASSED" }) };
    return { ok: false, status: 404, json: async () => ({ message: "not found" }) };
  };

  const client = new LocalClient({ fetchImpl });
  assert.equal(client.isLocal, true);
  assert.equal((await client.repoInfo()).mode, "local");
  assert.deepEqual(await client.listBranches(), [{ name: "local" }]);
  assert.equal(await client.fileText("thesis/typst/chapters/bab-1.typ"), "= BAB I\n");

  const r1 = await client.changed("ref:local");
  assert.equal(r1.same, false);
  assert.equal(r1.data.object.sha, "aaa");

  const r2 = await client.changed("ref:local");
  assert.equal(r2.same, true);

  const r3 = await client.changed("ref:local");
  assert.equal(r3.same, false);
  assert.equal(r3.data.object.sha, "bbb");

  const put = await client.putFile({ path: "thesis/typst/chapters/bab-1.typ", text: "updated", sha: "old" });
  assert.equal(put.content.sha, "newsha");

  const created = await client.createIssue({ title: "t", body: "b", labels: ["review-mark"] });
  assert.equal(created.number, 1);

  const built = await client.buildPdf();
  assert.equal(built.verify, "PASSED");
});

// Supabase source for the PDF viewer (lib/supabase.js, U44): object names and the three REST calls.
import test from "node:test";
import assert from "node:assert/strict";
import { storageKey, signIn, freshSession, signedUrl } from "../lib/supabase.js";

const cfg = { url: "https://demo.supabase.co/", anon: "anon-key", bucket: "thesis-references" };

function fakeFetch(reply) {
  const calls = [];
  const f = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return { ok: true, status: 200, json: async () => reply }; };
  f.calls = calls;
  return f;
}

test("object name matches scripts/refs_to_supabase.py (sha256 of root/path)", async () => {
  // Expected value printed by object_name() in scripts/refs_to_supabase.py.
  assert.equal(await storageKey({ root: "referensi", path: "REFERENSI LAIN (tidak ada di daftar)/Hughes – Électric.pdf" }), "26c735ab4d8c6e015c576d2144fa12b389ee102df3709591fb622f7d18974e55.pdf");
});

test("sign in sends e-mail and password once and keeps only the tokens", async () => {
  const f = fakeFetch({ access_token: "a1", refresh_token: "r1", expires_in: 3600, user: { email: "x" } });
  const s = await signIn(cfg, "me@example.org", "pw", f, 1_000_000);
  assert.deepEqual(s, { access_token: "a1", refresh_token: "r1", expires_at: 1000 + 3600 });
  assert.equal(f.calls[0].url, "https://demo.supabase.co/auth/v1/token?grant_type=password");
  assert.equal(f.calls[0].init.headers.apikey, "anon-key");
});

test("a session is refreshed only when it is about to expire", async () => {
  const f = fakeFetch({ access_token: "a2", refresh_token: "r2", expires_at: 9999 });
  const live = { access_token: "a1", refresh_token: "r1", expires_at: 5000 };
  assert.equal(await freshSession(cfg, live, f, 1_000_000), live);
  assert.equal(f.calls.length, 0);
  const s = await freshSession(cfg, live, f, 4_990_000);
  assert.equal(s.access_token, "a2");
  assert.deepEqual(f.calls[0].body, { refresh_token: "r1" });
  await assert.rejects(freshSession(cfg, null, f), /Not signed in/);
});

test("signed link: user token, short expiry, full URL back", async () => {
  const f = fakeFetch({ signedURL: "/object/sign/thesis-references/abc.pdf?token=t" });
  const url = await signedUrl(cfg, "a1", "abc.pdf", f);
  assert.equal(url, "https://demo.supabase.co/storage/v1/object/sign/thesis-references/abc.pdf?token=t");
  assert.equal(f.calls[0].url, "https://demo.supabase.co/storage/v1/object/sign/thesis-references/abc.pdf");
  assert.equal(f.calls[0].init.headers.Authorization, "Bearer a1");
  assert.deepEqual(f.calls[0].body, { expiresIn: 600 });
});

test("errors from Supabase surface their message", async () => {
  const f = async () => ({ ok: false, status: 400, json: async () => ({ error_description: "Invalid login credentials" }) });
  await assert.rejects(signIn(cfg, "a", "b", f), /Invalid login credentials/);
});

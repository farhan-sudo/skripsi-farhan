// Reference PDFs from a private Supabase Storage bucket (U44). No SDK: three REST calls.
//   sign in       POST {url}/auth/v1/token?grant_type=password   -> session (access + refresh token)
//   refresh       POST {url}/auth/v1/token?grant_type=refresh_token
//   signed link   POST {url}/storage/v1/object/sign/{bucket}/{key} -> short-lived URL for pdf.js
// The bucket stays private: only a signed-in user gets a link, and each link expires.
// `fetchFn` is injectable so the tests run in Node without a network.

// Object name of a passage's PDF in the bucket: sha256 of "<root>/<path>" plus ".pdf".
// File names in the reference folders have spaces, brackets and accents that Storage rejects;
// scripts/refs_to_supabase.py uploads under the same name.
export async function storageKey(pdf) {
  const bytes = new TextEncoder().encode(`${pdf.root}/${pdf.path}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return `${[...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("")}.pdf`;
}

const base = (url) => url.replace(/\/+$/, "");

async function call(fetchFn, url, anon, body, token) {
  const res = await fetchFn(url, {
    method: "POST",
    headers: { apikey: anon, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.msg || data.message || data.error || `HTTP ${res.status}`);
  return data;
}

function session(data, now) {
  return { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: data.expires_at || Math.floor(now / 1000) + (data.expires_in || 3600) };
}

export async function signIn({ url, anon }, email, password, fetchFn = fetch, now = Date.now()) {
  return session(await call(fetchFn, `${base(url)}/auth/v1/token?grant_type=password`, anon, { email, password }), now);
}

// A session that is valid for at least another minute, refreshed if needed.
export async function freshSession({ url, anon }, s, fetchFn = fetch, now = Date.now()) {
  if (!s?.refresh_token) throw new Error("Not signed in to Supabase");
  if (s.expires_at - 60 > now / 1000) return s;
  return session(await call(fetchFn, `${base(url)}/auth/v1/token?grant_type=refresh_token`, anon, { refresh_token: s.refresh_token }), now);
}

export async function signedUrl({ url, anon, bucket }, token, key, fetchFn = fetch, expiresIn = 600) {
  const data = await call(fetchFn, `${base(url)}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${key}`, anon, { expiresIn }, token);
  const path = data.signedURL || data.signedUrl;
  if (!path) throw new Error("No signed URL returned");
  return /^https?:/.test(path) ? path : `${base(url)}/storage/v1${path.startsWith("/") ? "" : "/"}${path}`;
}

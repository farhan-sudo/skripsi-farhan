# Review Desk — Skripsi Farhan

Workspace penulisan dan review skripsi berbasis Typst dengan aplikasi web **Review Desk** (`apps/review-desk/`).

## Menjalankan Review Desk (Windows)

```powershell
python scripts/review_server.py --port 8765
```

Lalu buka `http://localhost:8765` di browser.

### Menghubungkan ke GitHub
1. Buat Fine-grained Personal Access Token di GitHub untuk repository `farhan-sudo/skripsi-farhan` dengan izin **Contents**, **Issues**, dan **Pull requests** (`Read and write`).
2. Di pop-up **Connect to GitHub** pada Review Desk, isi:
   - **Token:** token GitHub Anda (disimpan hanya di browser lokal)
   - **Repository:** `farhan-sudo/skripsi-farhan`
   - **Main branch:** `main`
3. Klik **Connect**.

## Struktur Folder
- `apps/review-desk/` — Aplikasi web Review Desk (Read, Pages, Citations, Marks, Edit).
- `scripts/review_server.py` — Server lokal Review Desk dan viewer PDF referensi lokal (`REVIEW_DESK_REFERENSI`, `REVIEW_DESK_BOOKS`).
- `scripts/refs_to_supabase.py` — Uploader opsional PDF referensi ke bucket privat Supabase Storage.
- `scripts/checks/` — Pemeriksa otomatis naskah Typst.
- `thesis/typst/` — Sumber naskah Typst (`structure.lock.json`, `template.typ`, `main.typ`, `front/`, `chapters/`, `back/`).
- `thesis/references/` — Daftar pustaka (`REFERENCES_REVIEWED.csl.json`) dan bank kutipan (`citation_bank/`).
- `.github/workflows/review-build.yml` — Auto-compile PDF Typst ke branch `review-build` untuk tab **Pages**.

## Menjalankan Test

```powershell
node --test apps/review-desk/test/review-desk.test.mjs apps/review-desk/test/citations.test.mjs apps/review-desk/test/pdfquote.test.mjs apps/review-desk/test/supabase.test.mjs
```

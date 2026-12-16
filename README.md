# Review Desk — Skripsi Farhan

Workspace penulisan dan review skripsi berbasis Typst dengan aplikasi web **Review Desk** (`apps/review-desk/`) yang bekerja **100% lokal (tanpa perlu akun/token GitHub)** dan tetap mendukung sinkronisasi GitHub secara opsional.

## Cara Pakai Cepat (Windows — 1 Klik)

1. Double-click **[start-review-desk.bat](start-review-desk.bat)** (atau jalankan `python scripts/review_server.py --port 8765`).
2. Browser otomatis terbuka di `http://127.0.0.1:8765` dan langsung menampilkan naskah dari folder `thesis/`.
3. **Edit dua arah:**
   - Edit atau beri **Mark** dari browser → langsung tersimpan ke `thesis/typst/...`, `thesis/marks.json`, dan `thesis/references/citation_bank/bank.json`.
   - Edit file `.typ` dari VS Code / Antigravity → browser otomatis refresh setiap ~3 detik tanpa kehilangan posisi baca.
4. **Compile PDF lokal (tab Pages):**
   - Pasang `typst` sekali saja: `pip install typst` (atau `pip install -r requirements-thesis.txt`).
   - Buka tab **Pages** lalu klik **Compile PDF Sekarang**.

*(Opsional)* Jika ingin menghubungkan Review Desk ke repository GitHub online, buka ikon **⚙︎ Settings** → ubah **Mode penyimpanan** ke **GitHub**.

## Struktur Folder
- `start-review-desk.bat` — Peluncur 1-klik untuk Windows.
- `apps/review-desk/` — Aplikasi web Review Desk (`Read`, `Pages`, `Citations`, `Marks`, `Edit`).
- `scripts/review_server.py` — Server lokal Review Desk (REST API lokal + compile PDF + viewer PDF referensi).
- `scripts/refs_to_supabase.py` — Uploader opsional PDF referensi ke bucket privat Supabase Storage.
- `scripts/checks/` — Pemeriksa otomatis naskah Typst.
- `thesis/typst/` — Sumber naskah Typst (`structure.lock.json`, `template.typ`, `main.typ`, `front/`, `chapters/`, `back/`).
- `thesis/marks.json` — Daftar catatan review (Marks) lokal.
- `thesis/references/` — Daftar pustaka (`REFERENCES_REVIEWED.csl.json`) dan bank kutipan (`citation_bank/`).

## Menjalankan Semua Test

```powershell
node --test apps/review-desk/test/review-desk.test.mjs apps/review-desk/test/citations.test.mjs apps/review-desk/test/pdfquote.test.mjs apps/review-desk/test/supabase.test.mjs apps/review-desk/test/local.test.mjs
python -m unittest scripts/test_review_server.py
python -m unittest discover -s scripts/checks
python -m unittest discover -s thesis/references/citation_bank
python thesis/references/citation_bank/citebank.py check
```

#!/usr/bin/env python3
"""Unit tests for scripts/local_tools.py (PDF metadata, journal add, identity, DOCX import)."""
import base64
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
import docx

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))
import local_tools as lt  # noqa: E402


class LocalToolsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        (self.root / "thesis" / "typst" / "front").mkdir(parents=True)
        (self.root / "thesis" / "typst" / "chapters").mkdir(parents=True)
        (self.root / "thesis" / "references" / "citation_bank").mkdir(parents=True)
        (self.root / "referensi").mkdir(parents=True)
        (self.root / "thesis" / "typst" / "template.typ").write_text('set document(title: "Old")\n', encoding="utf-8")
        (self.root / "thesis" / "typst" / "chapters" / "bab-1.typ").write_text("= PENDAHULUAN\n\n#placeholder()\n", encoding="utf-8")
        (self.root / "thesis" / "references" / "REFERENCES_REVIEWED.csl.json").write_text(
            json.dumps([
                {
                    "id": "alezzi2022photovoltaic",
                    "type": "article-journal",
                    "title": "Photovoltaic Solar Cells",
                    "author": [{"family": "Al-Ezzi", "given": "Athil"}, {"family": "Ansari", "given": "M."}],
                    "issued": {"date-parts": [[2022]]},
                }
            ]),
            encoding="utf-8",
        )
        (self.root / "thesis" / "references" / "citation_bank" / "bank.json").write_text(
            json.dumps({"version": 1, "page_prefix": "hlm.", "sources": {}}), encoding="utf-8"
        )

    def tearDown(self):
        self.tmp.cleanup()

    def test_inspect_and_add_journal_pdf(self):
        fake_pdf = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"
        meta = lt.inspect_pdf_metadata(fake_pdf, "Budi dkk. (2025) - Sistem Pendingin Panel Surya.pdf")
        self.assertEqual(meta["year"], "2025")
        self.assertIn("Panel Surya", meta["title"])
        self.assertTrue(meta["key"].startswith("budi2025"))

        code, res = lt.add_journal_pdf(self.root, self.root / "referensi", {
            "filename": "Budi (2025) - Sistem Pendingin.pdf",
            "data": base64.b64encode(fake_pdf).decode("ascii"),
            "title": "Sistem Pendingin Panel Surya",
            "authors": "Budi, Santoso",
            "year": "2025",
            "doi": "10.1234/test.2025",
        })
        self.assertEqual(code, 201)
        self.assertTrue((self.root / "referensi" / res["pdf"]["path"]).is_file())
        csl = json.loads((self.root / "thesis" / "references" / "REFERENCES_REVIEWED.csl.json").read_text(encoding="utf-8"))
        self.assertEqual(len(csl), 2)
        mapping = lt.map_csl_to_pdfs(csl, self.root / "referensi")
        self.assertEqual(mapping[res["key"]], res["pdf"]["path"])

    def test_thesis_identity_updates_cover_and_template(self):
        code, data = lt.write_identity(self.root, {
            "title": "Pendingin Panel Surya Berbasis PID",
            "author": "Farhan Naufal",
            "nim": "1302622001",
            "program": "Pendidikan Fisika",
            "faculty": "FMIPA",
            "university": "Universitas Negeri Jakarta",
            "year": "2026",
        })
        self.assertEqual(code, 200)
        self.assertEqual(lt.read_identity(self.root)["author"], "Farhan Naufal")
        sampul = (self.root / "thesis" / "typst" / "front" / "sampul.typ").read_text(encoding="utf-8")
        self.assertIn("PENDINGIN PANEL SURYA BERBASIS PID", sampul)
        self.assertIn("Farhan Naufal", sampul)
        self.assertIn("1302622001", sampul)
        tpl = (self.root / "thesis" / "typst" / "template.typ").read_text(encoding="utf-8")
        self.assertIn("Pendingin Panel Surya Berbasis PID", tpl)

    def test_import_docx_converts_headings_citations_and_tables(self):
        d = docx.Document()
        d.add_heading("Latar Belakang", level=1)
        p = d.add_paragraph("Panel surya mengubah cahaya menjadi listrik ")
        r = p.add_run("photovoltaic")
        r.italic = True
        p.add_run(" (Al-Ezzi & Ansari, 2022).")
        tbl = d.add_table(rows=2, cols=2)
        tbl.cell(0, 0).text = "No"
        tbl.cell(0, 1).text = "Nilai"
        tbl.cell(1, 0).text = "1"
        tbl.cell(1, 1).text = "90%"
        buf = io.BytesIO()
        d.save(buf)

        code, res = lt.import_docx_to_chapter(self.root, {
            "chapter": "thesis/typst/chapters/bab-1.typ",
            "data": base64.b64encode(buf.getvalue()).decode("ascii"),
        })
        self.assertEqual(code, 200)
        self.assertEqual(res["tables"], 1)
        out = (self.root / "thesis" / "typst" / "chapters" / "bab-1.typ").read_text(encoding="utf-8")
        self.assertIn("= PENDAHULUAN", out)
        self.assertIn("== Latar Belakang", out)
        self.assertIn("#emph[photovoltaic]", out)
        self.assertIn("#cite(<alezzi2022photovoltaic>)", out)
        self.assertIn("table.header([No], [Nilai])", out)


if __name__ == "__main__":
    unittest.main()

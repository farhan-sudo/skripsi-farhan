PYTHON ?= $(if $(wildcard .venv/bin/python),.venv/bin/python,python3)
VERIFY := $(PYTHON) thesis/typst/verify.py

.PHONY: setup bib pdf preview verify selftest sample m01 review review-test check check-test

setup:
	python3 -m venv .venv
	.venv/bin/pip install -r requirements.txt -r requirements-thesis.txt

bib:
	$(VERIFY) bib

pdf:
	$(VERIFY) pdf

preview: bib
	@command -v typst >/dev/null || { echo "Install the Typst CLI (brew install typst) or use Tinymist in VS Code."; exit 1; }
	typst watch --root . thesis/typst/main.typ build/thesis.pdf --open

verify:
	$(VERIFY) selftest
	$(VERIFY) verify

sample:
	$(VERIFY) sample

m01:
	$(PYTHON) thesis/typst/convert_m01.py

review:
	@sh scripts/review_sync.sh
	@echo "ELIOS Review Desk: http://localhost:8765 (Ctrl-C to stop)"
	@(sleep 1; command -v open >/dev/null && open http://localhost:8765) &
	python3 scripts/review_server.py --port 8765

review-test:
	node --test apps/review-desk/test/*.test.mjs

check:
	python3 scripts/checks/thesis_check.py scan

check-test:
	python3 -m unittest discover -s scripts/checks
	python3 -m unittest discover -s thesis/references/citation_bank
	python3 thesis/references/citation_bank/citebank.py check

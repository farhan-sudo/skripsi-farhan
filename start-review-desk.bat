@echo off
cd /d "%~dp0"
echo Menjalankan Review Desk (Mode Lokal)...
echo Tutup jendela ini jika sudah selesai.
start "" "http://127.0.0.1:8765"
python scripts/review_server.py --port 8765
pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo Excel-ээс үнэ уншиж байна...
python export_cpi_ppi.py
if errorlevel 1 (
  echo.
  echo Амжилтгүй. D:\CPI VS PPI.xlsx байгаа эсэхийг шалгана уу.
  pause
  exit /b 1
)

echo.
echo Локаль файлууд шинэчлэгдлээ.
echo GitHub дээр гаргах бол дараахыг ажиллуулна:
echo   git add data js/data.js
echo   git commit -m "Үнэ нөхөв"
echo   git push
echo.
pause

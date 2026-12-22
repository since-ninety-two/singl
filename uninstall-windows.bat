@echo off
rem Runs uninstall-windows.ps1 as administrator (needed to write into the Firefox folder).
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"%~dp0uninstall-windows.ps1\"'"

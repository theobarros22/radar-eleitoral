@echo off
title PREVIA SINAL VERDE + RADAR ELEITORAL
cd /d "%~dp0sinal-verde-dev-server"
start "" "http://localhost:3001/#radar-eleitoral"
npm run dev -- --port 3001


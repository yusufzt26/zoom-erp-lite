#!/bin/sh
# Builds index.html from app.html (the app body) with a proper document head.
# The build stamp (first 12 characters of the SHA-256 of app.html, public/hr-calc.js (attendance and pay rules) and public/help.js (Help answers), which it loads) goes into the page and into version.json, so an open
# app can tell that a newer version has been deployed and offer "Update now".
V=$( (cat app.html public/hr-calc.js public/help.js | sha256sum 2>/dev/null || cat app.html public/hr-calc.js public/help.js | shasum -a 256) | cut -c1-12)
{ printf '<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#1d3346">\n<meta name="zt-build" content="%s">\n<link rel="manifest" href="/manifest.webmanifest">\n<link rel="icon" href="/favicon.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="ZT-ERP">\n' "$V"; cat app.html; } > public/index.html
printf '{"v":"%s"}\n' "$V" > public/version.json

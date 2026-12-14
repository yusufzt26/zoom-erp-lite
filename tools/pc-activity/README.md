# ZT-Activity (office PCs: which program is in use, and idle time)

Owner 2026-12-14. A small Windows program on each office PC. Every 10 seconds it looks at the program in front and how long since the
mouse / keyboard was used; each minute becomes one line (program file, window title, idle yes / no). Every 5 minutes the lines go to
ZT-ERP LITE (`/pca/push`, `netlify/functions/pca.mjs`, `netlify/pcact.mjs`) over HTTPS, signed with that PC's key.
**No keystrokes, no passwords, no screenshots, no files.** A blue (i) icon next to the clock shows it is running; clicking it says what it records.

- Admin: ZT-ERP > Users & rights > **PC activity** > type the PC name > **Add PC** gives a setup code `ZTA1.<site>.<key>` (shown once).
  The ERP keeps only the key's hash (`sync_keys`, kind `pca`, label = PC name). **Stop** cuts the PC off; its old minutes stay.
- On the PC, logged in as the person who uses it: run `ZT-Activity.exe` (download `/zt-activity.exe`), paste the code. It checks the
  code (`/pca/ping`), copies itself to `%LOCALAPPDATA%\ZT-Activity`, adds itself to this Windows user's start-up (HKCU Run key, no admin
  needed) and a Windows task "ZT Activity" every 5 minutes in case it stopped (a second copy quits at once), and starts.
- Opened again: status, new setup code, log, remove. `ZT-Activity.exe --uninstall` removes it silently (used by uninstall.bat).
- Idle = no mouse / keyboard for 5 minutes, or the PC locked. A PC that is off or asleep sends nothing. If the internet is down the
  minutes wait on the PC (up to 7 days) and go next time. The ERP keeps 90 days (`pc_min`).
- Report: Users & rights > PC activity (day, start / end, active / idle, programs and websites used most, hour by hour), and the owner's
  Claude (`pc_activity` tool).

## Build

```
go test ./...
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui" -o ../../public/zt-activity.exe .
```

Windows 10 or 11 (64-bit). Not code-signed: SmartScreen asks once ("More info" > "Run anyway").

# ZT-Bio-Relay (office PC, for biometric machines without HTTPS)

eSSL / ZKTeco machines send punches live with their **Cloud Server Setting (ADMS)**. Newer machines can send straight to
ZT-ERP LITE over HTTPS (server address = the ERP's address, port 443, HTTPS on), and need nothing else.
Older machines can only send to a plain `http://` address. Netlify answers plain http with a redirect to https, which those
machines do not follow, so they send to this small program on an office PC instead. It passes every call to the ERP over HTTPS.

## How it runs

- Double-click `ZT-Bio-Relay.exe` (download: `/zt-bio-relay.exe` on the ERP site, or the HR > Attendance > Biometric > Office PC relay link).
  A console window asks for the **relay setup code** made by the Admin on that page (`ZTB1.<site>.<key>`), checks it with the ERP
  (`/iclock/ping`), copies itself to `%LOCALAPPDATA%\ZT-Bio-Relay`, adds the Windows tasks "ZT Bio Relay" (every 5 minutes) and
  "ZT Bio Relay at logon", opens TCP port 8081 in Windows Firewall when it can, starts listening, and prints the PC's IP addresses.
- On the machine: Server address = that PC's IP, Port = 8081, Enable domain name off, HTTPS off.
- `ZT-Bio-Relay.exe --serve`: the relay itself (what the tasks run; a second copy finds the port taken and quits).
- Opened again later: status (running, calls passed, failures), new setup code, log, remove.
- The key is stored encrypted with Windows DPAPI. The ERP keeps only its hash (`sync_keys`, kind `bio`); the Admin can stop it.
- The relay keeps no punches. If the ERP or the internet is down it answers 503 and the machine keeps the punches and sends them again.

## Build

```
go test ./...
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui" -o ../../public/zt-bio-relay.exe .
```

Needs Windows 10 or 11 (64-bit). The exe is not code-signed, so Windows SmartScreen asks once ("More info" > "Run anyway").

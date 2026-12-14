// ZT-Activity: shows the owner of Zoom Technologies how the office PCs are used (owner 2026-12-14).
// Every 10 seconds it looks at the program in front and how long since the mouse / keyboard was used. Each minute becomes one line:
// the program (e.g. excel.exe), its window title, and idle (no mouse / keyboard for 5 minutes, or the PC locked). Every 5 minutes the lines are
// sent to ZT-ERP LITE (/pca/push) over HTTPS with this PC's key, made by the Admin in Users & rights > PC activity.
// It records NO keystrokes, NO screenshots and NO files. It shows an icon next to the clock all the time and staff are told in writing.
package main

import (
	"bufio"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

const version = "1.0.0"
const taskName = "ZT Activity"
const idleAfter = 5 * time.Minute
const sampleEvery = 10 * time.Second
const sendEvery = 5 * time.Minute
const keepMax = 7 * 24 * 60 // minutes kept while the internet / ERP is down (7 days)

type Config struct {
	ERP string `json:"erp"`
	Key string `json:"key"` // protected with Windows DPAPI (only this Windows user on this PC can read it)
	PC  string `json:"pc"`  // the name the Admin gave this PC in the ERP
}

func installDir() string {
	if d := os.Getenv("ZT_INSTALL_DIR"); d != "" {
		return d
	}
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base, _ = os.UserConfigDir()
	}
	return filepath.Join(base, "ZT-Activity")
}
func cfgPath() string   { return filepath.Join(installDir(), "config.json") }
func logPath() string   { return filepath.Join(installDir(), "log.txt") }
func statPath() string  { return filepath.Join(installDir(), "last.json") }
func queuePath() string { return filepath.Join(installDir(), "pending.json") }
func exeTarget() string { return filepath.Join(installDir(), "ZT-Activity.exe") }

func loadCfg() (*Config, error) {
	b, err := os.ReadFile(cfgPath())
	if err != nil {
		return nil, err
	}
	c := &Config{}
	return c, json.Unmarshal(b, c)
}
func saveCfg(c *Config) error {
	os.MkdirAll(installDir(), 0o700)
	b, _ := json.MarshalIndent(c, "", "  ")
	return os.WriteFile(cfgPath(), b, 0o600)
}
func (c *Config) secret() (string, error) {
	raw, err := base64.StdEncoding.DecodeString(c.Key)
	if err != nil {
		return "", err
	}
	s, err := unprotect(raw)
	return string(s), err
}

var logMu sync.Mutex

func logf(format string, a ...any) {
	logMu.Lock()
	defer logMu.Unlock()
	os.MkdirAll(installDir(), 0o700)
	p := logPath()
	if st, err := os.Stat(p); err == nil && st.Size() > 512<<10 {
		if b, err := os.ReadFile(p); err == nil {
			os.WriteFile(p, b[len(b)/2:], 0o600)
		}
	}
	f, err := os.OpenFile(p, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return
	}
	defer f.Close()
	fmt.Fprintf(f, "%s  %s\r\n", time.Now().Format("2006-01-02 15:04:05"), fmt.Sprintf(format, a...))
}

// Setup code from the ERP: ZTA1.<site address, base64url>.<secret>
func parseCode(s string) (erp, secret string, err error) {
	s = strings.TrimSpace(strings.Trim(strings.TrimSpace(s), `"'`))
	p := strings.Split(s, ".")
	if len(p) != 3 || p[0] != "ZTA1" || len(p[2]) < 20 {
		return "", "", errors.New("that does not look like a PC setup code; copy it again from ZT-ERP LITE > Users & rights > PC activity")
	}
	u, e := base64.RawURLEncoding.DecodeString(strings.TrimRight(p[1], "="))
	if e != nil || !strings.HasPrefix(string(u), "https://") {
		return "", "", errors.New("the setup code is not complete; copy it again")
	}
	return strings.TrimRight(string(u), "/"), p[2], nil
}

// ---------- one sample every 10 seconds -> one line per minute ----------
type Sample struct {
	At    time.Time
	App   string // program file name, "(locked)" when nothing is in front
	Title string
	Idle  time.Duration // since the last mouse / keyboard use
}
type Minute struct {
	T string `json:"t"` // start of the minute, local time with offset (RFC 3339)
	A string `json:"a"`
	W string `json:"w"`
	I int    `json:"i"` // 1 = idle
	U string `json:"u"` // Windows user
}

type agg struct {
	cur   time.Time
	smp   []Sample
	user  string
	ready []Minute
}

// add a sample; when the minute changes the finished minute goes to ready
func (g *agg) add(s Sample) {
	m := s.At.Truncate(time.Minute)
	if !g.cur.IsZero() && !m.Equal(g.cur) {
		g.flush()
	}
	g.cur = m
	g.smp = append(g.smp, s)
}
func (g *agg) flush() {
	if len(g.smp) == 0 {
		return
	}
	idle, cnt, last := 0, map[string]int{}, map[string]string{}
	for _, s := range g.smp {
		off := s.Idle >= idleAfter || s.App == "(locked)"
		if off {
			idle++
		} else {
			cnt[s.App]++
		}
		last[s.App] = s.Title
	}
	isIdle := idle*2 > len(g.smp)
	if len(cnt) == 0 { // all idle: say what was left in front
		for _, s := range g.smp {
			cnt[s.App]++
		}
	}
	apps := make([]string, 0, len(cnt))
	for a := range cnt {
		apps = append(apps, a)
	}
	sort.Slice(apps, func(i, j int) bool {
		if cnt[apps[i]] != cnt[apps[j]] {
			return cnt[apps[i]] > cnt[apps[j]]
		}
		return apps[i] < apps[j]
	})
	mi := Minute{T: g.cur.Format(time.RFC3339), A: apps[0], W: last[apps[0]], U: g.user}
	if isIdle {
		mi.I = 1
	}
	g.ready = append(g.ready, mi)
	g.smp = nil
}

// ---------- sending ----------
var hc = &http.Client{Timeout: 40 * time.Second}

func ping(erp, secret string) (string, error) {
	req, _ := http.NewRequest("GET", erp+"/pca/ping", nil)
	req.Header.Set("x-sync-key", secret)
	req.Header.Set("x-sync-pc", pcName())
	res, err := hc.Do(req)
	if err != nil {
		return "", fmt.Errorf("could not reach %s (%v). Check this PC has internet", erp, err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(res.Body, 4000))
	if res.StatusCode != 200 {
		return "", fmt.Errorf("the ERP said: %s", strings.TrimSpace(string(b)))
	}
	return strings.TrimSpace(string(b)), nil
}

// sends up to 3000 minutes; returns how many the ERP took
func push(erp, secret string, mins []Minute) (int, error) {
	if len(mins) > 3000 {
		mins = mins[:3000]
	}
	body, _ := json.Marshal(map[string]any{"v": version, "mins": mins})
	req, _ := http.NewRequest("POST", erp+"/pca/push", bytes.NewReader(body))
	req.Header.Set("content-type", "application/json")
	req.Header.Set("x-sync-key", secret)
	req.Header.Set("x-sync-pc", pcName())
	req.Header.Set("User-Agent", "ZT-Activity/"+version)
	res, err := hc.Do(req)
	if err != nil {
		return 0, err
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(res.Body, 4000))
	if res.StatusCode != 200 {
		return 0, fmt.Errorf("ERP answered %d: %s", res.StatusCode, strings.TrimSpace(string(b)))
	}
	return len(mins), nil
}

type queue struct {
	mu   sync.Mutex
	mins []Minute
}

func (q *queue) load() {
	b, err := os.ReadFile(queuePath())
	if err == nil {
		json.Unmarshal(b, &q.mins)
	}
}
func (q *queue) save() {
	b, _ := json.Marshal(q.mins)
	os.WriteFile(queuePath(), b, 0o600)
}
func (q *queue) add(m []Minute) {
	q.mu.Lock()
	defer q.mu.Unlock()
	q.mins = append(q.mins, m...)
	if len(q.mins) > keepMax {
		q.mins = q.mins[len(q.mins)-keepMax:]
	}
	q.save()
}

// send everything waiting (in parts); keep what could not be sent
func (q *queue) send(erp, secret string) (int, error) {
	sent := 0
	for {
		q.mu.Lock()
		part := append([]Minute(nil), q.mins...)
		q.mu.Unlock()
		if len(part) == 0 {
			return sent, nil
		}
		n, err := push(erp, secret, part)
		if err != nil {
			return sent, err
		}
		q.mu.Lock()
		q.mins = q.mins[n:]
		q.save()
		q.mu.Unlock()
		sent += n
	}
}

func writeStat(st map[string]any) {
	b, _ := json.Marshal(st)
	os.WriteFile(statPath(), b, 0o600)
}

// --run: what starts with Windows. One copy per Windows user (the second one stops at once).
func run() int {
	c, err := loadCfg()
	if err != nil || c.Key == "" {
		return 2
	}
	secret, err := c.secret()
	if err != nil {
		logf("Could not read the saved key: %v", err)
		return 2
	}
	if !singleInstance() {
		return 0
	}
	logf("ZT-Activity %s started for PC %q (Windows user %s), sending to %s", version, c.PC, userName(), c.ERP)
	go trayIcon(c.PC)
	q := &queue{}
	q.load()
	g := &agg{user: userName()}
	lastSend, lastSample := time.Time{}, time.Time{}
	stat := map[string]any{"started": time.Now().Format("2006-01-02 15:04:05")}
	for {
		now := time.Now()
		if !lastSample.IsZero() && now.Sub(lastSample) > 2*time.Minute {
			g.flush() // the PC was asleep: close the old minute, do not fill the gap
			g.cur = time.Time{}
		}
		lastSample = now
		app, title := foreground()
		g.add(Sample{At: now, App: app, Title: title, Idle: idleFor()})
		if len(g.ready) > 0 {
			q.add(g.ready)
			g.ready = nil
		}
		if now.Sub(lastSend) >= sendEvery {
			lastSend = now
			n, err := q.send(c.ERP, secret)
			stat["at"] = now.Format("2006-01-02 15:04:05")
			stat["waiting"] = len(q.mins)
			if err != nil {
				stat["error"] = err.Error()
				logf("Could not send (%v); %d minutes wait and go next time", err, len(q.mins))
			} else {
				stat["error"] = ""
				stat["lastSent"] = now.Format("2006-01-02 15:04:05")
				if n > 0 {
					stat["sentMinutes"] = n
				}
			}
			writeStat(stat)
		}
		time.Sleep(sampleEvery)
	}
}

func pcName() string { h, _ := os.Hostname(); return h }
func userName() string {
	if u := os.Getenv("USERNAME"); u != "" {
		return u
	}
	return os.Getenv("USER")
}

// ---------- console: setup / status / remove ----------
var in *bufio.Reader

func ask(q string) string {
	fmt.Print(q)
	s, _ := in.ReadString('\n')
	return strings.TrimSpace(s)
}
func pause() { ask("\nPress Enter to close this window.") }

func header() {
	fmt.Println("==============================================================")
	fmt.Println("  ZT-Activity for ZT-ERP LITE  (v" + version + ")  -  Zoom Technologies")
	fmt.Println("  Records which program is in use on this PC each minute, and")
	fmt.Println("  idle time. No keystrokes, no screenshots, no files.")
	fmt.Println("==============================================================")
	fmt.Println()
}

func setup() {
	var erp, secret, label string
	for {
		code := ask("Paste the PC setup code from ZT-ERP LITE (Users & rights > PC activity > Add PC)\nand press Enter: ")
		var err error
		if erp, secret, err = parseCode(code); err != nil {
			fmt.Printf("  [!] %v\n\n", err)
			continue
		}
		fmt.Println("  Checking the code with the ERP...")
		if label, err = ping(erp, secret); err != nil {
			fmt.Printf("  [!] %v\n\n", err)
			continue
		}
		fmt.Printf("  [OK] %s\n", label)
		break
	}
	enc, err := protect([]byte(secret))
	if err != nil {
		fmt.Printf("  [!] Could not save the key safely: %v\n", err)
		pause()
		return
	}
	pc := strings.TrimSpace(strings.TrimPrefix(label, "Key works for PC:"))
	if err := saveCfg(&Config{ERP: erp, Key: base64.StdEncoding.EncodeToString(enc), PC: pc}); err != nil {
		fmt.Printf("  [!] Could not save the settings: %v\n", err)
		pause()
		return
	}
	exe, err := selfInstall()
	if err != nil {
		fmt.Printf("  [!] Could not install: %v\n", err)
		pause()
		return
	}
	if err := autoStart(exe); err != nil {
		fmt.Printf("  [!] Could not set it to start with Windows: %v\n", err)
	} else {
		fmt.Println("  [OK] Starts by itself every time this Windows user logs in.")
	}
	startNow(exe)
	fmt.Println("  [OK] Running now. Look for the blue (i) icon next to the clock")
	fmt.Println("       (it may be under the ^ arrow). The first minutes reach the ERP within 5 minutes.")
	pause()
}

func menu(c *Config) {
	b, _ := os.ReadFile(statPath())
	var st map[string]any
	json.Unmarshal(b, &st)
	fmt.Printf("  This PC:   %s   (Windows user %s)\n  Sends to:  %s\n", c.PC, userName(), c.ERP)
	if st != nil {
		fmt.Printf("  Last sent: %v   waiting to send: %v minutes\n", st["lastSent"], st["waiting"])
		if e, _ := st["error"].(string); e != "" {
			fmt.Printf("  Last problem: %s\n", e)
		}
	}
	for {
		fmt.Println()
		fmt.Println("  1  Start it again")
		fmt.Println("  2  Paste a new setup code")
		fmt.Println("  3  Show the log")
		fmt.Println("  4  Remove ZT-Activity from this PC")
		fmt.Println("  0  Close")
		switch ask("Choose: ") {
		case "1":
			if exe, err := selfInstall(); err == nil {
				autoStart(exe)
				startNow(exe)
				fmt.Println("  Started.")
			}
		case "2":
			setup()
			return
		case "3":
			b, _ := os.ReadFile(logPath())
			s := string(b)
			if len(s) > 6000 {
				s = s[len(s)-6000:]
			}
			fmt.Println(s)
		case "4":
			if strings.EqualFold(ask("Type YES to remove: "), "yes") {
				uninstall()
				fmt.Println("  Removed from this PC.")
				pause()
				return
			}
		case "0", "":
			return
		}
	}
}

func main() {
	if len(os.Args) > 1 {
		switch os.Args[1] {
		case "--run":
			os.Exit(run())
		case "--uninstall":
			uninstall()
			return
		}
	}
	openConsole("ZT-Activity setup")
	in = bufio.NewReader(os.Stdin)
	header()
	if c, err := loadCfg(); err == nil && c.Key != "" && (len(os.Args) < 2 || os.Args[1] != "--setup") {
		menu(c)
		return
	}
	setup()
}

// ZT-Bio-Relay: for eSSL / ZKTeco biometric machines that can only send to a plain http:// address in the office.
// It runs on any office PC that stays on, listens on port 8081 and passes every call from the machine
// (/iclock/cdata, /iclock/getrequest ...) to ZT-ERP LITE over HTTPS, signed with the relay key made in
// ZT-ERP LITE > HR > Attendance > Biometric > Office PC relay. It keeps nothing; the machine keeps its punches until the ERP says OK.
package main

import (
	"bufio"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"time"
)

const version = "1.0.0"
const taskName = "ZT Bio Relay"
const defaultPort = "8081"

type Config struct {
	ERP  string `json:"erp"`
	Key  string `json:"key"` // protected with Windows DPAPI (only this Windows user on this PC can read it)
	Port string `json:"port"`
}

func installDir() string {
	if d := os.Getenv("ZT_INSTALL_DIR"); d != "" {
		return d
	}
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base, _ = os.UserConfigDir()
	}
	return filepath.Join(base, "ZT-Bio-Relay")
}
func cfgPath() string   { return filepath.Join(installDir(), "config.json") }
func logPath() string   { return filepath.Join(installDir(), "relay-log.txt") }
func statPath() string  { return filepath.Join(installDir(), "last.json") }
func exeTarget() string { return filepath.Join(installDir(), "ZT-Bio-Relay.exe") }

func loadCfg() (*Config, error) {
	b, err := os.ReadFile(cfgPath())
	if err != nil {
		return nil, err
	}
	c := &Config{}
	if err := json.Unmarshal(b, c); err != nil {
		return nil, err
	}
	if c.Port == "" {
		c.Port = defaultPort
	}
	return c, nil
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

func logf(format string, a ...any) {
	os.MkdirAll(installDir(), 0o700)
	p := logPath()
	if st, err := os.Stat(p); err == nil && st.Size() > 1<<20 {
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

// Setup code from the ERP: ZTB1.<site address, base64url>.<secret>
func parseCode(s string) (erp, secret string, err error) {
	s = strings.TrimSpace(strings.Trim(strings.TrimSpace(s), `"'`))
	p := strings.Split(s, ".")
	if len(p) != 3 || p[0] != "ZTB1" || len(p[2]) < 20 {
		return "", "", errors.New("that does not look like a relay setup code; copy it again from ZT-ERP LITE > HR > Attendance > Biometric")
	}
	u, e := base64.RawURLEncoding.DecodeString(strings.TrimRight(p[1], "="))
	if e != nil || !strings.HasPrefix(string(u), "https://") {
		return "", "", errors.New("the setup code is not complete; copy it again")
	}
	return strings.TrimRight(string(u), "/"), p[2], nil
}

var hc = &http.Client{Timeout: 25 * time.Second}

// relay: one call from the machine -> the same call to the ERP, with the key; the ERP's answer goes back to the machine as it is
type relay struct {
	erp, secret, pc string
	calls, fails    atomic.Int64
	lastOK          atomic.Value // string time
}

func (r *relay) ServeHTTP(w http.ResponseWriter, q *http.Request) {
	if !strings.HasPrefix(strings.ToLower(q.URL.Path), "/iclock") {
		w.Header().Set("content-type", "text/plain")
		fmt.Fprintf(w, "ZT-Bio-Relay %s is running. Point the biometric machine at this PC's IP address and this port.\n", version)
		return
	}
	r.calls.Add(1)
	body, err := io.ReadAll(io.LimitReader(q.Body, 2_000_000))
	if err != nil {
		http.Error(w, "read", 400)
		return
	}
	req, _ := http.NewRequest(q.Method, r.erp+q.URL.RequestURI(), strings.NewReader(string(body)))
	if ct := q.Header.Get("Content-Type"); ct != "" {
		req.Header.Set("Content-Type", ct)
	}
	ip, _, _ := net.SplitHostPort(q.RemoteAddr)
	req.Header.Set("x-sync-key", r.secret)
	req.Header.Set("x-sync-pc", r.pc)
	req.Header.Set("x-bio-ip", ip)
	req.Header.Set("User-Agent", "ZT-Bio-Relay/"+version)
	res, err := hc.Do(req)
	if err != nil {
		r.fails.Add(1)
		logf("ERP not reachable (%v): %s %s from %s; the machine keeps the punches and tries again", err, q.Method, q.URL.Path, ip)
		http.Error(w, "ERP not reachable", 503)
		return
	}
	defer res.Body.Close()
	out, _ := io.ReadAll(io.LimitReader(res.Body, 2_000_000))
	if res.StatusCode >= 400 {
		r.fails.Add(1)
		logf("ERP answered %d to %s %s from %s: %s", res.StatusCode, q.Method, q.URL.Path, ip, strings.TrimSpace(string(out)))
	} else {
		r.lastOK.Store(time.Now().Format("2006-01-02 15:04:05"))
		if q.Method == http.MethodPost && strings.Contains(q.URL.RawQuery, "ATTLOG") {
			logf("Punches from %s (%s) passed to the ERP: %s", ip, q.URL.Query().Get("SN"), strings.TrimSpace(string(out)))
		}
	}
	w.Header().Set("Content-Type", res.Header.Get("Content-Type"))
	w.WriteHeader(res.StatusCode)
	w.Write(out)
}

// the ERP checks the key without making a machine
func ping(erp, secret string) (string, error) {
	req, _ := http.NewRequest("GET", erp+"/iclock/ping", nil)
	req.Header.Set("x-sync-key", secret)
	req.Header.Set("x-sync-pc", pcName())
	res, err := hc.Do(req)
	if err != nil {
		return "", fmt.Errorf("could not reach %s (%v). Check this PC has internet", erp, err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	if res.StatusCode != 200 {
		return "", fmt.Errorf("the ERP said: %s", strings.TrimSpace(string(b)))
	}
	return strings.TrimSpace(string(b)), nil
}

func pcName() string { h, _ := os.Hostname(); return h }

func localIPs() []string {
	var out []string
	addrs, _ := net.InterfaceAddrs()
	for _, a := range addrs {
		if n, ok := a.(*net.IPNet); ok && !n.IP.IsLoopback() && n.IP.To4() != nil {
			out = append(out, n.IP.String())
		}
	}
	return out
}

// --serve: what the Windows task runs (at log-on and every 5 minutes; a second copy sees the port taken and stops)
func serve() int {
	c, err := loadCfg()
	if err != nil || c.Key == "" {
		return 2
	}
	s, err := c.secret()
	if err != nil {
		logf("Could not read the saved key: %v", err)
		return 2
	}
	ln, err := net.Listen("tcp", ":"+c.Port)
	if err != nil {
		return 0 // already running
	}
	logf("Relay %s started on port %s (%s), passing to %s", version, c.Port, strings.Join(localIPs(), ", "), c.ERP)
	r := &relay{erp: c.ERP, secret: s, pc: pcName()}
	go func() {
		for range time.Tick(time.Minute) {
			last, _ := r.lastOK.Load().(string)
			b, _ := json.Marshal(map[string]any{"at": time.Now().Format("2006-01-02 15:04:05"), "calls": r.calls.Load(), "fails": r.fails.Load(), "lastOK": last})
			os.WriteFile(statPath(), b, 0o600)
		}
	}()
	err = http.Serve(ln, r)
	logf("Relay stopped: %v", err)
	return 1
}

var in *bufio.Reader

func ask(q string) string {
	fmt.Print(q)
	s, _ := in.ReadString('\n')
	return strings.TrimSpace(s)
}
func pause() { ask("\nPress Enter to close this window.") }

func header() {
	fmt.Println("==============================================================")
	fmt.Println("  ZT-ERP LITE  -  Biometric relay for this office PC  (v" + version + ")")
	fmt.Println("  Passes punches from eSSL machines in the office to ZT-ERP")
	fmt.Println("  over the internet (HTTPS). Keep this PC switched on.")
	fmt.Println("==============================================================")
	fmt.Println()
}

func setup() {
	var erp, secret string
	for {
		code := ask("Paste the relay setup code from ZT-ERP LITE (HR > Attendance > Biometric > Office PC relay)\nand press Enter: ")
		var err error
		if erp, secret, err = parseCode(code); err != nil {
			fmt.Printf("  [!] %v\n\n", err)
			continue
		}
		fmt.Println("  Checking the code with the ERP...")
		label, err := ping(erp, secret)
		if err != nil {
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
	c := &Config{ERP: erp, Key: base64.StdEncoding.EncodeToString(enc), Port: defaultPort}
	if err := saveCfg(c); err != nil {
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
	if err := makeTask(exe); err != nil {
		fmt.Printf("  [!] Could not add the Windows task: %v\n", err)
	} else {
		fmt.Println("  [OK] Starts by itself when this PC is switched on and someone logs in.")
	}
	if err := openFirewall(exe, c.Port); err != nil {
		fmt.Println("  [i] If Windows asks whether ZT-Bio-Relay may use the network, tick Private networks and press Allow.")
	}
	startNow(exe)
	time.Sleep(2 * time.Second)
	done(c)
}

func done(c *Config) {
	fmt.Println()
	fmt.Println("  On each biometric machine: Menu > COMM. > Cloud Server Setting (ADMS):")
	fmt.Println("     Enable domain name: OFF     HTTPS: OFF     Proxy: OFF")
	for _, ip := range localIPs() {
		fmt.Printf("     Server address: %-16s  Port: %s\n", ip, c.Port)
	}
	fmt.Println("  (use the address of the network the machine is on; give this PC a fixed IP in the router)")
	fmt.Println("  The machine then shows up in ZT-ERP LITE > HR > Attendance > Biometric within 2 minutes.")
	pause()
}

func menu(c *Config) {
	b, _ := os.ReadFile(statPath())
	var st map[string]any
	json.Unmarshal(b, &st)
	running := false
	if conn, err := net.DialTimeout("tcp", "127.0.0.1:"+c.Port, time.Second); err == nil {
		conn.Close()
		running = true
	}
	fmt.Printf("  Sends to: %s\n", c.ERP)
	if running {
		fmt.Printf("  Status:   RUNNING on port %s\n", c.Port)
	} else {
		fmt.Println("  Status:   NOT RUNNING (choose 1 to start it)")
	}
	if st != nil {
		fmt.Printf("  Calls from machines: %v   failed: %v   last passed: %v\n", st["calls"], st["fails"], st["lastOK"])
	}
	for {
		fmt.Println()
		fmt.Println("  1  Start / show the machine settings")
		fmt.Println("  2  Paste a new setup code")
		fmt.Println("  3  Show the log")
		fmt.Println("  4  Remove the relay from this PC")
		fmt.Println("  0  Close")
		switch ask("Choose: ") {
		case "1":
			if exe, err := selfInstall(); err == nil {
				makeTask(exe)
				startNow(exe)
			}
			done(c)
			return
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
				fmt.Println("  Removed. Machines pointed at this PC stop sending until they are pointed somewhere else.")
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
		case "--serve":
			os.Exit(serve())
		case "--uninstall":
			uninstall()
			return
		}
	}
	openConsole("ZT Bio Relay")
	in = bufio.NewReader(os.Stdin)
	header()
	if c, err := loadCfg(); err == nil && c.Key != "" {
		menu(c)
		return
	}
	setup()
}

package main

import (
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestParseCode(t *testing.T) {
	site := base64.RawURLEncoding.EncodeToString([]byte("https://zoom-erp-lite.netlify.app"))
	erp, sec, err := parseCode(" ZTA1." + site + ".abcdefghijklmnopqrstuvwxyz123 ")
	if err != nil || erp != "https://zoom-erp-lite.netlify.app" || sec != "abcdefghijklmnopqrstuvwxyz123" {
		t.Fatal(erp, sec, err)
	}
	if _, _, err := parseCode("ZTB1." + site + ".abcdefghijklmnopqrstuvwxyz123"); err == nil {
		t.Fatal("relay code taken")
	}
	if _, _, err := parseCode("ZTA1." + base64.RawURLEncoding.EncodeToString([]byte("http://x")) + ".abcdefghijklmnopqrstuvwxyz123"); err == nil {
		t.Fatal("http taken")
	}
}

func TestMinutes(t *testing.T) {
	loc := time.FixedZone("IST", 330*60)
	base := time.Date(2026, 12, 14, 10, 0, 0, 0, loc)
	g := &agg{user: "acc"}
	// minute 10:00: 4 x Excel active, 2 x Chrome active -> Excel, active
	for i, a := range []string{"excel.exe", "excel.exe", "chrome.exe", "excel.exe", "chrome.exe", "excel.exe"} {
		g.add(Sample{At: base.Add(time.Duration(i*10) * time.Second), App: a, Title: a + " title", Idle: 2 * time.Second})
	}
	// minute 10:01: idle 6 min all through -> idle, program left in front
	for i := 0; i < 6; i++ {
		g.add(Sample{At: base.Add(time.Minute + time.Duration(i*10)*time.Second), App: "chrome.exe", Title: "YouTube", Idle: 6 * time.Minute})
	}
	// minute 10:02: locked
	for i := 0; i < 6; i++ {
		g.add(Sample{At: base.Add(2*time.Minute + time.Duration(i*10)*time.Second), App: "(locked)"})
	}
	g.add(Sample{At: base.Add(3 * time.Minute), App: "tally.exe"})
	if len(g.ready) != 3 {
		t.Fatalf("got %d minutes", len(g.ready))
	}
	m := g.ready
	if m[0].A != "excel.exe" || m[0].I != 0 || m[0].T != "2026-12-14T10:00:00+05:30" || m[0].U != "acc" || m[0].W != "excel.exe title" {
		t.Fatalf("%+v", m[0])
	}
	if m[1].A != "chrome.exe" || m[1].I != 1 || m[1].W != "YouTube" {
		t.Fatalf("%+v", m[1])
	}
	if m[2].A != "(locked)" || m[2].I != 1 {
		t.Fatalf("%+v", m[2])
	}
}

func TestQueueSend(t *testing.T) {
	t.Setenv("ZT_INSTALL_DIR", t.TempDir())
	var got []Minute
	fail := true
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/pca/push" || r.Header.Get("x-sync-key") != "SEC" {
			w.WriteHeader(401)
			return
		}
		if fail {
			w.WriteHeader(500)
			io.WriteString(w, "down")
			return
		}
		var b struct{ Mins []Minute }
		json.NewDecoder(r.Body).Decode(&b)
		got = append(got, b.Mins...)
		io.WriteString(w, `{"ok":true}`)
	}))
	defer srv.Close()
	q := &queue{}
	ms := make([]Minute, 4500)
	for i := range ms {
		ms[i] = Minute{T: time.Unix(int64(i*60), 0).Format(time.RFC3339), A: "x.exe"}
	}
	q.add(ms)
	if _, err := q.send(srv.URL, "SEC"); err == nil || !strings.Contains(err.Error(), "500") {
		t.Fatal("expected failure", err)
	}
	q2 := &queue{}
	q2.load()
	if len(q2.mins) != 4500 {
		t.Fatal("not kept on disk", len(q2.mins))
	}
	fail = false
	n, err := q2.send(srv.URL, "SEC")
	if err != nil || n != 4500 || len(got) != 4500 || len(q2.mins) != 0 {
		t.Fatal(n, err, len(got), len(q2.mins))
	}
}

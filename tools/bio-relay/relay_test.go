package main

import (
	"encoding/base64"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestParseCode(t *testing.T) {
	site := base64.RawURLEncoding.EncodeToString([]byte("https://zt.example"))
	erp, sec, err := parseCode("  ZTB1." + site + ".abcdefghijklmnopqrstuvwxyz \n")
	if err != nil || erp != "https://zt.example" || sec != "abcdefghijklmnopqrstuvwxyz" {
		t.Fatal(erp, sec, err)
	}
	for _, bad := range []string{"", "ZTS1." + site + ".abcdefghijklmnopqrstuvwxyz", "ZTB1." + base64.RawURLEncoding.EncodeToString([]byte("http://plain")) + ".abcdefghijklmnopqrstuvwxyz", "ZTB1.x.short"} {
		if _, _, err := parseCode(bad); err == nil {
			t.Fatal("should refuse", bad)
		}
	}
}

func TestRelayPassesCallsWithKey(t *testing.T) {
	var got *http.Request
	var body string
	erp := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = r
		b, _ := io.ReadAll(r.Body)
		body = string(b)
		if r.Header.Get("x-sync-key") != "secret-key" {
			http.Error(w, "Link key not valid", 401)
			return
		}
		w.Header().Set("Content-Type", "text/plain")
		if r.URL.Path == "/iclock/cdata" && r.Method == "GET" {
			io.WriteString(w, "GET OPTION FROM: "+r.URL.Query().Get("SN"))
			return
		}
		io.WriteString(w, "OK: 1")
	}))
	defer erp.Close()
	r := &relay{erp: erp.URL, secret: "secret-key", pc: "HR-PC"}
	rl := httptest.NewServer(r)
	defer rl.Close()

	res, err := http.Get(rl.URL + "/iclock/cdata?SN=CQZ123&options=all")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(res.Body)
	if string(b) != "GET OPTION FROM: CQZ123" || got.Header.Get("x-bio-ip") != "127.0.0.1" || got.Header.Get("x-sync-pc") != "HR-PC" {
		t.Fatal(string(b), got.Header)
	}
	res, _ = http.Post(rl.URL+"/iclock/cdata?SN=CQZ123&table=ATTLOG&Stamp=9", "text/plain", strings.NewReader("1\t2026-12-02 09:01:00\t0\t1\n"))
	b, _ = io.ReadAll(res.Body)
	if string(b) != "OK: 1" || !strings.Contains(body, "09:01:00") || got.URL.RawQuery != "SN=CQZ123&table=ATTLOG&Stamp=9" {
		t.Fatal(string(b), body, got.URL)
	}
	// the ERP refuses: the machine gets the refusal (and keeps its punches)
	r.secret = "wrong"
	res, _ = http.Post(rl.URL+"/iclock/cdata?SN=CQZ123&table=ATTLOG", "text/plain", strings.NewReader("x"))
	if res.StatusCode != 401 || r.fails.Load() != 1 {
		t.Fatal(res.StatusCode)
	}
	// ERP down: 503, the machine tries again later
	r.erp = "http://127.0.0.1:1"
	res, _ = http.Get(rl.URL + "/iclock/getrequest?SN=CQZ123")
	if res.StatusCode != 503 {
		t.Fatal(res.StatusCode)
	}
	// anything else: a plain page saying it runs
	res, _ = http.Get(rl.URL + "/")
	b, _ = io.ReadAll(res.Body)
	if !strings.Contains(string(b), "running") {
		t.Fatal(string(b))
	}
}

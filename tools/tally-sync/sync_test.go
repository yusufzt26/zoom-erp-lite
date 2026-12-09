package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
	"unicode/utf16"
)

// A fake Tally answering the same kind of XML that TallyPrime sends back
func fakeTally(t *testing.T, reqs *[]string) *httptest.Server {
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		q := string(b)
		*reqs = append(*reqs, q)
		if strings.Contains(q, "<TALLYREQUEST>Import") {
			t.Fatalf("the program must never import into Tally")
		}
		switch {
		case strings.Contains(q, "ZTCompanies"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION><COMPANY NAME="Zoom Technologies 2026-27" RESERVEDNAME=""><NAME TYPE="String">Zoom Technologies 2026-27</NAME></COMPANY></COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "$$GroupSundryDebtors"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION>
			<LEDGER NAME="A One Industries" RESERVEDNAME=""><PARENT TYPE="String">Sundry Debtors</PARENT><CLOSINGBALANCE TYPE="Amount">-387040.00</CLOSINGBALANCE><PARTYGSTIN>27aabca1234b1z5</PARTYGSTIN><ISBILLWISEON>Yes</ISBILLWISEON></LEDGER>
			<LEDGER NAME="Cash Customer &amp; Co" RESERVEDNAME=""><PARENT TYPE="String">Pune Debtors</PARENT><CLOSINGBALANCE TYPE="Amount">-5000.00</CLOSINGBALANCE><ISBILLWISEON>No</ISBILLWISEON></LEDGER>
			</COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "$$GroupSundryCreditors"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION><LEDGER NAME="Kirti Alloys" RESERVEDNAME=""><PARENT TYPE="String">Sundry Creditors</PARENT><CLOSINGBALANCE TYPE="Amount">47200.00</CLOSINGBALANCE><ISBILLWISEON>Yes</ISBILLWISEON></LEDGER></COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "Bills Receivable"):
			// UTF-16 with a stray control character, as some Tally versions send
			s := "\ufeff<ENVELOPE><BILLFIXED><BILLDATE>27-Jul-2026</BILLDATE><BILLREF>Z1607/26-27</BILLREF><BILLPARTY>A One Industries</BILLPARTY></BILLFIXED><BILLCL>-259600.00</BILLCL><BILLDUE>10-Sep-2026</BILLDUE><BILLOVERDUE>77</BILLOVERDUE>" +
				"<BILLFIXED><BILLDATE>3-Nov-2026</BILLDATE><BILLREF>Z1656/26-27&#4;</BILLREF><BILLPARTY>A One Industries</BILLPARTY></BILLFIXED><BILLCL>-127440.00</BILLCL><BILLDUE>18-Dec-2026</BILLDUE><BILLOVERDUE>0</BILLOVERDUE></ENVELOPE>"
			u := utf16.Encode([]rune(s))
			out := make([]byte, 0, len(u)*2)
			for _, c := range u {
				out = append(out, byte(c), byte(c>>8))
			}
			w.Write(out)
		case strings.Contains(q, "Bills Payable"):
			io.WriteString(w, `<ENVELOPE><BILLFIXED><BILLDATE>1-Nov-2026</BILLDATE><BILLREF>INV-880</BILLREF><BILLPARTY>Kirti Alloys</BILLPARTY></BILLFIXED><BILLCL>47200.00</BILLCL><BILLDUE>1-Dec-2026</BILLDUE><BILLOVERDUE>0</BILLOVERDUE></ENVELOPE>`)
		case strings.Contains(q, "$$IsReceipt"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION><VOUCHER REMOTEID="x" VCHTYPE="Receipt"><DATE TYPE="Date">20261120</DATE><GUID>g-1</GUID><VOUCHERNUMBER>410</VOUCHERNUMBER><VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME><PARTYLEDGERNAME>A One Industries</PARTYLEDGERNAME><AMOUNT>50000.00</AMOUNT><NARRATION>NEFT</NARRATION></VOUCHER>
			<VOUCHER><DATE>20250101</DATE><GUID>too-old</GUID><AMOUNT>1</AMOUNT></VOUCHER></COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "$$IsPayment"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION><VOUCHER><DATE>20261118</DATE><GUID>g-2</GUID><VOUCHERNUMBER>220</VOUCHERNUMBER><VOUCHERTYPENAME>Bank Payment</VOUCHERTYPENAME><PARTYLEDGERNAME>Kirti Alloys</PARTYLEDGERNAME><AMOUNT>-30000.00</AMOUNT></VOUCHER></COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "ZTTaxLed"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION><LEDGER NAME="Input CGST 9%"><TAXTYPE>GST</TAXTYPE><GSTDUTYHEAD>Central Tax</GSTDUTYHEAD></LEDGER><LEDGER NAME="Input SGST 9%"><TAXTYPE>GST</TAXTYPE></LEDGER><LEDGER NAME="IGST Input"></LEDGER><LEDGER NAME="TDS on Contract"><TAXTYPE>TDS</TAXTYPE></LEDGER></COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "$$IsPurchase"):
			// item invoice with CGST+SGST, an accounting voucher with IGST, and one from last year (too old)
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION>
			<VOUCHER VCHTYPE="Purchase"><DATE>20261105</DATE><GUID>p-1</GUID><PARTYLEDGERNAME>Kirti Alloys</PARTYLEDGERNAME><AMOUNT>-118000.00</AMOUNT>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Kirti Alloys</LEDGERNAME><ISPARTYLEDGER>Yes</ISPARTYLEDGER><AMOUNT>118000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Purchase GST 18%</LEDGERNAME><AMOUNT>-100000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Input CGST 9%</LEDGERNAME><AMOUNT>-9000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Input SGST 9%</LEDGERNAME><AMOUNT>-9000.00</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER>
			<VOUCHER><DATE>20261020</DATE><GUID>p-2</GUID><PARTYLEDGERNAME>Ravi Steels</PARTYLEDGERNAME>
			<LEDGERENTRIES.LIST><LEDGERNAME>Ravi Steels</LEDGERNAME><AMOUNT>59000.00</AMOUNT></LEDGERENTRIES.LIST>
			<LEDGERENTRIES.LIST><LEDGERNAME>Purchase Interstate</LEDGERNAME><AMOUNT>-50000.00</AMOUNT></LEDGERENTRIES.LIST>
			<LEDGERENTRIES.LIST><LEDGERNAME>IGST Input</LEDGERNAME><AMOUNT>-9000.00</AMOUNT></LEDGERENTRIES.LIST></VOUCHER>
			<VOUCHER><DATE>20240101</DATE><GUID>p-old</GUID><AMOUNT>-5</AMOUNT></VOUCHER>
			</COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "$$IsDebitNote"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION><VOUCHER><DATE>20261110</DATE><GUID>d-1</GUID><PARTYLEDGERNAME>Kirti Alloys</PARTYLEDGERNAME>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Kirti Alloys</LEDGERNAME><ISPARTYLEDGER>Yes</ISPARTYLEDGER><AMOUNT>-11800.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Purchase GST 18%</LEDGERNAME><AMOUNT>10000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Input CGST 9%</LEDGERNAME><AMOUNT>900.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Input SGST 9%</LEDGERNAME><AMOUNT>900.00</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "ZTPartyVch"):
			// sales invoice (item mode: LEDGERENTRIES only), a purchase in two bill-wise lines, a payment, the same voucher twice, one too old
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION>
			<VOUCHER VCHTYPE="Sales"><DATE>20261003</DATE><GUID>s-1</GUID><VOUCHERNUMBER>Z1607/26-27</VOUCHERNUMBER><VOUCHERTYPENAME>Sales</VOUCHERTYPENAME><NARRATION>ZT2377 inserts</NARRATION>
			<LEDGERENTRIES.LIST><LEDGERNAME>A One Industries</LEDGERNAME><AMOUNT>-1000.00</AMOUNT></LEDGERENTRIES.LIST>
			<LEDGERENTRIES.LIST><LEDGERNAME>Sales GST 18%</LEDGERNAME><AMOUNT>847.46</AMOUNT></LEDGERENTRIES.LIST>
			<LEDGERENTRIES.LIST><LEDGERNAME>Output CGST 9%</LEDGERNAME><AMOUNT>76.27</AMOUNT></LEDGERENTRIES.LIST>
			<LEDGERENTRIES.LIST><LEDGERNAME>Output SGST 9%</LEDGERNAME><AMOUNT>76.27</AMOUNT></LEDGERENTRIES.LIST></VOUCHER>
			<VOUCHER VCHTYPE="Sales"><DATE>20261003</DATE><GUID>s-1</GUID><LEDGERENTRIES.LIST><LEDGERNAME>A One Industries</LEDGERNAME><AMOUNT>-1000.00</AMOUNT></LEDGERENTRIES.LIST></VOUCHER>
			<VOUCHER><DATE>20261105</DATE><GUID>p-1</GUID><VOUCHERNUMBER>88</VOUCHERNUMBER><VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Kirti Alloys</LEDGERNAME><AMOUNT>100000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Kirti Alloys</LEDGERNAME><AMOUNT>18000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Purchase GST 18%</LEDGERNAME><AMOUNT>-100000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Input CGST 9%</LEDGERNAME><AMOUNT>-9000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Input SGST 9%</LEDGERNAME><AMOUNT>-9000.00</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER>
			<VOUCHER><DATE>20261118</DATE><GUID>g-2</GUID><VOUCHERNUMBER>220</VOUCHERNUMBER><VOUCHERTYPENAME>Bank Payment</VOUCHERTYPENAME>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>Kirti Alloys</LEDGERNAME><AMOUNT>-30000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
			<ALLLEDGERENTRIES.LIST><LEDGERNAME>HDFC Bank</LEDGERNAME><AMOUNT>30000.00</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER>
			<VOUCHER><DATE>20200101</DATE><GUID>old</GUID><ALLLEDGERENTRIES.LIST><LEDGERNAME>Kirti Alloys</LEDGERNAME><AMOUNT>-5.00</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER>
			</COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "ZTAccGroups"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION>
			<GROUP NAME="Sundry Debtors" RESERVEDNAME="Sundry Debtors"><PARENT>Current Assets</PARENT><ISREVENUE>No</ISREVENUE><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE></GROUP>
			<GROUP NAME="Current Assets" RESERVEDNAME="Current Assets"><PARENT>&#4; Primary</PARENT><ISREVENUE>No</ISREVENUE><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE></GROUP>
			<GROUP NAME="Sales Accounts" RESERVEDNAME="Sales Accounts"><PARENT>&#4; Primary</PARENT><ISREVENUE>Yes</ISREVENUE><AFFECTSGROSSPROFIT>Yes</AFFECTSGROSSPROFIT><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE></GROUP>
			</COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "ZTAccLedgers") && strings.Contains(q, "<SVFROMDATE>"+tdate(fyStart(time.Now()).AddDate(-1, 0, 0))+"</SVFROMDATE>"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION>
			<LEDGER NAME="A One Industries"><PARENT>Sundry Debtors</PARENT><OPENINGBALANCE>-1000.00</OPENINGBALANCE><CLOSINGBALANCE>-2000.00</CLOSINGBALANCE></LEDGER>
			<LEDGER NAME="Old Sales"><PARENT>Sales Accounts</PARENT><CLOSINGBALANCE>500.00</CLOSINGBALANCE></LEDGER>
			</COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "ZTAccLedgers"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION>
			<LEDGER NAME="A One Industries"><PARENT>Sundry Debtors</PARENT><OPENINGBALANCE>-2000.00</OPENINGBALANCE><CLOSINGBALANCE>-387040.00</CLOSINGBALANCE></LEDGER>
			<LEDGER NAME="Sales GST 18%"><PARENT>Sales Accounts</PARENT><OPENINGBALANCE></OPENINGBALANCE><CLOSINGBALANCE>385040.00</CLOSINGBALANCE></LEDGER>
			<LEDGER NAME="Unused"><PARENT>Sales Accounts</PARENT></LEDGER>
			</COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "ZTAccStock") && strings.Contains(q, "<SVTODATE>"+tdate(fyStart(time.Now()).AddDate(0, 0, -1))+"</SVTODATE>"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION><STOCKITEM NAME="Steel"><CLOSINGVALUE>-4000.00</CLOSINGVALUE></STOCKITEM></COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "ZTAccStock") && strings.Contains(q, "<SVTODATE>"+tdate(fyStart(time.Now()).AddDate(-1, 0, -1))+"</SVTODATE>"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION><STOCKITEM NAME="Steel"><CLOSINGVALUE>-3000.00</CLOSINGVALUE></STOCKITEM></COLLECTION></DATA></BODY></ENVELOPE>`)
		case strings.Contains(q, "ZTAccStock"):
			io.WriteString(w, `<ENVELOPE><BODY><DATA><COLLECTION><STOCKITEM NAME="Steel"><CLOSINGVALUE>-12000.50</CLOSINGVALUE></STOCKITEM><STOCKITEM NAME="Inserts"><CLOSINGVALUE>-1000.00</CLOSINGVALUE></STOCKITEM></COLLECTION></DATA></BODY></ENVELOPE>`)
		default:
			io.WriteString(w, `<RESPONSE><LINEERROR>Unknown request</LINEERROR></RESPONSE>`)
		}
	}))
}

func TestSync(t *testing.T) {
	os.Setenv("ZT_INSTALL_DIR", t.TempDir())
	var reqs []string
	tally := fakeTally(t, &reqs)
	defer tally.Close()
	var got Payload
	var key string
	var parts []ledgerPart
	erp := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key = r.Header.Get("x-sync-key")
		if strings.HasSuffix(r.URL.Path, "/tally/ledgers") {
			var lp ledgerPart
			json.NewDecoder(r.Body).Decode(&lp)
			parts = append(parts, lp)
			io.WriteString(w, `{"ok":true}`)
			return
		}
		json.NewDecoder(r.Body).Decode(&got)
		io.WriteString(w, `{"ok":true,"changed":7}`)
	}))
	defer erp.Close()
	enc, _ := protect([]byte("secret-123456789012345"))
	c := &Config{ERP: erp.URL, Tally: tally.URL, Key: b64(enc), Companies: []string{"Old Company 2025-26"}}
	msg, err := syncOnce(c, t.Logf)
	if err != nil {
		t.Fatal(err)
	}
	t.Log(msg)
	if key != "secret-123456789012345" {
		t.Fatalf("key %q", key)
	}
	if len(got.Companies) != 2 {
		t.Fatalf("companies %d", len(got.Companies))
	}
	co := got.Companies[0]
	if !co.OK || co.Name != "Zoom Technologies 2026-27" {
		t.Fatalf("company %+v", co)
	}
	if got.Companies[1].OK || got.Companies[1].Error != "Company not open in Tally" {
		t.Fatalf("closed company must be reported: %+v", got.Companies[1])
	}
	if len(co.Bills) != 3 || co.Bills[0].L != "A One Industries" || co.Bills[0].Due != 259600 || co.Bills[0].D != "2026-07-27" || co.Bills[0].DueOn != "2026-09-10" {
		t.Fatalf("bills %+v", co.Bills)
	}
	if co.Bills[1].Ref != "Z1656/26-27" {
		t.Fatalf("control character not removed: %q", co.Bills[1].Ref)
	}
	if co.Bills[2].K != "sup" || co.Bills[2].Due != 47200 {
		t.Fatalf("supplier bill %+v", co.Bills[2])
	}
	if len(co.Ledgers) != 3 || co.Ledgers[0].Due != 387040 || co.Ledgers[0].Gst != "27AABCA1234B1Z5" || co.Ledgers[1].N != "Cash Customer & Co" || co.Ledgers[1].Due != 5000 || co.Ledgers[2].Due != 47200 {
		t.Fatalf("ledgers %+v", co.Ledgers)
	}
	if len(co.Vch) != 2 || co.Vch[0].T != "rcpt" || co.Vch[0].Amt != 50000 || co.Vch[1].T != "pay" || co.Vch[1].Amt != 30000 || co.Vch[1].Vt != "Bank Payment" {
		t.Fatalf("vouchers %+v", co.Vch)
	}
	want := []PurMonth{{M: "2026-11", T: "dn", Amt: 11800, Net: 10000, N: 1}, {M: "2026-10", T: "pur", Amt: 59000, Net: 50000, N: 1}, {M: "2026-11", T: "pur", Amt: 118000, Net: 100000, N: 1}}
	if !co.PurOK || len(co.Pur) != 3 || co.Pur[0] != want[0] || co.Pur[1] != want[1] || co.Pur[2] != want[2] {
		t.Fatalf("purchases %+v", co.Pur)
	}
	a := co.Acc
	if a == nil {
		t.Fatalf("accounts not read: %s", co.AccErr)
	}
	if len(a.Groups) != 3 || a.Groups[1].P != "" || a.Groups[0].P != "Current Assets" || !a.Groups[2].Rev || !a.Groups[2].Gp || !a.Groups[0].Dr {
		t.Fatalf("groups %+v", a.Groups)
	}
	if len(a.Ledgers) != 3 || a.Ledgers[0] != (AccLedger{N: "A One Industries", G: "Sundry Debtors", Op: 2000, Cl: 387040, Pop: 1000, Pcl: 2000}) || a.Ledgers[1].Cl != -385040 || a.Ledgers[2].N != "Old Sales" || a.Ledgers[2].Pcl != -500 {
		t.Fatalf("ledgers %+v", a.Ledgers)
	}
	if a.Stock.Cl != 13000.5 || a.Stock.Items != 2 || a.Stock.Pcl != 4000 || a.Stock.Ppcl != 3000 || a.StockErr != "" {
		t.Fatalf("stock %+v %s", a.Stock, a.StockErr)
	}
	if co.LedErr != "" || len(parts) != 1 || !parts[0].Last || parts[0].Co != co.Name || len(parts[0].Keep) != 2 {
		t.Fatalf("party ledgers not sent: %s %+v", co.LedErr, parts)
	}
	l := &PartyBook{From: parts[0].From, To: parts[0].To, Off: parts[0].Off, Parties: parts[0].Parties}
	if l.Off != 0 || len(l.Parties) != 2 || l.From != got.PurFrom {
		t.Fatalf("party book %+v", l)
	}
	p0, p1 := l.Parties[0], l.Parties[1]
	if p0.N != "A One Industries" || p0.K != "cust" || p0.Op != 1000 || p0.Cl != 2000 || len(p0.E) != 1 ||
		p0.E[0] != (PEnt{D: "2026-10-03", No: "Z1607/26-27", Vt: "Sales", Dr: 1000, By: "Sales GST 18%", Nar: "ZT2377 inserts"}) {
		t.Fatalf("customer ledger %+v", p0)
	}
	if p1.N != "Kirti Alloys" || p1.K != "sup" || len(p1.E) != 2 || p1.E[0].Dr != -118000 || p1.E[0].By != "Purchase GST 18%" || p1.E[1].Dr != 30000 || p1.E[1].By != "HDFC Bank" || p1.E[1].Vt != "Bank Payment" {
		t.Fatalf("supplier ledger %+v", p1)
	}
	if c.AccAt == "" {
		t.Fatal("accounts time not saved")
	}
	if got.PurFrom == "" || got.PurFrom > "2026-04-01" {
		t.Fatalf("purFrom %q", got.PurFrom)
	}
	for _, q := range reqs {
		if !strings.Contains(q, "Export") {
			t.Fatalf("not an export request: %s", q)
		}
	}
	if len(c.Companies) != 2 {
		t.Fatalf("seen companies not saved: %v", c.Companies)
	}
}

func TestTallyClosed(t *testing.T) {
	os.Setenv("ZT_INSTALL_DIR", t.TempDir())
	var got Payload
	erp := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		json.NewDecoder(r.Body).Decode(&got)
		io.WriteString(w, `{"ok":true,"changed":0}`)
	}))
	defer erp.Close()
	enc, _ := protect([]byte("k"))
	c := &Config{ERP: erp.URL, Tally: "http://127.0.0.1:1", Key: b64(enc), Companies: []string{"Zoom"}}
	_, err := syncOnce(c, t.Logf)
	if err == nil || !strings.Contains(got.Error, "not open") || len(got.Companies) != 1 || got.Companies[0].OK {
		t.Fatalf("Tally closed must still tell the ERP: %v %+v", err, got)
	}
}

func TestSignFix(t *testing.T) {
	L := []Ledger{{N: "A", K: "cust", Due: -1000}, {N: "B", K: "cust", Due: -500}}
	B := []Bill{{K: "cust", L: "A", Due: 1000}, {K: "cust", L: "B", Due: 500}}
	if !fixLedgerSign(L, B) || L[0].Due != 1000 {
		t.Fatalf("sign not fixed %+v", L)
	}
	if fixLedgerSign(L, B) {
		t.Fatal("must not flip back")
	}
}

func TestPurFrom(t *testing.T) {
	for in, want := range map[string]string{"2026-11-28": "2025-04-01", "2027-03-31": "2025-04-01", "2027-04-01": "2026-04-01"} {
		d, _ := time.Parse("2006-01-02", in)
		if s := purFrom(d).Format("2006-01-02"); s != want {
			t.Errorf("purFrom(%s)=%s", in, s)
		}
	}
}

func TestFyStart(t *testing.T) {
	for in, want := range map[string]string{"2026-11-28": "2026-04-01", "2027-03-31": "2026-04-01", "2027-04-01": "2027-04-01"} {
		d, _ := time.Parse("2006-01-02", in)
		if s := fyStart(d).Format("2006-01-02"); s != want {
			t.Errorf("fyStart(%s)=%s", in, s)
		}
	}
}

func TestBits(t *testing.T) {
	for in, want := range map[string]float64{"-1234.50": -1234.5, "1,234.50 Dr": -1234.5, "1,234.50 Cr": 1234.5, "(-)99": -99, "": 0} {
		if amount(in) != want {
			t.Errorf("amount(%q)=%v", in, amount(in))
		}
	}
	for in, want := range map[string]string{"20261101": "2026-11-01", "1-Nov-2026": "2026-11-01", "01-Nov-26": "2026-11-01", "x": ""} {
		if isoDate(in) != want {
			t.Errorf("isoDate(%q)=%v", in, isoDate(in))
		}
	}
	e, s, err := parseCode(" ZTS1.aHR0cHM6Ly96b29tLWVycC1saXRlLm5ldGxpZnkuYXBw.abcdefghijklmnopqrstuvwxyz012345 ")
	if err != nil || e != "https://zoom-erp-lite.netlify.app" || s != "abcdefghijklmnopqrstuvwxyz012345" {
		t.Fatalf("parseCode %v %v %v", e, s, err)
	}
	if _, _, err := parseCode("hello"); err == nil {
		t.Fatal("bad code accepted")
	}
}

// ZT_E2E_ERP=http://localhost:8899 ZT_E2E_KEY=... go test -run E2E : fake Tally -> real ERP API
func TestE2E(t *testing.T) {
	if os.Getenv("ZT_E2E_ERP") == "" {
		t.Skip("set ZT_E2E_ERP")
	}
	os.Setenv("ZT_INSTALL_DIR", t.TempDir())
	var reqs []string
	tally := fakeTally(t, &reqs)
	defer tally.Close()
	erp, secret, err := parseCode(os.Getenv("ZT_E2E_KEY"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := erpPost(erp, secret, "tally/ping", map[string]any{}); err != nil {
		t.Fatal(err)
	}
	enc, _ := protect([]byte(secret))
	msg, err := syncOnce(&Config{ERP: erp, Tally: tally.URL, Key: b64(enc)}, t.Logf)
	if err != nil {
		t.Fatal(err)
	}
	t.Log(msg)
}

func TestSplitLedgers(t *testing.T) {
	b := &PartyBook{From: "2025-04-01", To: "2026-12-09"}
	long := strings.Repeat("x", 100)
	for i := 0; i < 50; i++ {
		p := PartyLed{N: "Party " + itoaT(i), K: "cust"}
		for j := 0; j < 400; j++ {
			p.E = append(p.E, PEnt{D: "2026-01-01", No: "1", Vt: "Sales", Dr: 1, By: "Sales", Nar: long})
		}
		b.Parties = append(b.Parties, p)
	}
	parts := splitLedgers("Zoom", b)
	if len(parts) < 2 {
		t.Fatalf("not split: %d parts", len(parts))
	}
	n := 0
	for i, p := range parts {
		j, _ := json.Marshal(p)
		if len(j) > ledgerPartBytes+200000 {
			t.Fatalf("part %d too big: %d", i, len(j))
		}
		if p.Last != (i == len(parts)-1) || (p.Keep != nil) != p.Last {
			t.Fatalf("only the last part closes the company")
		}
		n += len(p.Parties)
	}
	if n != 50 || len(parts[len(parts)-1].Keep) != 50 {
		t.Fatalf("parties lost: %d", n)
	}
	if cut("  a   b\n c ", 3) != "a b" {
		t.Fatalf("cut %q", cut("  a   b\n c ", 3))
	}
}

func itoaT(i int) string { return string(rune('A'+i/26)) + string(rune('a'+i%26)) }

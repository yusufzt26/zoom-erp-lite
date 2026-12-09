package main

// Party ledgers (sync 1.3): every voucher line that touches a customer (Sundry Debtors) or supplier (Sundry Creditors)
// ledger, from 1 April of last financial year to today, with each party's opening balance on that first day and its
// closing balance today. The ERP shows them as Accounts > Party ledger, the same entries Tally shows in its ledger.
// Read with the final-accounts figures, about once an hour. Export requests only; nothing in Tally is changed.

import (
	"encoding/json"
	"fmt"
	"math"
	"sort"
	"strings"
	"time"
)

// One line of a party's ledger. Dr is debit-positive (a sale to a customer or a payment to a supplier is a debit).
type PEnt struct {
	D   string  `json:"d"`
	No  string  `json:"no,omitempty"`
	Vt  string  `json:"vt,omitempty"`
	Dr  float64 `json:"dr"`
	By  string  `json:"by,omitempty"` // the other side of the voucher, as Tally prints it under Particulars
	Nar string  `json:"nar,omitempty"`
	G   string  `json:"-"`
}

// One party ledger: opening on From (debit positive), closing today, every entry in between, oldest first
type PartyLed struct {
	N  string  `json:"n"`
	K  string  `json:"k"`
	Op float64 `json:"op"`
	Cl float64 `json:"cl"`
	E  []PEnt  `json:"e"`
}

type PartyBook struct {
	From    string     `json:"from"`
	To      string     `json:"to"`
	Parties []PartyLed `json:"parties"`
	Off     int        `json:"off"` // parties whose opening + entries does not come to Tally's closing balance
}

const r2 = 100.0

func round2(v float64) float64 { return math.Round(v*r2) / r2 }

// PartyLedgers reads every voucher between from and to and keeps the lines of the party ledgers in kindOf.
func (t *tallyClient) PartyLedgers(company string, from, to time.Time, kindOf map[string]string) (*PartyBook, error) {
	bal, _, _, err := t.accLedgers(company, from, to)
	if err != nil {
		return nil, err
	}
	fromS, toS := from.Format("2006-01-02"), to.Format("2006-01-02")
	ents := map[string][]PEnt{}
	seen := map[string]bool{}
	// one request per financial year, so no single answer from Tally gets too big
	for a := from; !a.After(to); {
		b := fyStart(a).AddDate(1, 0, -1)
		if b.After(to) {
			b = to
		}
		r, err := t.post(collectionReq("ZTPartyVch", company, a, b,
			`<COLLECTION NAME="ZTPartyVch" ISMODIFY="No"><TYPE>Voucher</TYPE><FETCH>GUID,Date,VoucherNumber,VoucherTypeName,Narration,`+
				`AllLedgerEntries.LedgerName,AllLedgerEntries.Amount,LedgerEntries.LedgerName,LedgerEntries.Amount</FETCH><FILTER>ZTPartyVchF</FILTER></COLLECTION>`+
				`<SYSTEM TYPE="Formulae" NAME="ZTPartyVchF">NOT $IsCancelled AND NOT $IsOptional</SYSTEM>`))
		if err != nil {
			return nil, err
		}
		r.walk(func(n *node) {
			if n.Name != "VOUCHER" {
				return
			}
			d := isoDate(n.val("DATE"))
			if d == "" || d < fromS || d > toS {
				return
			}
			g := n.val("GUID")
			if g != "" {
				if seen[g] {
					return
				}
				seen[g] = true
			}
			var lines []*node
			for _, want := range []string{"ALLLEDGERENTRIES.LIST", "LEDGERENTRIES.LIST"} {
				for _, k := range n.Kids {
					if k.Name == want {
						lines = append(lines, k)
					}
				}
				if len(lines) > 0 {
					break
				}
			}
			type ln struct {
				name string
				dr   float64
			}
			var L []ln
			for _, l := range lines {
				name := strings.TrimSpace(l.val("LEDGERNAME"))
				if name == "" {
					continue
				}
				L = append(L, ln{name, -amount(l.val("AMOUNT"))}) // Tally's XML has debit negative
			}
			vt := n.val("VOUCHERTYPENAME")
			if vt == "" {
				vt = n.Attr["VCHTYPE"]
			}
			// a party can appear on more than one line of a voucher (bill-wise splits): add its lines up
			sum := map[string]float64{}
			var order []string
			for _, l := range L {
				if kindOf[l.name] == "" {
					continue
				}
				if _, ok := sum[l.name]; !ok {
					order = append(order, l.name)
				}
				sum[l.name] += l.dr
			}
			for _, p := range order {
				dr := round2(sum[p])
				if dr == 0 {
					continue
				}
				// Particulars: the biggest line on the other side (credit side for a debit to the party, and the other way round)
				by, big := "", 0.0
				for _, l := range L {
					if l.name == p || (dr > 0) == (l.dr > 0) {
						continue
					}
					if a := math.Abs(l.dr); a > big {
						by, big = l.name, a
					}
				}
				ents[p] = append(ents[p], PEnt{D: d, No: n.val("VOUCHERNUMBER"), Vt: vt, Dr: dr, By: by, Nar: cut(n.val("NARRATION"), 120), G: g})
			}
		})
		a = b.AddDate(0, 0, 1)
	}
	book := &PartyBook{From: fromS, To: toS, Parties: []PartyLed{}}
	names := make([]string, 0, len(kindOf))
	for p := range kindOf {
		names = append(names, p)
	}
	sort.Strings(names)
	for _, p := range names {
		b, E := bal[p], ents[p]
		if b[0] == 0 && b[1] == 0 && len(E) == 0 {
			continue
		}
		sort.SliceStable(E, func(i, j int) bool { return E[i].D < E[j].D })
		if E == nil {
			E = []PEnt{}
		}
		tot := b[0]
		for _, e := range E {
			tot += e.Dr
		}
		if b[2] == 1 && math.Abs(tot-b[1]) >= 1 {
			book.Off++
		}
		book.Parties = append(book.Parties, PartyLed{N: p, K: kindOf[p], Op: round2(b[0]), Cl: round2(b[1]), E: E})
	}
	return book, nil
}

func ledSay(co Company) string {
	if co.Led == nil {
		return "party ledgers not read (" + co.LedErr + ")"
	}
	n := 0
	for _, p := range co.Led.Parties {
		n += len(p.E)
	}
	s := fmt.Sprintf("%d party ledgers with %d entries", len(co.Led.Parties), n)
	if co.Led.Off > 0 {
		s += fmt.Sprintf(", %d do not add up to Tally's closing balance", co.Led.Off)
	}
	return s
}

func cut(s string, n int) string {
	s = strings.Join(strings.Fields(s), " ")
	r := []rune(s)
	if len(r) > n {
		return string(r[:n])
	}
	return s
}

// ledgerPart is one request to /api/tally/ledgers. The last part of a company carries Keep (every party name read),
// so the ERP can remove ledgers that are no longer in Tally.
type ledgerPart struct {
	Co      string     `json:"co"`
	From    string     `json:"from"`
	To      string     `json:"to"`
	Off     int        `json:"off"`
	Parties []PartyLed `json:"parties"`
	Keep    []string   `json:"keep,omitempty"`
	Last    bool       `json:"last"`
}

const ledgerPartBytes = 1500000 // well under the ERP's request size limit

// splitLedgers cuts one company's party ledgers into requests of about ledgerPartBytes each
func splitLedgers(co string, b *PartyBook) []ledgerPart {
	var parts []ledgerPart
	cur := ledgerPart{Co: co, From: b.From, To: b.To, Off: b.Off, Parties: []PartyLed{}}
	size := 0
	keep := make([]string, 0, len(b.Parties))
	for _, p := range b.Parties {
		keep = append(keep, p.N)
		j, _ := json.Marshal(p)
		if size > 0 && size+len(j) > ledgerPartBytes {
			parts = append(parts, cur)
			cur = ledgerPart{Co: co, From: b.From, To: b.To, Off: b.Off, Parties: []PartyLed{}}
			size = 0
		}
		cur.Parties = append(cur.Parties, p)
		size += len(j)
	}
	cur.Keep, cur.Last = keep, true
	return append(parts, cur)
}

// sendLedgers sends the party ledgers read this time. A failure here does not undo the main sync: the ERP keeps the last ledgers.
func sendLedgers(erp, secret string, cos []Company, say func(string, ...any)) error {
	for _, co := range cos {
		if !co.OK || co.Led == nil {
			continue
		}
		parts := splitLedgers(co.Name, co.Led)
		for i, part := range parts {
			say("  Sending party ledgers of %s (%d of %d) ...", co.Name, i+1, len(parts))
			if _, err := erpPost(erp, secret, "tally/ledgers", part); err != nil {
				return err
			}
		}
	}
	return nil
}

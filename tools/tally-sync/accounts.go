package main

// Final accounts: every ledger's balance, the group tree and the closing stock value, so the ERP can show
// Trial Balance, Profit & Loss, Trading Account and Balance Sheet (this year and last year).
// Like everything else here these are Export requests only; nothing in Tally is changed.

import (
	"math"
	"strings"
	"time"
)

type AccGroup struct {
	N   string `json:"n"`
	P   string `json:"p"`             // parent group ("" for a primary group)
	R   string `json:"r,omitempty"`   // Tally's reserved name (the 28 built-in groups)
	Rev bool   `json:"rev,omitempty"` // revenue group (Profit & Loss), else Balance Sheet
	Gp  bool   `json:"gp,omitempty"`  // affects gross profit (Trading Account)
	Dr  bool   `json:"dr,omitempty"`  // debit nature (assets, expenses)
}

// Amounts are debit-positive (credit balances are negative)
type AccLedger struct {
	N   string  `json:"n"`
	G   string  `json:"g"`
	Op  float64 `json:"op"`  // opening on the first day of this financial year
	Cl  float64 `json:"cl"`  // closing today
	Pop float64 `json:"pop"` // opening on the first day of last financial year
	Pcl float64 `json:"pcl"` // closing on the last day of last financial year
}

type AccStock struct {
	Items int     `json:"items"`
	Cl    float64 `json:"cl"`   // closing stock value today
	Pcl   float64 `json:"pcl"`  // on the last day of last financial year (= this year's opening stock)
	Ppcl  float64 `json:"ppcl"` // on the last day of the year before (= last year's opening stock)
}

type Accounts struct {
	FyFrom   string      `json:"fyFrom"`
	AsOn     string      `json:"asOn"`
	PrevFrom string      `json:"prevFrom"`
	PrevTo   string      `json:"prevTo"`
	Groups   []AccGroup  `json:"groups"`
	Ledgers  []AccLedger `json:"ledgers"`
	Stock    AccStock    `json:"stock"`
	StockErr string      `json:"stockErr,omitempty"`
}

// First day of the financial year (1 April) that the date falls in
func fyStart(d time.Time) time.Time {
	y := d.Year()
	if d.Month() < 4 {
		y--
	}
	return time.Date(y, 4, 1, 0, 0, 0, 0, d.Location())
}

func objName(n *node) string {
	name := strings.TrimSpace(n.Attr["NAME"])
	if name == "" {
		name = n.val("NAME")
	}
	return name
}

func (t *tallyClient) accGroups(company string) ([]AccGroup, error) {
	r, err := t.post(collectionReq("ZTAccGroups", company, time.Time{}, time.Time{},
		`<COLLECTION NAME="ZTAccGroups" ISMODIFY="No"><TYPE>Group</TYPE><FETCH>Name,Parent,IsRevenue,AffectsGrossProfit,IsDeemedPositive</FETCH></COLLECTION>`))
	if err != nil {
		return nil, err
	}
	var out []AccGroup
	r.walk(func(n *node) {
		if n.Name != "GROUP" {
			return
		}
		name := objName(n)
		if name == "" {
			return
		}
		p := n.val("PARENT")
		if strings.EqualFold(p, "Primary") {
			p = ""
		}
		out = append(out, AccGroup{N: name, P: p, R: strings.TrimSpace(n.Attr["RESERVEDNAME"]), Rev: yes(n.val("ISREVENUE")), Gp: yes(n.val("AFFECTSGROSSPROFIT")), Dr: yes(n.val("ISDEEMEDPOSITIVE"))})
	})
	return out, nil
}

// All ledgers with opening and closing balance for one period
func (t *tallyClient) accLedgers(company string, from, to time.Time) (map[string][3]float64, []string, map[string]string, error) {
	r, err := t.post(collectionReq("ZTAccLedgers", company, from, to,
		`<COLLECTION NAME="ZTAccLedgers" ISMODIFY="No"><TYPE>Ledger</TYPE><FETCH>Name,Parent,OpeningBalance,ClosingBalance</FETCH></COLLECTION>`))
	if err != nil {
		return nil, nil, nil, err
	}
	bal := map[string][3]float64{}
	par := map[string]string{}
	var order []string
	r.walk(func(n *node) {
		if n.Name != "LEDGER" {
			return
		}
		name := objName(n)
		if name == "" {
			return
		}
		if _, ok := bal[name]; !ok {
			order = append(order, name)
		}
		// Tally's XML has debit negative; here debit is positive
		bal[name] = [3]float64{-amount(n.val("OPENINGBALANCE")), -amount(n.val("CLOSINGBALANCE")), 1}
		par[name] = n.val("PARENT")
	})
	return bal, order, par, nil
}

// Value of all stock items on a date (Tally's own valuation method)
func (t *tallyClient) stockValue(company string, from, to time.Time) (float64, int, error) {
	r, err := t.post(collectionReq("ZTAccStock", company, from, to,
		`<COLLECTION NAME="ZTAccStock" ISMODIFY="No"><TYPE>StockItem</TYPE><FETCH>Name,ClosingValue</FETCH></COLLECTION>`))
	if err != nil {
		return 0, 0, err
	}
	var sum float64
	n := 0
	r.walk(func(x *node) {
		if x.Name != "STOCKITEM" {
			return
		}
		n++
		sum += amount(x.val("CLOSINGVALUE"))
	})
	return math.Round(math.Abs(sum)*100) / 100, n, nil
}

func (t *tallyClient) ReadAccounts(company string, now time.Time) (*Accounts, error) {
	fy := fyStart(now)
	pf := fy.AddDate(-1, 0, 0)
	pt := fy.AddDate(0, 0, -1)
	G, err := t.accGroups(company)
	if err != nil {
		return nil, err
	}
	cur, order, par, err := t.accLedgers(company, fy, now)
	if err != nil {
		return nil, err
	}
	prev, porder, ppar, err := t.accLedgers(company, pf, pt)
	if err != nil {
		return nil, err
	}
	for _, n := range porder { // a ledger used last year and deleted since still belongs in last year's figures
		if _, ok := cur[n]; !ok {
			order = append(order, n)
			par[n] = ppar[n]
		}
	}
	a := &Accounts{FyFrom: fy.Format("2006-01-02"), AsOn: now.Format("2006-01-02"), PrevFrom: pf.Format("2006-01-02"), PrevTo: pt.Format("2006-01-02"), Groups: G, Ledgers: []AccLedger{}}
	for _, n := range order {
		c, p := cur[n], prev[n]
		l := AccLedger{N: n, G: par[n], Op: c[0], Cl: c[1], Pop: p[0], Pcl: p[1]}
		if l.Op == 0 && l.Cl == 0 && l.Pop == 0 && l.Pcl == 0 {
			continue
		}
		a.Ledgers = append(a.Ledgers, l)
	}
	// stock is extra: a company without inventory, or a slow valuation, still sends the ledgers
	var serr error
	if v, n, err := t.stockValue(company, fy, now); err != nil {
		serr = err
	} else {
		a.Stock.Cl, a.Stock.Items = v, n
		if v, _, err := t.stockValue(company, pf, pt); err == nil {
			a.Stock.Pcl = v
			if v, _, err := t.stockValue(company, pf.AddDate(-1, 0, 0), pf.AddDate(0, 0, -1)); err == nil {
				a.Stock.Ppcl = v
			}
		} else {
			serr = err
		}
	}
	if serr != nil {
		a.StockErr = serr.Error()
	}
	return a, nil
}

// ============================================================================
//  ALPHA ELA — FULL ECONOMICS  (ported from the model's per-field waterfall)
//  20-year model, 2025-2044. Reproduces each field tab's cash-flow columns and
//  the PORTFOLIO SUMMARY aggregation. Reconciled number-for-number to the model.
// ============================================================================
(function (global) {
  "use strict";
  const FE = (typeof require !== "undefined") ? require("./field_econ.js").FIELD_ECON
            : global.FIELD_ECON;

  const YEARS = []; for (let y = 2025; y <= 2044; y++) YEARS.push(y);

  // Per-field annual cash flow, mirroring the field tab columns B,D,E,F,H,J..X.
  // econ: { brent, capexMult, opexMult, discount, gasPrice, royalty, govtDecline }
  // rampScale: multiplies the field's stored scheduled ramp (1.0 = model baseline).
  //   Lets the Phase-1 plateau the user controls flex the whole field ramp.
  function fieldCashflow(fname, econ, rampScale) {
    const f = FE[fname];
    if (!f) return null;
    rampScale = rampScale == null ? 1 : rampScale;
    const rows = YEARS.map((yr, i) => {
      const sched = (f.ramp[i] || 0) * (i <= 1 ? 1 : rampScale); // keep 2025-26 actuals fixed
      const totalProd = Math.min(sched, f.plateau);               // B = min(ramp, plateau)
      const govtBase  = f.baseline * Math.pow(1 - econ.govtDecline, yr - 2025); // D
      const invNet    = Math.max(0, totalProd - govtBase);        // E
      const oilMM     = invNet * 365 / 1e6;                       // F MMbbl/yr
      const gasBCF    = (f.gas[i] || 0) * 365 / 1000;             // G BCF/yr
      const price     = econ.brent - f.qdisc;                     // H realized
      const oilRev    = oilMM * price;                            // J $MM
      const gasRev    = gasBCF * (f.gas[i] > 0 ? econ.gasPrice : 0); // K $MM
      const gross     = oilRev + gasRev;                          // L
      const royalty   = gross * econ.royalty;                     // M
      const netRev    = gross - royalty;                          // N
      const opexRate  = f.opexRate * econ.opexMult;               // O
      const opex      = oilMM * opexRate;                         // P
      const cx        = f.capex[i] || [0, 0, 0];
      const capex     = (cx[0] + cx[1] + cx[2]) * econ.capexMult; // T (Ph2/3 mult=1 in model)
      const cf        = netRev - opex - capex;                    // U
      const disc      = 1 / Math.pow(1 + econ.discount, yr - 2025); // W
      const pv        = cf * disc;                                // X
      return { yr, totalProd, govtBase, invNet, oilMM, gross, royalty, netRev, opex, capex, cf, pv };
    });
    const npv = rows.reduce((s, r) => s + r.pv, 0);
    const irr = irrOf(rows.map(r => r.cf));
    const cumRev = rows.reduce((s, r) => s + r.netRev, 0);
    const totalCapex = rows.reduce((s, r) => s + r.capex, 0);
    const payback = paybackMonths(rows.map(r => r.cf));
    return { rows, npv, irr, cumRev, totalCapex, payback };
  }

  function portfolio(econ, rampScale) {
    const fields = Object.keys(FE);
    const byField = {};
    let npv = 0, capex = 0;
    const cfTot = YEARS.map(() => 0);
    fields.forEach(fn => {
      const r = fieldCashflow(fn, econ, rampScale);
      byField[fn] = r; npv += r.npv; capex += r.totalCapex;
      r.rows.forEach((row, i) => cfTot[i] += row.cf);
    });
    const prodTot = YEARS.map((y, i) => fields.reduce((s, fn) => s + byField[fn].rows[i].totalProd, 0));
    return { years: YEARS, byField, npv, totalCapex: capex, irr: irrOf(cfTot),
             payback: paybackMonths(cfTot), cfTot, prodTot,
             peak: Math.max(...prodTot) };
  }

  function irrOf(cfs) {
    const f = r => cfs.reduce((s, cf, i) => s + cf / Math.pow(1 + r, i), 0);
    let lo = -0.95, hi = 10;
    if (f(lo) * f(hi) > 0) return null;
    for (let k = 0; k < 300; k++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; if (hi - lo < 1e-9) break; }
    return (lo + hi) / 2;
  }
  function paybackMonths(cfs) {
    let cum = 0;
    for (let i = 0; i < cfs.length; i++) { const prev = cum; cum += cfs[i];
      if (cum >= 0 && prev < 0) { const frac = cfs[i] !== 0 ? -prev / cfs[i] : 0; return Math.round((i - 1 + frac) * 12); } }
    return null;
  }

  const API = { fieldCashflow, portfolio, YEARS, FIELD_ECON: FE };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  global.ELAEcon = API;
})(typeof window !== "undefined" ? window : globalThis);

(function (root) {
  'use strict';
  function toCents(value) {
    const text = String(value ?? '').trim().replace(/[$,\s]/g, '');
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
    const [whole, fraction = ''] = text.split('.');
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    return Number.isSafeInteger(cents) ? cents : null;
  }
  function gcd(a, b) { while (b) [a, b] = [b, a % b]; return a; }
  function breakdown(amounts, selected) {
    const denominations = [...new Set(selected)].filter(d => Number.isSafeInteger(d) && d > 0).sort((a,b) => b-a);
    const divisor = denominations.reduce(gcd, 0) || 1;
    const limit = 1000000;
    const eligible = amounts.filter(a => Number.isSafeInteger(a) && a >= 0 && a % divisor === 0 && a / divisor <= limit);
    const max = denominations.length ? eligible.reduce((largest, a) => Math.max(largest, a / divisor), 0) : 0;
    const units = denominations.map(d => d / divisor);
    const dp = new Int32Array(max + 1).fill(-1);
    const choice = new Int16Array(max + 1).fill(-1);
    dp[0] = 0;
    for (let amount = 1; amount <= max; amount++) {
      let best = Infinity;
      for (let i = 0; i < units.length; i++) {
        const before = amount - units[i];
        if (before >= 0 && dp[before] >= 0 && dp[before] + 1 < best) {
          best = dp[before] + 1;
          choice[amount] = i;
        }
      }
      if (Number.isFinite(best)) dp[amount] = best;
    }
    const totals = denominations.map(() => 0);
    let coveredCents = 0, pieces = 0;
    const rows = amounts.map(amount => {
      let reason = '';
      if (!Number.isSafeInteger(amount) || amount < 0) reason = 'Invalid payment amount';
      else if (!denominations.length && amount > 0) reason = 'Select denominations';
      else if (amount / divisor > limit) reason = 'Amount exceeds calculator limit';
      else if (amount % divisor || dp[amount / divisor] < 0) reason = 'Cannot make exact amount';
      if (reason) return {amount, exact:false, counts:null, reason};
      const counts = denominations.map(() => 0);
      let remaining = amount / divisor;
      while (remaining > 0) {
        const i = choice[remaining];
        counts[i]++;
        remaining -= units[i];
      }
      counts.forEach((count, i) => { totals[i] += count; pieces += count; });
      coveredCents += amount;
      return {amount, exact:true, counts, reason:''};
    });
    return {denominations, rows, counts:totals, pieces, coveredCents, exactCount:rows.filter(r => r.exact).length};
  }
  function roundUp(cents, increment) {
    if (!Number.isSafeInteger(cents) || cents < 0 || !Number.isSafeInteger(increment) || increment <= 0) return null;
    const rounded = cents + (increment - cents % increment) % increment;
    return Number.isSafeInteger(rounded) ? rounded : null;
  }
  const api = {toCents, breakdown, roundUp};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CashCalculator = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

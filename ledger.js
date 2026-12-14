"use strict";

const demoLedger = (() => {
  function monthOffset(value, offset) {
    const [year, month] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
  }
  function effective(asset) { return asset.events.filter(event => !event.voided); }
  function voided(asset) { return Boolean(asset.events[0]?.voided); }
  function exit(asset) {
    return effective(asset).find(event => event.kind === "decrease" || event.kind === "liquidation");
  }
  function departmentAt(asset, exclusive) {
    return effective(asset).reduce((dept,event) =>
      event.kind === "transfer" && event.date < exclusive ? event.target : dept, asset.dept);
  }
  function calendarParts(date) {
    const [year, month, day] = date.split("-").map(Number);
    return { month: year * 12 + month - 1, elapsedDays: day-1, days: new Date(Date.UTC(year,month,0)).getUTCDate() };
  }
  function accrued(asset, until) {
    const end = exit(asset)?.date;
    const cutoff = end && end < until ? end : until;
    const basis = BigInt(asset.cost - asset.residual);
    const from = calendarParts(asset.inService ?? asset.date);
    const to = calendarParts(cutoff);
    const days = from.days * to.days;
    const fraction = (to.month-from.month) * days + to.elapsedDays*from.days - from.elapsedDays*to.days;
    if (fraction <= 0) return 0;
    const denominator = BigInt(days * asset.life);
    const numerator = basis * BigInt(fraction);
    const rounded = (2n*numerator + denominator) / (2n*denominator);
    return Number(rounded < basis ? rounded : basis);
  }
  function calculate(assets, month) {
    const first = month + "-01";
    const last = monthOffset(month, 1) + "-01";
    return assets.filter(asset => !voided(asset)).flatMap(asset => {
      const transfers = effective(asset).filter(event => event.kind === "transfer" && event.date >= first && event.date < last);
      let start = first;
      let dept = departmentAt(asset, first);
      const charges = new Map();
      for (const end of [...transfers, { date: last }]) {
        const amount = accrued(asset, end.date) - accrued(asset, start);
        charges.set(dept, (charges.get(dept) ?? 0) + amount);
        start = end.date;
        dept = end.target;
      }
      return [...charges].filter(([,amount]) => amount > 0).map(([department,amount]) => ({
        key: asset.key, code: asset.id, name: asset.name, cost: asset.cost, department, amount
      }));
    });
  }
  function initial(assets, month) {
    assets.forEach((asset,index) => { asset.key ??= "mau-" + (index+1); });
    const periods = [];
    const first = assets.map(asset => asset.date.slice(0,7)).sort()[0] ?? "";
    const lastSeed = monthOffset(month, -2);
    for (let period = first; period && period <= lastSeed; period = monthOffset(period, 1)) {
      periods.push({ month: period, rows: calculate(assets, period), operator: "Dữ liệu mẫu" });
    }
    return { assets, periods, archive: [] };
  }
  function latest(ledger) { return ledger.periods.at(-1)?.month ?? ""; }
  function isLocked(ledger, date) { return date.slice(0,7) <= latest(ledger); }
  function next(ledger) {
    if (latest(ledger)) return monthOffset(latest(ledger), 1);
    return ledger.assets.filter(asset => !voided(asset)).map(asset => asset.date.slice(0,7)).sort()[0] ?? "";
  }
  function posted(ledger, key, through = "9999-12") {
    return ledger.periods.filter(item => item.month <= through).flatMap(item => item.rows)
      .filter(item => item.key === key).reduce((sum,item) => sum+item.amount,0);
  }
  function allocation(ledger, month) {
    return ledger.periods.find(item => item.month === month)?.rows ?? calculate(ledger.assets, month);
  }
  function close(ledger, month, currentMonth, operator) {
    if (month !== next(ledger) || month >= currentMonth) return false;
    ledger.periods.push({month,rows:calculate(ledger.assets,month),operator,at:new Date().toISOString()});
    return true;
  }
  function reopen(ledger, month, operator, reason) {
    if (!month || latest(ledger) !== month || !reason.trim()) return false;
    const old = ledger.periods.pop();
    ledger.archive.push({old,operator,reason:reason.trim(),at:new Date().toISOString()});
    return true;
  }
  function voidLatest(ledger, asset, index, operator, reason) {
    const last = asset.events.findLastIndex(event => !event.voided);
    if (last < 0 || last !== index || isLocked(ledger,asset.events[last].date) || !reason.trim()) return false;
    asset.events[last].voided = { operator,reason:reason.trim(),at:new Date().toISOString() };
    return true;
  }

  return {monthOffset,effective,voided,exit,departmentAt,accrued,calculate,initial,latest,isLocked,next,posted,allocation,close,reopen,voidLatest};
})();

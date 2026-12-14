"use strict";

const { departments, categories } = demoSamples;
const labels = { overview: "Tổng quan", assets: "Tài sản cố định", movements: "Biến động", reports: "Khấu hao và báo cáo", users: "Người dùng và phân quyền" };
const kinds = { increase: "Ghi tăng", transfer: "Điều chuyển", decrease: "Ghi giảm", liquidation: "Thanh lý" };
const storageKey = "sotaisan-interview-ledger-v3";
const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const currentMonth = today.slice(0, 7);
const number = new Intl.NumberFormat("vi-VN");
const screen = document.querySelector("#screen");
const entry = document.querySelector("#entry");
const notice = document.querySelector("#notice");
const loginForm = document.querySelector("#login-form");
let ledger = load();
let assets = ledger.assets;
let search = "";
let month = offsetMonth(currentMonth, -1);
let report = "allocation";
let reportDepartment = "";
let assetStatus = "current";
let assetDepartment = "";
let assetCategory = "";
let assetPage = 1;
const assetPageSize = 12;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}

function offsetMonth(value, offset) {
  return demoLedger.monthOffset(value, offset);
}

function dateLabel(value) { return value.split("-").reverse().join("/"); }
function monthLabel(value) { return value.split("-").reverse().join("/"); }
function money(value) { return number.format(value); }

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.assets && saved?.periods && saved?.archive) {
      const revision = saved.sampleRevision;
      const upgraded = demoSamples.upgrade(saved,currentMonth,today);
      if (revision !== upgraded.sampleRevision) persist(upgraded);
      return upgraded;
    }
    const previous = JSON.parse(localStorage.getItem("sotaisan-interview-demo-v1"));
    if (Array.isArray(previous)) {
      const upgraded = demoSamples.upgrade(demoLedger.initial(previous,currentMonth),currentMonth,today);
      persist(upgraded);
      return upgraded;
    }
  } catch { /* Storage can be unavailable in private browsers. */ }
  return demoSamples.create(currentMonth,today);
}

function persist(data) {
  try { localStorage.setItem(storageKey, JSON.stringify(data)); }
  catch { /* The demo remains usable for this session. */ }
}
function save() { persist(ledger); }

const exitEvent = demoLedger.exit;
const locationAt = demoLedger.departmentAt;
const accrued = demoLedger.accrued;

function movements() {
  return assets.flatMap(asset => asset.events.map(event => ({ asset, ...event })))
    .sort((a,b) => b.date.localeCompare(a.date));
}

function toast(message, error = false) {
  notice.innerHTML = '<div class="notice '+(error ? "notice-error" : "notice-success")+'">' + escapeHtml(message) + '</div>';
}

function heading(title, description, controls = "") {
  return '<header class="page-heading"><div><h1>'+title+'</h1><p>'+description+'</p></div>'+controls+'</header>';
}

function rowTable(headers, rows) {
  if (!rows.length) return '<div class="empty-state">Chưa có dòng phù hợp.</div>';
  return '<div class="table-responsive"><table class="data-table"><thead><tr>' +
    headers.map(label => '<th scope="col">'+label+'</th>').join("") + '</tr></thead><tbody>' +
    rows.map(row => '<tr>'+row.map(cell => '<td>'+cell+'</td>').join("")+'</tr>').join("") +
    '</tbody></table></div>';
}

function movementTable(events) {
  return rowTable(["Ngày hiệu lực","Tài sản","Nghiệp vụ","Bộ phận","Chứng từ","Diễn giải","Thu thanh lý"], events.map(event => [
    dateLabel(event.date), assetLink(event.asset), '<span class="tag '+(event.voided ? "decrease" : event.kind)+'">'+(event.voided ? kinds[event.kind]+" · Đã hủy" : kinds[event.kind])+'</span>',
    event.kind === "transfer" ? departments[event.from]+" → "+departments[event.target] : departments[event.target ?? event.from],
    escapeHtml(event.document), escapeHtml(event.note ?? "")+(event.voided ? '<small class="cell-sub">Hủy bởi '+escapeHtml(event.voided.operator)+' · '+escapeHtml(event.voided.reason)+'</small>' : ""),
    event.kind === "liquidation" ? money(event.proceeds) : "—"
  ]));
}

function summary() {
  const registered = assets.filter(asset => !demoLedger.voided(asset));
  const active = registered.filter(asset => !exitEvent(asset));
  const cost = active.reduce((total, asset) => total + asset.cost, 0);
  const depreciation = active.reduce((total, asset) => total + demoLedger.posted(ledger, asset.key), 0);
  const cards = [["Tổng tài sản",registered.length],["Tổng nguyên giá",cost],["Khấu hao lũy kế đã chốt",depreciation],["Giá trị còn lại đã chốt",cost-depreciation]];
  const bars = departments.map((dept, index) => [dept, active.filter(asset => locationAt(asset, "9999-01-01") === index).length]);
  const scale = Math.max(1, ...bars.map(([,count]) => count));
  const trend = ledger.periods.slice(-6).map(period => [monthLabel(period.month),period.rows.reduce((sum,row)=>sum+row.amount,0)]);
  const trendScale = Math.max(1,...trend.map(([,amount])=>amount));
  const primary = demoAuth.can("write") ? '<button class="btn btn-hero hero-actions" data-action="increase">Ghi tăng tài sản</button>' :
    '<a class="btn btn-hero hero-actions" href="#assets">Tra cứu tài sản</a>';
  return '<section class="dashboard-hero demo-hero"><div class="hero-copy"><div class="hero-date">'+dateLabel(today)+'</div><h1>Tổng quan tài sản</h1><p>Theo dõi chứng từ, khấu hao và giá trị còn lại của tài sản cố định.</p></div><div class="hero-orbit" aria-hidden="true"><div class="orbit-ring"></div><div class="orbit-tile">◈</div></div>'+primary+'</section>' +
    '<section class="stats-grid">'+cards.map(([title,value], index) => '<article class="stat-card"><div class="stat-heading">'+title+'</div><strong class="stat-value">'+money(value)+'</strong><small>'+(index === 0 ? active.length+' tài sản đang quản lý' : 'Tài sản đang quản lý · VND')+'</small></article>').join("")+'</section>' +
    '<div class="demo-cards"><article class="panel"><h2>Hồ sơ tài sản</h2><p>Tra cứu nguyên giá, bộ phận và tình trạng.</p><a class="text-link" href="#assets">Mở sổ tài sản</a></article><article class="panel"><h2>Điều chuyển và thanh lý</h2><p>Đối chiếu chứng từ và các lần biến động.</p><a class="text-link" href="#movements">Xem lịch sử</a></article><article class="panel"><h2>Báo cáo theo kỳ</h2><p>Xem khấu hao phân bổ và tải bảng Excel.</p><a class="text-link" href="#reports">Mở báo cáo</a></article></div>' +
    '<div class="dashboard-grid"><section class="panel"><div class="panel-heading"><h2>Biến động gần đây</h2></div>'+movementTable(movements().slice(0,5))+'</section><section class="panel"><div class="panel-heading"><h2>Tài sản theo bộ phận</h2></div><div class="demo-chart">'+
    bars.map(([dept,count])=>'<div><span>'+dept+'</span><i style="width:'+100*count/scale+'%"></i><strong>'+count+'</strong></div>').join("")+'</div></section></div>'+
    '<section class="panel section-gap"><div class="panel-heading"><div><h2>Khấu hao theo kỳ</h2><p>Chi phí phân bổ trong 6 kỳ đã chốt gần nhất</p></div><a class="text-link" href="#reports">Xem báo cáo</a></div>'+
    (trend.length ? '<div class="demo-chart trend-chart">'+trend.map(([label,amount])=>'<div><span>'+label+'</span><i style="width:'+100*amount/trendScale+'%"></i><strong>'+money(amount)+' ₫</strong></div>').join("")+'</div>' : '<div class="empty-state">Chưa có kỳ đã chốt.</div>')+'</section>';
}

function searchText(value) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d");
}

function assetMatches(asset,query) {
  if (!searchText(asset.id+" "+asset.name).includes(query)) return false;
  if (assetDepartment !== "" && locationAt(asset,"9999-01-01") !== Number(assetDepartment)) return false;
  if (assetCategory !== "" && asset.category !== Number(assetCategory)) return false;
  if (assetStatus === "voided") return demoLedger.voided(asset);
  if (demoLedger.voided(asset)) return false;
  if (assetStatus === "retired") return Boolean(exitEvent(asset));
  if (assetStatus === "active") return !exitEvent(asset);
  if (assetStatus === "complete") return !exitEvent(asset) && demoLedger.posted(ledger,asset.key) >= asset.cost-asset.residual;
  return true;
}

function assetRows() {
  const query = searchText(search.trim());
  const writer = demoAuth.can("write");
  const columns = ["Tài sản","Bộ phận","Nguyên giá (VND)","Giá trị còn lại (VND)","Trạng thái"];
  if (writer) columns.push("Thao tác");
  const filtered = assets.filter(asset=>assetMatches(asset,query));
  const pages = Math.max(1,Math.ceil(filtered.length/assetPageSize));
  assetPage = Math.min(pages,Math.max(1,assetPage));
  const start = (assetPage-1)*assetPageSize;
  const visible = filtered.slice(start,start+assetPageSize);
  const table = rowTable(columns,visible.map(asset => {
      const exit = exitEvent(asset);
      const id = escapeHtml(asset.id);
      const controls = movementButtons(asset);
      const posted = demoLedger.posted(ledger,asset.key);
      const status = demoLedger.voided(asset) ? "Ghi tăng đã hủy" : exit ? kinds[exit.kind] :
        posted >= asset.cost-asset.residual ? "Đã khấu hao hết" : "Đang sử dụng";
      const row = [assetLink(asset)+"<small class='cell-sub'>"+id+" · "+categories[asset.category]+"</small>", departments[locationAt(asset,"9999-01-01")], money(asset.cost),
        demoLedger.voided(asset) ? "—" : money(asset.cost-(exit ? accrued(asset,exit.date) : posted)),
        '<span class="tag '+(demoLedger.voided(asset) ? "decrease" : exit?.kind ?? "increase")+'">'+status+'</span>'];
      if (writer) row.push(controls);
      return row;
  }));
  const count = filtered.length ? (start+1)+"–"+(start+visible.length)+" / "+filtered.length+" tài sản" : "0 tài sản";
  return table+'<div class="table-footer"><strong>'+count+'</strong>'+
    (pages > 1 ? '<nav class="button-group" aria-label="Phân trang tài sản"><button class="btn btn-outline btn-sm" data-action="asset-page" data-step="-1" type="button" '+(assetPage===1 ? "disabled" : "")+'>Trang trước</button><span>Trang '+assetPage+'/'+pages+'</span><button class="btn btn-outline btn-sm" data-action="asset-page" data-step="1" type="button" '+(assetPage===pages ? "disabled" : "")+'>Trang sau</button></nav>' : "")+
    '</div>';
}

function filterOptions(values,selected,allLabel) {
  return '<option value="">'+allLabel+'</option>'+values.map((label,index)=>
    '<option value="'+index+'" '+(String(index)===selected ? "selected" : "")+'>'+label+'</option>').join("");
}

function assetScreen() {
  const create = demoAuth.can("write") ? '<button class="btn btn-primary" data-action="increase">Ghi tăng tài sản</button>' : "";
  const statuses = [["current","Đang hoặc đã quản lý"],["active","Đang quản lý"],["complete","Đã khấu hao hết"],["retired","Đã ghi giảm / thanh lý"],["voided","Ghi tăng đã hủy"]];
  return heading("Tài sản cố định","Tra cứu nguyên giá, bộ phận và tình trạng tài sản.",create) +
    '<section class="panel"><div class="demo-toolbar asset-filters"><label class="field"><span>Tìm theo tên hoặc mã</span><input id="search" class="form-control" type="search" value="'+escapeHtml(search)+'" placeholder="VD: Máy chủ"></label>'+
    '<label class="field"><span>Bộ phận</span><select id="asset-department" class="form-select">'+filterOptions(departments,assetDepartment,"Tất cả bộ phận")+'</select></label>'+
    '<label class="field"><span>Nhóm tài sản</span><select id="asset-category" class="form-select">'+filterOptions(categories,assetCategory,"Tất cả nhóm")+'</select></label>'+
    '<label class="field"><span>Trạng thái</span><select id="asset-status" class="form-select">'+statuses.map(([key,label])=>'<option value="'+key+'" '+(key===assetStatus ? "selected" : "")+'>'+label+'</option>').join("")+'</select></label>'+
    '</div><div id="asset-rows" aria-live="polite">'+assetRows()+'</div></section>';
}

function assetLink(asset) {
  return '<a class="table-link" href="#asset/'+encodeURIComponent(asset.key)+'">'+escapeHtml(asset.name)+'</a>';
}

function movementButtons(asset) {
  if (!demoAuth.can("write") || demoLedger.voided(asset) || exitEvent(asset)) return "—";
  const key = escapeHtml(asset.key);
  return '<div class="button-group">'+["transfer","decrease","liquidation"].map(kind =>
    '<button class="btn btn-outline btn-sm" data-action="'+kind+'" data-id="'+key+'">'+kinds[kind]+'</button>').join("")+'</div>';
}

function assetDetail(asset) {
  if (!asset) return heading("Không tìm thấy hồ sơ","Chọn lại tài sản từ sổ.",'<a class="btn btn-outline" href="#assets">Về sổ tài sản</a>');
  const exit = exitEvent(asset);
  const posted = demoLedger.posted(ledger,asset.key);
  const atExit = exit ? asset.cost - accrued(asset,exit.date) : null;
  const last = asset.events.findLastIndex(event => !event.voided);
  const canVoid = demoAuth.can("write") && last >= 0 && !demoLedger.isLocked(ledger,asset.events[last].date);
  const key = escapeHtml(asset.key);
  const figures = [["Nguyên giá",asset.cost],["Khấu hao đã chốt",posted],["Giá trị còn lại đã chốt",asset.cost-posted]];
  if (atExit !== null) figures.push(["Giá trị tại ngày ghi giảm",atExit]);
  return '<a class="back-link" href="#assets">Về sổ tài sản</a>'+heading(escapeHtml(asset.name),escapeHtml(asset.id)+" · "+categories[asset.category]+" · "+departments[locationAt(asset,"9999-01-01")],
    demoAuth.can("write") && !exit && !demoLedger.voided(asset) ? movementButtons(asset) : "")+
    '<section class="stats-grid">'+figures.map(([label,value])=>'<article class="stat-card"><div class="stat-heading">'+label+'</div><strong class="stat-value">'+money(value)+'</strong><small>VND</small></article>').join("")+'</section>'+
    '<section class="panel section-gap"><div class="panel-heading"><div><h2>Thông tin khấu hao</h2><p>Đưa vào sử dụng '+dateLabel(asset.inService ?? asset.date)+' · '+asset.life+' tháng · Thu hồi ước tính '+money(asset.residual)+' ₫'+(demoLedger.voided(asset) ? ' · Ghi tăng đã hủy' : '')+'</p></div></div></section>'+
    '<section class="panel section-gap"><div class="panel-heading"><h2>Lịch sử chứng từ</h2>'+
    (canVoid ? '<button class="btn btn-outline btn-sm" data-action="void" data-id="'+key+'" data-index="'+last+'">Hủy hiệu lực chứng từ cuối</button>' : '')+
    '</div>'+movementTable([...asset.events].reverse().map(event=>({asset,...event})))+'</section>';
}

const reportNames = { allocation:"Bảng phân bổ khấu hao", register:"Sổ tài sản cố định", changes:"Báo cáo biến động" };

function reportData() {
  const from = month+"-01", until = offsetMonth(month,1)+"-01";
  const matches = dept => reportDepartment === "" || +reportDepartment === dept;
  const tracked = assets.filter(asset=>!demoLedger.voided(asset));
  if (report === "register") {
    const rows = tracked.filter(asset => {
      const disposal = exitEvent(asset);
      return asset.date < until && (!disposal || disposal.date >= from) && matches(locationAt(asset,until));
    }).map(asset => {
      const disposal = exitEvent(asset);
      const exited = disposal && disposal.date < until;
      const posted = demoLedger.posted(ledger,asset.key,month);
      return [asset.id,asset.name,departments[locationAt(asset,until)],dateLabel(asset.date),asset.events[0].document,
        asset.cost,posted,asset.cost-posted,exited ? asset.cost-accrued(asset,disposal.date) : "",exited ? kinds[disposal.kind] : "Đang sử dụng"];
    });
    return {headers:["Mã tài sản","Tên tài sản","Bộ phận","Ngày ghi tăng","Chứng từ tăng","Nguyên giá (VND)","KH đã chốt (VND)","GT còn lại đã chốt (VND)","GT tại ngày giảm (VND)","Trạng thái"],rows};
  }
  if (report === "changes") {
    const qualifies = (asset, boundary) =>
      asset.date < boundary && (!exitEvent(asset) || exitEvent(asset).date >= boundary) && matches(locationAt(asset,boundary));
    const balance = boundary => tracked.filter(asset=>qualifies(asset,boundary)).reduce((sum,asset)=>sum+asset.cost,0);
    const events = movements().filter(event => !event.voided && !demoLedger.voided(event.asset) && event.date >= from && event.date < until);
    const changes = (kind,field) => events.filter(event=>kind.includes(event.kind) && matches(event[field])).reduce((sum,event)=>sum+event.asset.cost,0);
    const proceeds = events.filter(event=>event.kind === "liquidation" && matches(event.from)).reduce((sum,event)=>sum+event.proceeds,0);
    return {headers:["Kỳ","Nguyên giá đầu kỳ","Ghi tăng","Chuyển đến","Chuyển đi","Ghi giảm","Nguyên giá cuối kỳ","Thu thanh lý"],rows:[
      [monthLabel(month),balance(from),changes(["increase"],"target"),changes(["transfer"],"target"),changes(["transfer"],"from"),changes(["decrease","liquidation"],"from"),balance(until),proceeds]
    ]};
  }
  const allocations = demoLedger.allocation(ledger,month).filter(row=>matches(row.department));
  return {headers:["Mã tài sản","Tên tài sản","Bộ phận","Nguyên giá (VND)","Khấu hao (VND)"],
    rows:allocations.map(row=>[row.code,row.name,departments[row.department],row.cost,row.amount])};
}

function reportScreen() {
  const info = reportData();
  const closed = ledger.periods.find(period=>period.month === month);
  const next = demoLedger.next(ledger);
  const selected = report === "allocation";
  const controls = [
    '<button class="btn btn-primary" type="button" data-action="export">Tải Excel .xlsx</button>',
    selected && demoAuth.can("write") && month === next && month < currentMonth ? '<button class="btn btn-outline" type="button" data-action="post-period">Chốt khấu hao</button>' : "",
    selected && demoAuth.can("manage") && closed && month === demoLedger.latest(ledger) ? '<button class="btn btn-outline" type="button" data-action="reopen">Mở lại kỳ</button>' : ""
  ].join("");
  const status = closed ? 'Đã chốt · '+escapeHtml(closed.operator) : month === currentMonth ? "Kỳ hiện tại đang mở" :
    month === next ? "Dự tính · Có thể chốt kỳ này" : "Số liệu dự tính đến khi chốt kỳ";
  const archive = ledger.archive.filter(item=>item.old.month === month);
  return heading("Khấu hao và báo cáo","Xem sổ chi tiết và đối chiếu theo tháng, bộ phận.",'<div class="button-group">'+controls+'</div>')+
    '<div class="report-tabs" aria-label="Loại báo cáo">'+Object.entries(reportNames).map(([id,label])=>'<button class="btn '+(id===report ? "btn-primary" : "btn-outline")+'" type="button" data-action="report-type" data-report="'+id+'" aria-pressed="'+(id===report)+'">'+label+'</button>').join("")+'</div>'+
    '<section class="panel"><div class="demo-toolbar"><label class="field"><span>Kỳ báo cáo</span><input id="month" class="form-control" type="month" min="1900-01" max="'+currentMonth+'" value="'+month+'"></label><label class="field"><span>Bộ phận</span><select id="report-department" class="form-select"><option value="">Tất cả bộ phận</option>'+departments.map((label,index)=>'<option value="'+index+'" '+(String(index)===reportDepartment ? "selected" : "")+'>'+label+'</option>').join("")+'</select></label></div>'+
    '<div class="panel-heading"><div><h2>'+reportNames[report]+' · '+monthLabel(month)+'</h2><p>'+status+'</p></div></div>'+
    rowTable(info.headers,info.rows.map(row=>row.map(value=>typeof value === "number" ? money(value) : escapeHtml(value))))+
    (selected ? '<div class="table-footer"><strong>Tổng phân bổ</strong><strong>'+money(info.rows.reduce((sum,row)=>sum+row[4],0))+' ₫</strong></div>' : "")+'</section>'+
    (selected && archive.length ? '<section class="panel section-gap"><div class="panel-heading"><h2>Nhật ký mở lại kỳ</h2></div>'+
      rowTable(["Người thực hiện","Lý do","Bản chốt cũ"],archive.map((item,index)=>[escapeHtml(item.operator),escapeHtml(item.reason),
        '<button class="btn btn-outline btn-sm" data-action="export-archive" data-index="'+index+'" type="button">Tải bản chốt .xlsx</button>']))+'</section>' : "");
}

function usersScreen(current) {
  if (!demoAuth.can("manage")) return heading("Giới hạn quyền truy cập","Khu vực này dành cho Quản trị viên.",'<a class="btn btn-outline" href="#overview">Về tổng quan</a>');
  const rows = demoAuth.accounts().map(account => {
    const locked = account.username === "admin" || account.username === current.username;
    const roleOptions = Object.entries(demoAuth.roles).map(([value,label]) =>
      '<option value="'+value+'" '+(account.role === value ? "selected" : "")+'>'+label+'</option>').join("");
    return [
      '<strong>'+account.name+'</strong><small class="cell-sub">'+account.username+'</small>',
      demoAuth.roles[account.role],
      '<span class="tag '+(account.enabled ? "increase" : "decrease")+'">'+(account.enabled ? "Đang hoạt động" : "Đã khóa")+'</span>',
      locked ? "—" : '<form class="account-controls" data-user-role="'+account.username+'"><label class="visually-hidden" for="role-'+account.username+'">Vai trò của '+account.username+'</label><select class="form-select" id="role-'+account.username+'" name="role">'+roleOptions+'</select><label><input type="checkbox" name="enabled" '+(account.enabled ? "checked" : "")+'> Hoạt động</label><button class="btn btn-outline btn-sm" type="submit">Lưu</button></form>'
    ];
  });
  return heading("Người dùng và phân quyền","Đổi vai trò hoặc khóa tài khoản mẫu trên trình duyệt này.",
    '<button class="btn btn-outline" type="button" data-action="reset">Đặt lại bản demo</button>') +
    '<section class="panel">'+rowTable(["Tài khoản","Vai trò","Trạng thái","Phân quyền"],rows)+'</section>'+
    '<div class="demo-cards permissions-grid"><article class="panel"><h2>Quản trị viên</h2><p>Thực hiện nghiệp vụ và quản lý vai trò của các tài khoản mẫu.</p></article><article class="panel"><h2>Kế toán</h2><p>Ghi tăng, điều chuyển, ghi giảm, thanh lý và xuất báo cáo.</p></article><article class="panel"><h2>Người xem</h2><p>Tra cứu tài sản, chứng từ, khấu hao và xuất báo cáo.</p></article></div>';
}

function render() {
  const user = demoAuth.current();
  document.querySelector("#sign-in").hidden = Boolean(user);
  document.querySelector("#workspace-nav").hidden = !user;
  document.querySelector("#workspace-app").hidden = !user;
  document.querySelector("#users-link").hidden = !demoAuth.can("manage");
  if (entry.open && !demoAuth.can("write")) entry.close();
  if (!user) {
    for (const account of demoAuth.accounts()) {
      const sample = document.querySelector('[data-account="'+account.username+'"]');
      sample.querySelector("span").textContent = account.enabled ? demoAuth.roles[account.role] : "Đã khóa";
      sample.disabled = !account.enabled;
    }
    screen.replaceChildren();
    return;
  }
  document.querySelector("#session-name").textContent = user.username;
  document.querySelector("#session-role").textContent = demoAuth.roles[user.role];
  const [view, assetKey] = location.hash.slice(1).split("/");
  if (view === "asset") {
    document.querySelector("#location").textContent = "/ Hồ sơ tài sản";
    document.querySelectorAll(".side-nav a").forEach(link => {
      const active = link.hash === "#assets";
      link.classList.toggle("selected",active);
      if (active) link.setAttribute("aria-current","page"); else link.removeAttribute("aria-current");
    });
    screen.innerHTML = assetDetail(assets.find(asset => encodeURIComponent(asset.key) === assetKey));
    return;
  }
  const key = Object.hasOwn(labels, view) ? view : "overview";
  document.querySelector("#location").textContent = "/ "+labels[key];
  document.querySelectorAll(".side-nav a").forEach(link => {
    const active = link.hash === "#"+key;
    link.classList.toggle("selected", active);
    if (active) link.setAttribute("aria-current","page"); else link.removeAttribute("aria-current");
  });
  if (key === "overview") screen.innerHTML = summary();
  if (key === "assets") screen.innerHTML = assetScreen();
  if (key === "movements") screen.innerHTML = heading("Biến động tài sản","Đối chiếu chứng từ ghi tăng, điều chuyển, ghi giảm và thanh lý.") + '<section class="panel">'+movementTable(movements())+'</section>';
  if (key === "reports") screen.innerHTML = reportScreen();
  if (key === "users") screen.innerHTML = usersScreen(user);
}

function options(values, skip = -1) {
  return values.map((label, index) => index === skip ? "" : '<option value="'+index+'">'+label+'</option>').join("");
}

function openForm(kind, asset) {
  if (!demoAuth.can("write")) return;
  if (kind !== "increase" && (!asset || demoLedger.voided(asset) || exitEvent(asset))) return;
  const locked = demoLedger.latest(ledger);
  const firstOpen = locked ? offsetMonth(locked,1)+"-01" : "1900-01-01";
  const latestMovement = asset ? demoLedger.effective(asset).at(-1)?.date : null;
  const minimum = latestMovement > firstOpen ? latestMovement : firstOpen;
  const dateField = '<label class="field"><span>Ngày hiệu lực</span><input class="form-control" name="date" type="date" min="'+minimum+'" max="'+today+'" value="'+today+'" required></label>';
  const common = dateField+'<label class="field"><span>Số chứng từ</span><input class="form-control" name="document" maxlength="40" required></label>';
  const details = kind === "increase" ?
    '<label class="field"><span>Mã tài sản</span><input class="form-control" name="id" placeholder="VD: TS-007" maxlength="30" required></label>'+
    '<label class="field"><span>Tên tài sản</span><input class="form-control" name="name" maxlength="100" required></label>'+
    '<label class="field"><span>Nhóm tài sản</span><select class="form-select" name="category">'+options(categories)+'</select></label>'+
    '<label class="field"><span>Bộ phận sử dụng</span><select class="form-select" name="dept">'+options(departments)+'</select></label>'+
    '<label class="field"><span>Nguyên giá (VND)</span><input class="form-control" name="cost" type="number" min="1" max="999999999999999" required></label>'+
    '<label class="field"><span>Số tháng khấu hao</span><input class="form-control" name="life" type="number" value="36" min="1" max="600" required></label>'+
    '<label class="field"><span>Ngày đưa vào sử dụng</span><input class="form-control" name="inService" type="date" max="'+today+'"><small>Mặc định theo ngày ghi tăng.</small></label>'+
    '<label class="field"><span>Giá trị thu hồi ước tính (VND)</span><input class="form-control" name="residual" type="number" min="0" value="0" required></label>' :
    kind === "transfer" ? '<label class="field"><span>Bộ phận nhận</span><select class="form-select" name="target">'+options(departments, locationAt(asset, "9999-01-01"))+'</select></label>' :
    kind === "liquidation" ? '<label class="field"><span>Thu thanh lý (VND)</span><input class="form-control" name="proceeds" type="number" min="0" max="999999999999999" value="0" required></label>' : "";
  entry.innerHTML = '<form><div class="form-section"><h2 id="entry-title">'+kinds[kind]+' tài sản</h2>'+
    (asset ? '<p>'+escapeHtml(asset.name)+'</p>' : '')+'<div class="field-grid">'+details+common+
    '<label class="field span-all"><span>Diễn giải</span><textarea class="form-control" name="note" rows="2" maxlength="500" '+(kind === "increase" ? "" : "required")+'></textarea></label></div><p class="form-error" role="alert"></p></div><div class="form-actions"><button class="btn btn-outline" type="button" data-action="close">Đóng</button><button class="btn btn-primary" type="submit">Lưu chứng từ</button></div></form>';
  entry.querySelector("form").addEventListener("submit", event => {
    event.preventDefault();
    if (!demoAuth.can("write")) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const error = entry.querySelector(".form-error");
    const transaction = {kind,date:data.date,document:data.document.trim(),note:data.note.trim(),operator:demoAuth.current().username};
    if (!transaction.document || (kind !== "increase" && !transaction.note)) { error.textContent = "Nhập số chứng từ và diễn giải cần thiết."; return; }
    if (!data.date || data.date < minimum || data.date > today || demoLedger.isLocked(ledger,data.date)) {
      error.textContent = "Ngày hiệu lực phải nằm trong kỳ mở và từ ngày biến động gần nhất đến hôm nay."; return;
    }
    let affected = asset;
    if (kind === "increase") {
      const id = data.id.trim().toUpperCase();
      if (!id || !data.name.trim() || assets.some(item => item.id === id && !demoLedger.voided(item)) || +data.residual >= +data.cost) {
        error.textContent = "Kiểm tra mã tài sản, tên và giá trị thu hồi. Mã phải duy nhất."; return;
      }
      if (data.inService && (data.inService < data.date || data.inService > today)) {
        error.textContent = "Ngày đưa vào sử dụng phải từ ngày ghi tăng đến hôm nay."; return;
      }
      transaction.target = +data.dept;
      affected = {key:globalThis.crypto?.randomUUID?.() ?? ("ts-"+Date.now()+"-"+assets.length),id,name:data.name.trim(),
        cost:+data.cost,dept:+data.dept,category:+data.category,life:+data.life,residual:+data.residual,date:data.date,
        inService:data.inService || data.date,events:[transaction]};
      assets.push(affected);
    } else {
      transaction.from = locationAt(asset,"9999-01-01");
      if (kind === "transfer") transaction.target = +data.target;
      if (kind === "liquidation") transaction.proceeds = +data.proceeds;
      asset.events.push(transaction);
    }
    save();
    entry.close();
    location.hash = "asset/"+encodeURIComponent(affected.key);
    render();
    toast("Đã lưu chứng từ "+transaction.document+".");
  });
  entry.showModal();
}

function reasonForm(title, subtitle, action, apply) {
  entry.innerHTML = '<form><div class="form-section"><h2 id="entry-title">'+escapeHtml(title)+'</h2><p>'+escapeHtml(subtitle)+
    '</p><label class="field"><span>Lý do</span><textarea name="reason" class="form-control" rows="3" maxlength="500" required></textarea></label><p class="form-error" role="alert"></p></div><div class="form-actions"><button class="btn btn-outline" data-action="close" type="button">Đóng</button><button class="btn btn-primary" type="submit">'+escapeHtml(action)+'</button></div></form>';
  entry.querySelector("form").addEventListener("submit", event => {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get("reason")?.trim();
    if (!reason || !apply(reason)) {
      entry.querySelector(".form-error").textContent = "Kiểm tra lý do, quyền thao tác và tình trạng kỳ.";
      return;
    }
    save(); entry.close(); render(); toast("Đã lưu điều chỉnh và nhật ký.");
  });
  entry.showModal();
}

document.addEventListener("click", event => {
  const sample = event.target.closest("[data-account]");
  if (sample) {
    loginForm.elements.username.value = sample.dataset.account;
    loginForm.elements.password.value = demoAuth.samplePassword;
    document.querySelector("#login-error").textContent = "";
    loginForm.querySelector('button[type="submit"]').focus();
    return;
  }
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const action = control.dataset.action;
  if (action === "logout" && demoAuth.current()) {
    demoAuth.signOut();
    if (entry.open) entry.close();
    loginForm.reset();
    notice.replaceChildren();
    render();
    loginForm.elements.username.focus();
    return;
  }
  if (!demoAuth.can("read")) return;
  if (action === "close") entry.close();
  if (action === "reset" && demoAuth.can("manage") && confirm("Khôi phục tài sản và vai trò mẫu trên trình duyệt này?")) {
    demoAuth.reset(); ledger = demoSamples.create(currentMonth,today); assets = ledger.assets;
    month = offsetMonth(currentMonth,-1); report = "allocation"; reportDepartment = ""; assetStatus = "current"; search = "";
    assetDepartment = ""; assetCategory = ""; assetPage = 1;
    save(); render(); toast("Đã khôi phục tài sản, các kỳ và vai trò mẫu.");
  }
  if (Object.hasOwn(kinds,action)) openForm(action,assets.find(asset => asset.key === control.dataset.id));
  if (action === "asset-page" && document.querySelector("#asset-rows")) {
    assetPage += Number(control.dataset.step);
    document.querySelector("#asset-rows").innerHTML = assetRows();
  }
  if (action === "report-type" && Object.hasOwn(reportNames,control.dataset.report)) { report = control.dataset.report; render(); }
  if (action === "post-period" && demoAuth.can("write") && month === demoLedger.next(ledger) && month < currentMonth &&
      confirm("Chốt tháng "+monthLabel(month)+"? Các chứng từ của kỳ sẽ được khóa.")) {
    if (demoLedger.close(ledger,month,currentMonth,demoAuth.current().username)) {
      save(); render(); toast("Đã chốt và khóa kỳ "+monthLabel(month)+".");
    }
  }
  if (action === "reopen" && demoAuth.can("manage") && month === demoLedger.latest(ledger)) {
    const selected = month;
    reasonForm("Mở lại kỳ "+monthLabel(selected),"Bản chốt cũ sẽ được lưu vào nhật ký.","Mở lại kỳ",
      reason=>demoAuth.can("manage") && demoLedger.reopen(ledger,selected,demoAuth.current().username,reason));
  }
  if (action === "void" && demoAuth.can("write")) {
    const asset = assets.find(item=>item.key === control.dataset.id);
    if (asset) reasonForm("Hủy hiệu lực chứng từ","Chứng từ gốc và lý do hủy vẫn hiện trong lịch sử.","Hủy hiệu lực",
      reason=>demoAuth.can("write") && demoLedger.voidLatest(ledger,asset,+control.dataset.index,demoAuth.current().username,reason));
  }
  if (action === "export") exportWorkbook();
  if (action === "export-archive") {
    const item = ledger.archive.filter(record=>record.old.month === month)[+control.dataset.index];
    if (item) exportWorkbook(item.old);
  }
});
loginForm.addEventListener("submit", event => {
  event.preventDefault();
  const input = new FormData(loginForm);
  const error = document.querySelector("#login-error");
  if (!demoAuth.signIn(input.get("username"), input.get("password"))) {
    error.textContent = "Sai tên đăng nhập, mật khẩu hoặc tài khoản mẫu đã bị khóa.";
    return;
  }
  error.textContent = "";
  loginForm.reset();
  if (location.hash === "#users" && !demoAuth.can("manage")) location.hash = "overview";
  render();
});
screen.addEventListener("submit", event => {
  const form = event.target;
  if (!form.matches("[data-user-role]")) return;
  event.preventDefault();
  const data = new FormData(form);
  if (demoAuth.update(form.dataset.userRole, data.get("role"), data.has("enabled"))) {
    render(); toast("Đã cập nhật quyền của "+form.dataset.userRole+".");
  }
});
document.addEventListener("input", event => {
  if (event.target.id === "search") { search = event.target.value; assetPage = 1; document.querySelector("#asset-rows").innerHTML = assetRows(); }
});
document.addEventListener("change", event => {
  if (event.target.id === "month" && event.target.value && event.target.checkValidity()) { month = event.target.value; render(); }
  if (event.target.id === "asset-status") { assetStatus = event.target.value; assetPage = 1; render(); }
  if (event.target.id === "asset-department") { assetDepartment = event.target.value; assetPage = 1; render(); }
  if (event.target.id === "asset-category") { assetCategory = event.target.value; assetPage = 1; render(); }
  if (event.target.id === "report-department") { reportDepartment = event.target.value; render(); }
});
window.addEventListener("hashchange", render);
window.addEventListener("storage", event => {
  if (event.key === storageKey || event.key === null) {
    if (entry.open) entry.close();
    ledger = load(); assets = ledger.assets;
    render();
  }
  if (demoAuth.sync(event)) render();
});

function exportWorkbook(snapshot = null) {
  if (!demoAuth.can("read")) return;
  const info = snapshot ? {
    headers:["Mã tài sản","Tên tài sản","Bộ phận","Nguyên giá (VND)","Khấu hao (VND)"],
    rows:snapshot.rows.map(row=>[row.code,row.name,departments[row.department],row.cost,row.amount])
  } : reportData();
  const title = snapshot ? "Bản chốt cũ" : reportNames[report];
  const rows = [[title+" · "+monthLabel(snapshot?.month ?? month)],info.headers,...info.rows];
  const xml = value => escapeHtml(String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,""));
  const sheet = rows.map(row => "<row>"+row.map(cell => typeof cell === "number" ? "<c><v>"+cell+"</v></c>" : '<c t="inlineStr"><is><t>'+xml(cell)+'</t></is></c>').join("")+"</row>").join("");
  const ss = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pr = "http://schemas.openxmlformats.org/package/2006/relationships";
  const files = {
    "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": '<Relationships xmlns="'+pr+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml": '<workbook xmlns="'+ss+'" xmlns:r="'+rel+'"><sheets><sheet name="Sổ Tài Sản" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels": '<Relationships xmlns="'+pr+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    "xl/worksheets/sheet1.xml": '<worksheet xmlns="'+ss+'"><sheetData>'+sheet+'</sheetData></worksheet>'
  };
  const url = URL.createObjectURL(zipFiles(files));
  const link = document.createElement("a");
  const filePrefix = {allocation:"phan-bo-khau-hao",register:"so-tai-san-co-dinh",changes:"bao-cao-bien-dong"};
  link.href = url; link.download = (snapshot ? "ban-chot-khau-hao" : filePrefix[report])+"-"+(snapshot?.month ?? month)+".xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function zipFiles(files) {
  const encoder = new TextEncoder();
  const chunks = [], directory = [];
  let offset = 0, directoryLength = 0;
  for (const [name,content] of Object.entries(files)) {
    const key = encoder.encode(name), bytes = encoder.encode(content);
    let crc = -1;
    for (const value of bytes) {
      crc ^= value;
      for (let shift = 0; shift < 8; shift++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    crc = (crc ^ -1) >>> 0;
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0,0x04034b50,true); header.setUint16(4,20,true);
    header.setUint32(14,crc,true); header.setUint32(18,bytes.length,true); header.setUint32(22,bytes.length,true); header.setUint16(26,key.length,true);
    const reference = new DataView(new ArrayBuffer(46));
    reference.setUint32(0,0x02014b50,true); reference.setUint16(4,20,true); reference.setUint16(6,20,true);
    reference.setUint32(16,crc,true); reference.setUint32(20,bytes.length,true); reference.setUint32(24,bytes.length,true);
    reference.setUint16(28,key.length,true); reference.setUint32(42,offset,true);
    chunks.push(header.buffer,key,bytes); directory.push(reference.buffer,key);
    offset += 30+key.length+bytes.length; directoryLength += 46+key.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true); end.setUint16(8,directory.length/2,true); end.setUint16(10,directory.length/2,true);
  end.setUint32(12,directoryLength,true); end.setUint32(16,offset,true);
  return new Blob([...chunks,...directory,end.buffer], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}

render();

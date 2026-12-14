"use strict";

const demoDashboard = (() => {
  function nextDay(date) {
    const value = new Date(date+"T00:00:00Z");
    value.setUTCDate(value.getUTCDate()+1);
    return value.toISOString().slice(0,10);
  }

  function summarize({ledger,period,department,current,today,departments}) {
    const selected = department === "" ? null : Number(department);
    const closed = new Map(ledger.periods.map(item=>[item.month,item]));
    const records = ledger.assets.filter(asset=>!demoLedger.voided(asset));
    const events = records.flatMap(asset=>demoLedger.effective(asset).map(event=>({asset,...event})));
    const earliest = records.map(asset=>asset.date.slice(0,7)).sort()[0] ?? current;
    const months = Array.from({length:6},(_,index)=>demoLedger.monthOffset(period,index-5));
    const matches = dept => selected === null || selected === dept;
    const bounds = month => ({
      start:month+"-01",
      end:month === current ? nextDay(today) : demoLedger.monthOffset(month,1)+"-01"
    });
    const isWithin = (event,range) => event.date >= range.start && event.date < range.end;
    const entries = month => closed.get(month)?.rows ?? demoLedger.calculate(records,month);
    const allocations = new Map(months.map(month=>[month,entries(month)]));

    function balances(month) {
      const {end} = bounds(month);
      const posted = new Map();
      for (const item of ledger.periods) {
        if (item.month > month) break;
        for (const row of item.rows) posted.set(row.key,(posted.get(row.key) ?? 0)+row.amount);
      }
      const rows = departments.map((name,index)=>({name,index,count:0,cost:0,book:0,depreciation:0}));
      for (const asset of records) {
        const exit = demoLedger.exit(asset);
        if (asset.date >= end || (exit && exit.date < end)) continue;
        const row = rows[demoLedger.departmentAt(asset,end)];
        row.count++;
        row.cost += asset.cost;
        row.book += asset.cost-(posted.get(asset.key) ?? 0);
      }
      for (const allocation of allocations.get(month)) rows[allocation.department].depreciation += allocation.amount;
      const filtered = rows.filter(row=>matches(row.index));
      const sum = field => filtered.reduce((total,row)=>total+row[field],0);
      return {rows:filtered,count:sum("count"),cost:sum("cost"),book:sum("book"),depreciation:sum("depreciation")};
    }

    const comparisons = months.map(month=>{
      const range = bounds(month);
      const moves = events.filter(event=>isWithin(event,range));
      const increase = moves.filter(event=>event.kind === "increase" && matches(event.target))
        .reduce((sum,event)=>sum+event.asset.cost,0);
      const decrease = moves.filter(event=>(event.kind === "decrease" || event.kind === "liquidation") && matches(event.from))
        .reduce((sum,event)=>sum+event.asset.cost,0);
      const depreciation = allocations.get(month).filter(row=>matches(row.department)).reduce((sum,row)=>sum+row.amount,0);
      return {month,increase,decrease,depreciation,posted:closed.has(month),hasData:month >= earliest};
    });
    const range = bounds(period);
    const recent = events.filter(event=>isWithin(event,range) &&
      (event.kind === "transfer" ? matches(event.from) || matches(event.target) : matches(event.target ?? event.from)))
      .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6);
    return {
      active:balances(period), previous:balances(months[4]), comparisons, recent,
      closed:closed.has(period), asOf:period === current ? today : new Date(Date.parse(range.end+"T00:00:00Z")-86400000).toISOString().slice(0,10),
      next:demoLedger.next(ledger), department, period
    };
  }

  function axisLimit(values) {
    const step = Math.max(1,...values)/3;
    const magnitude = 10**Math.floor(Math.log10(step));
    return Math.ceil(step/magnitude)*magnitude*3;
  }

  function compact(value) {
    if (value >= 1e9) return chartNumber.format(value/1e9)+" tỷ";
    if (value >= 1e6) return chartNumber.format(value/1e6)+" tr";
    if (value >= 1e3) return chartNumber.format(value/1e3)+" nghìn";
    return chartNumber.format(value);
  }
  const chartNumber = new Intl.NumberFormat("vi-VN",{maximumFractionDigits:1});

  function chartGrid(limit, points, x) {
    const ruler = Array.from({length:4},(_,index)=>{
      const value = limit*(3-index)/3;
      const y = 17+index*41;
      return '<line class="chart-grid-line" x1="57" y1="'+y+'" x2="504" y2="'+y+'"/><text class="chart-axis" x="51" y="'+(y+4)+'" text-anchor="end">'+compact(value)+'</text>';
    }).join("");
    const labels = points.map((point,index)=>'<text class="chart-axis" text-anchor="middle" x="'+x(index)+'" y="161">'+point.month.slice(5)+'/'+point.month.slice(2,4)+'</text>').join("");
    return ruler+labels;
  }

  function depreciationChart(points) {
    const limit = axisLimit(points.map(point=>point.depreciation));
    const x = index => 76+index*80;
    const y = point => Math.round(140-point.depreciation*123/limit);
    const segments = points.slice(1).map((next,index)=>{
      const prev = points[index];
      if (!prev.hasData || !next.hasData) return "";
      return '<line class="chart-segment'+(prev.posted && next.posted ? "" : " provisional")+'" x1="'+x(index)+'" y1="'+y(prev)+'" x2="'+x(index+1)+'" y2="'+y(next)+'"/>';
    }).join("");
    const marks = points.map((point,index)=>point.hasData ?
      '<circle class="chart-marker'+(point.posted ? "" : " provisional")+'" cx="'+x(index)+'" cy="'+y(point)+'" r="3.5"><title>'+
      monthLabel(point.month)+' · '+money(point.depreciation)+' VND'+(point.posted ? " · Đã chốt" : " · Dự tính")+'</title></circle>' : "").join("");
    return '<svg class="accounting-chart" viewBox="0 0 512 174" role="img" aria-label="Biểu đồ đường chi phí khấu hao trong 6 kỳ. Số liệu chính xác nằm trong bảng bên dưới.">'+chartGrid(limit,points,x)+segments+marks+'</svg>';
  }

  function movementChart(points) {
    const limit = axisLimit(points.flatMap(point=>[point.increase,point.decrease]));
    const x = index => 79+index*80;
    const bars = points.map((point,index)=>["increase","decrease"].map((kind,slot)=>{
      const value = point[kind];
      if (!value) return "";
      const height = Math.max(1,Math.round(value*123/limit));
      return '<rect class="chart-bar-'+kind+'" x="'+(x(index)+(slot ? 2 : -17))+'" y="'+(140-height)+'" width="15" height="'+height+'" rx="1"><title>'+
        monthLabel(point.month)+' · '+(slot ? "Ghi giảm" : "Ghi tăng")+' '+money(value)+' VND</title></rect>';
    }).join("")).join("");
    return '<svg class="accounting-chart" viewBox="0 0 512 174" role="img" aria-label="Biểu đồ cột so sánh nguyên giá ghi tăng và ghi giảm trong 6 kỳ.">'+chartGrid(limit,points,x)+bars+'</svg>';
  }

  const departmentColors = ["#28577d","#477698","#648caa","#87a4bc","#a6bbcf","#bdcedd","#d4e0eb","#e5ecf2"];

  function compositionChart(rows, total) {
    if (!total) return '<div class="empty-state">Chưa có tài sản trong phạm vi lọc.</div>';
    let offset = 0;
    const shares = rows.filter(row=>row.cost>0).sort((a,b)=>b.cost-a.cost).map((row,index)=>{
      const share = 100*row.cost/total;
      const segment = {row,share,offset,color:departmentColors[index%departmentColors.length]};
      offset += share;
      return segment;
    });
    const segments = shares.map(({share,offset,color})=>
      '<circle cx="70" cy="70" r="55" pathLength="100" fill="none" stroke="'+color+'" stroke-width="14" stroke-dasharray="'+
      share+' '+(100-share)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 70 70)"/>').join("");
    const labels = shares.map(({row,share,color})=>
      '<li title="'+money(row.cost)+' VND"><i aria-hidden="true" style="background:'+color+'"></i><span>'+escapeHtml(row.name)+
      '</span><strong>'+chartNumber.format(share)+'%</strong></li>').join("");
    return '<div class="dashboard-composition"><svg viewBox="0 0 140 140" aria-hidden="true">'+segments+
      '<text x="70" y="68" class="composition-total" text-anchor="middle">'+compact(total)+'</text>'+
      '<text x="70" y="86" class="composition-unit" text-anchor="middle">VND</text></svg>'+
      '<ul aria-label="Tỷ trọng theo bộ phận">'+labels+'</ul></div>';
  }

  function metric(label, current, previous, units, note = "") {
    const delta = current-previous;
    const change = delta === 0 ? "Không đổi so với kỳ trước" :
      (delta > 0 ? "+" : "−")+money(Math.abs(delta))+(units ? " "+units : "")+" so với kỳ trước";
    return '<article class="stat-card"><div class="stat-heading">'+label+'</div><strong class="stat-value">'+money(current)+'</strong>'+
      (note ? '<small class="kpi-note">'+note+'</small>' : "")+'<small class="kpi-delta">'+change+'</small></article>';
  }

  function render(settings) {
    const data = summarize(settings);
    const {active,previous} = data;
    const {departments,current,writer} = settings;
    const balanceNote = data.period === current ? "VND · đến hôm nay" : "VND · cuối kỳ";
    const button = writer ? '<button class="btn btn-primary" data-action="increase">Ghi tăng tài sản</button>' :
      '<a class="btn btn-primary" href="#assets">Tra cứu tài sản</a>';
    const reportButton = (id,label,period=data.period) => '<button type="button" class="btn btn-outline btn-sm" data-action="dashboard-report" data-report="'+id+'" data-period="'+period+'">'+label+'</button>';
    const pending = data.next && data.next < current;
    const next = data.next ? '<div class="panel dashboard-close'+(pending ? " needs-attention" : "")+'"><div><strong>'+
      (pending ? "Kỳ cần chốt: " : "Kỳ đang mở: ")+monthLabel(data.next)+'</strong><small>'+
      (pending ? "Đối chiếu chứng từ và bảng phân bổ trước khi chốt." : "Có thể xem khấu hao dự tính của kỳ.")+'</small></div>'+
      reportButton("allocation","Xem kỳ",data.next)+'</div>' : "";
    const countCards = '<section class="stats-grid dashboard-kpis" aria-label="Chỉ số tài sản">'+
      metric("Tài sản đang quản lý",active.count,previous.count,"tài sản")+
      metric("Nguyên giá đang quản lý",active.cost,previous.cost,"₫",balanceNote)+
      metric("Giá trị còn lại",active.book,previous.book,"₫","VND · theo khấu hao đã chốt")+
      metric("Chi phí khấu hao trong kỳ",active.depreciation,previous.depreciation,"₫",data.closed ? "VND · đã chốt" : "VND · dự tính cả kỳ")+'</section>';
    const table = active.rows.map(row=>[escapeHtml(row.name),money(row.count),money(row.cost),money(row.book),money(row.depreciation)]);
    const exact = rowTable(["Kỳ","Khấu hao (VND)","Ghi tăng (VND)","Ghi giảm (VND)","Trạng thái"],data.comparisons.map(point=>[
      monthLabel(point.month),money(point.depreciation),money(point.increase),money(point.decrease),point.posted ? "Đã chốt" : point.hasData ? "Dự tính" : "Chưa có dữ liệu"
    ]),[1,2,3]);

    return heading("Tổng quan tài sản","Chỉ số, biến động và khấu hao theo kỳ kế toán.",button)+
      '<section class="panel dashboard-filters" aria-label="Bộ lọc tổng quan"><label class="field"><span>Kỳ báo cáo</span><input id="dashboard-period" class="form-control" type="month" min="1900-01" max="'+current+'" value="'+data.period+'"></label>'+
      '<label class="field"><span>Bộ phận</span><select id="dashboard-department" class="form-select">'+filterOptions(departments,data.department,"Tất cả bộ phận")+'</select></label>'+
      '<div class="dashboard-asof">Số dư đến <strong>'+dateLabel(data.asOf)+'</strong></div></section>'+
      countCards+next+
      '<div class="dashboard-visuals"><section class="panel"><div class="panel-heading"><div><h2>Chi phí khấu hao theo kỳ</h2><p>6 tháng đến kỳ đã chọn · VND</p></div></div>'+
      '<div class="chart-content">'+depreciationChart(data.comparisons)+'<div class="chart-legend"><span><i class="legend-line"></i>Đã chốt</span><span><i class="legend-line provisional"></i>Dự tính</span></div></div></section>'+
      '<section class="panel"><div class="panel-heading"><div><h2>Cơ cấu nguyên giá</h2><p>Tỷ trọng trong phạm vi bộ lọc</p></div></div>'+compositionChart(active.rows,active.cost)+'</section></div>'+
      '<div class="dashboard-detail"><section class="panel dashboard-movements-chart"><div class="panel-heading"><div><h2>Ghi tăng và ghi giảm</h2><p>So sánh nguyên giá phát sinh · VND</p></div></div>'+
      '<div class="chart-content">'+movementChart(data.comparisons)+'<div class="chart-legend"><span><i class="legend-fill"></i>Ghi tăng</span><span><i class="legend-fill decrease"></i>Ghi giảm</span></div></div>'+
      '<details class="dashboard-compare"><summary>Xem số liệu so sánh 6 kỳ</summary>'+exact+'</details></section>'+
      '<section class="panel"><div class="panel-heading"><div><h2>Chi tiết theo bộ phận</h2><p>Đến '+dateLabel(data.asOf)+' · Giá trị bằng VND</p></div>'+reportButton("register","Mở sổ tài sản")+
      '</div>'+rowTable(["Bộ phận","Số TS","Nguyên giá","Giá trị còn lại đã chốt",data.closed ? "Khấu hao kỳ" : "Khấu hao dự tính"],table,[1,2,3,4])+
      '<div class="table-footer"><strong>Tổng phạm vi lọc</strong><span>'+money(active.count)+' tài sản · '+money(active.cost)+' ₫ nguyên giá</span></div></section></div>'+
      '<section class="panel"><div class="panel-heading"><h2>Biến động trong kỳ</h2><a class="text-link" href="#movements">Sổ chứng từ</a></div>'+movementTable(data.recent,true)+'</section>';
  }

  return {summarize, render};
})();

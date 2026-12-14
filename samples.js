"use strict";

const demoSamples = (() => {
  const revision = 2;
  const departments = ["Hành chính","Kế toán","Công nghệ thông tin","Vận hành","Sản xuất","Kho vận","Kinh doanh","Kỹ thuật"];
  const categories = ["Thiết bị công nghệ","Thiết bị văn phòng","Phương tiện","Máy móc","Nhà cửa và vật kiến trúc","Thiết bị kho vận","Hạ tầng kỹ thuật","Tài sản vô hình"];
  // Name, cost in million VND, department, category, useful months, months ago, day, residual in million VND.
  const catalog = [
    ["Máy chủ Dell PowerEdge",220,2,0,36,5,1],
    ["Máy in Canon imageRUNNER",48,0,1,60,5,1],
    ["Xe tải Isuzu QKR",685,3,2,96,4,1],
    ["Máy phát điện công nghiệp",318,3,3,84,4,1],
    ["Máy trạm HP Z4 G5",78,2,0,36,3,1],
    ["Bộ nội thất phòng họp",85,0,1,60,3,1],
    ["Máy chủ HPE ProLiant",365,2,0,60,11,6,15],
    ["Bộ lưu điện APC 6 kVA",92,7,0,48,9,14],
    ["Thiết bị lưu trữ Synology",146,2,0,48,8,22,5],
    ["Tường lửa FortiGate",118,2,0,48,6,17],
    ["Hệ thống họp trực tuyến",124,6,0,48,4,11],
    ["Bộ máy tính giao dịch",78,1,0,36,1,3],
    ["Máy photocopy Ricoh",65,0,1,60,12,5],
    ["Hệ thống điều hòa văn phòng",96,0,1,60,8,19,4],
    ["Bàn ghế khu làm việc",125,6,1,72,4,3,6],
    ["Két sắt hồ sơ kế toán",54,1,1,84,14,9],
    ["Tủ hồ sơ chống cháy",68,1,1,60,7,12],
    ["Quầy tiếp khách và nội thất",128,0,1,60,0,6,8],
    ["Xe bán tải Ford Ranger",690,3,2,96,15,17,70],
    ["Xe nâng điện Toyota",468,5,2,84,10,8,35],
    ["Xe công tác Toyota Veloz",730,6,2,96,6,12,80],
    ["Xe bán tải Mitsubishi Triton",785,7,2,96,4,16,90],
    ["Xe điện vận chuyển nội bộ",150,5,2,72,3,5,12],
    ["Xe tải thùng Hino",1250,5,2,120,2,21,160],
    ["Máy phay CNC ba trục",1460,4,3,120,18,13,110],
    ["Máy nén khí trục vít",265,4,3,84,13,5,20],
    ["Máy phát điện dự phòng 200 kVA",436,7,3,96,9,21,32],
    ["Máy hàn laser công nghiệp",387,4,3,84,5,2,27],
    ["Dây chuyền băng tải lắp ráp",348,4,3,96,3,15,35],
    ["Máy đóng gói tự động",615,4,3,96,0,8,55],
    ["Nhà kho thành phẩm số 1",6200,5,4,300,20,2,300],
    ["Nhà xưởng lắp ráp",9800,4,4,360,16,7,500],
    ["Sàn và mái che khu giao nhận",1420,5,4,180,7,10,90],
    ["Văn phòng chi nhánh kinh doanh",3120,6,4,240,5,13,160],
    ["Hệ thống kệ pallet 3 tầng",410,5,5,96,12,11,28],
    ["Cân sàn điện tử 5 tấn",108,5,5,72,10,25,6],
    ["Sàn nâng thủy lực cửa kho",188,5,5,84,8,6,11],
    ["Bộ xe nâng tay tải trọng 3 tấn",72,3,5,60,5,22],
    ["Máy chà sàn nhà xưởng",92,5,5,60,4,14],
    ["Máy quấn màng pallet",145,5,5,72,0,10,9],
    ["Điện mặt trời mái nhà xưởng",860,7,6,120,12,9,75],
    ["Hệ thống bơm phòng cháy chữa cháy",495,7,6,120,9,15,32],
    ["Hệ thống xử lý nước kỹ thuật",280,7,6,96,3,2,20],
    ["Tháp giải nhiệt 100 RT",395,4,6,96,1,9,34],
    ["Giấy phép phần mềm ERP",290,1,7,60,10,4],
    ["Phần mềm quản lý kho WMS",165,5,7,48,6,20],
    ["Phần mềm kế toán nội bộ",90,1,7,24,29,1],
    ["Giấy phép hệ điều hành máy chủ",125,2,7,48,0,12]
  ];
  // Asset number, months ago, date, operation, destination or proceeds in million VND, description.
  const activity = [
    [2,1,11,"transfer",1,"Bàn giao máy in cho phòng kế toán"],
    [6,0,1,"liquidation",10,"Thay thế nội thất phòng họp"],
    [8,3,12,"transfer",2,"Điều chuyển sang phòng máy chủ"],
    [12,0,4,"transfer",6,"Bổ sung máy tính cho điểm giao dịch"],
    [14,1,5,"liquidation",22,"Thay hệ thống điều hòa tiết kiệm điện hơn"],
    [16,1,21,"transfer",0,"Bàn giao két để lưu hồ sơ hành chính"],
    [17,2,8,"decrease",0,"Bàn giao tủ hồ sơ khi thu hẹp văn phòng"],
    [20,0,4,"transfer",4,"Hỗ trợ vận chuyển nội bộ tại xưởng"],
    [24,1,19,"transfer",3,"Chuyển xe sang đội vận hành"],
    [25,3,22,"liquidation",440,"Thanh lý máy phay khi thay dây chuyền"],
    [27,2,10,"transfer",3,"Bổ sung máy dự phòng cho kho vận hành"],
    [31,0,8,"decrease",0,"Kết thúc quyền quản lý nhà kho sau bàn giao"],
    [35,1,15,"transfer",4,"Bàn giao kệ chứa linh kiện cho sản xuất"],
    [38,2,10,"transfer",5,"Gộp thiết bị nâng về kho tập trung"],
    [42,0,10,"liquidation",135,"Thay cụm bơm theo phương án nâng cấp"],
    [43,1,25,"transfer",4,"Bàn giao hệ thống xử lý nước cho nhà xưởng"],
    [45,0,11,"transfer",2,"Bàn giao quản trị phần mềm cho bộ phận CNTT"]
  ];
  const million = 1_000_000;

  function fixtures(month, today) {
    const dateFor = (age, day) => {
      const period = demoLedger.monthOffset(month, -age);
      const [year, number] = period.split("-").map(Number);
      const limit = age ? new Date(Date.UTC(year,number,0)).getUTCDate() : Number(today.slice(-2));
      return period+"-"+String(Math.min(day,limit)).padStart(2,"0");
    };
    const assets = catalog.map(([name,cost,dept,category,life,age,day,residual=0],index) => {
      const code = String(index+1).padStart(3,"0");
      const date = dateFor(age, day);
      return {key:"mau-"+(index+1),id:"TS-"+code,name,cost:cost*million,dept,category,life,residual:residual*million,date,inService:date,
        events:[{kind:"increase",date,target:dept,document:"GT-"+code,note:"Ghi tăng theo biên bản bàn giao",operator:"Dữ liệu mẫu"}]};
    });
    const counters = {transfer:0,decrease:0,liquidation:0};
    const prefix = {transfer:"DC",decrease:"GG",liquidation:"TL"};
    for (const [number,age,day,kind,value,note] of activity) {
      const asset = assets[number-1];
      const date = dateFor(age, day);
      const from = asset.events.findLast(event => event.kind === "transfer")?.target ?? asset.dept;
      const document = prefix[kind]+"-"+String(++counters[kind]).padStart(3,"0");
      const event = {kind,date,from,document,note,operator:"Dữ liệu mẫu"};
      if (kind === "transfer") event.target = value;
      if (kind === "liquidation") event.proceeds = value*million;
      asset.events.push(event);
    }
    return assets;
  }

  function create(month,today) {
    return {...demoLedger.initial(fixtures(month,today),month),sampleRevision:revision};
  }

  function upgrade(previous, month, today) {
    if (previous.sampleRevision >= revision) return previous;
    const pristine = previous.assets.length === 6 && previous.archive.length === 0 &&
      previous.periods.every(period=>period.operator === "Dữ liệu mẫu") &&
      previous.assets.every(asset=>{
        const original = ["GT-"+asset.id.slice(3),...(asset.id === "TS-002" ? ["DC-001"] : asset.id === "TS-006" ? ["TL-001"] : [])];
        return /^TS-00[1-6]$/.test(asset.id) && asset.events.length === original.length &&
          asset.events.every((event,index)=>!event.voided && event.document === original[index]);
      });
    if (pristine || previous.assets.length === 0) return create(month,today);
    const sample = fixtures(month,today);
    const firstOpen = demoLedger.latest(previous) ? demoLedger.monthOffset(demoLedger.latest(previous),1)+"-01" : "1900-01-01";
    const codes = new Set(previous.assets.map(asset=>asset.id));
    const keys = new Set(previous.assets.map(asset=>asset.key));
    for (const asset of sample.filter(item=>!codes.has(item.id))) {
      const date = asset.date < firstOpen ? firstOpen : asset.date;
      if (date > today) continue;
      asset.key = keys.has(asset.key) ? "mau-bo-sung-"+asset.id : asset.key;
      if (date > asset.date) {
        asset.date = date;
        asset.inService = date;
        asset.events[0].date = date;
        const events = [asset.events[0]];
        let dept = asset.dept;
        for (const event of asset.events.slice(1).filter(item=>item.date >= date)) {
          if (event.kind === "transfer" && event.target === dept) continue;
          event.from = dept;
          if (event.kind === "transfer") dept = event.target;
          events.push(event);
        }
        asset.events = events;
      }
      previous.assets.push(asset);
    }
    previous.sampleRevision = revision;
    return previous;
  }

  return {departments,categories,create,upgrade};
})();

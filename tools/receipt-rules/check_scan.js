// Kiểm tra các trường hợp hóa đơn mà luật dòng hàng bản 4 (QuetHoaDon, 23/11/2026) và quy tắc chọn tổng tiền xử lý.
// Chạy: node tools/receipt-rules/check_scan.js
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "..");
global.fetch = undefined;
global.ReceiptRules = require(path.join(root, "www", "receipt-rules.js"));
const E = require(path.join(root, "www", "receipt-engine.js"));
E.init(JSON.parse(fs.readFileSync(path.join(root, "www", "receipt_lexicon.json"), "utf8")),
       JSON.parse(fs.readFileSync(path.join(root, "www", "receipt_model.json"), "utf8")));

// mỗi dòng hóa đơn thành một khung chữ ML Kit (left, top, right, bottom)
const lines = texts => texts.map((t, i) => ({ text: t, bbox: [20, 20 + i * 30, 380, 42 + i * 30] }));
const items = texts => global.ReceiptRules.extractItems(...(w => [w.words, w.boxes])(global.ReceiptRules.toWords(lines(texts))));

let ok = 0, n = 0;
function check(label, got, want) {
  n++;
  const pass = JSON.stringify(got) === JSON.stringify(want);
  if (pass) ok++;
  console.log(`${pass ? "ĐÚNG" : "SAI "}  ${label}${pass ? "" : `\n      được ${JSON.stringify(got)}, mong đợi ${JSON.stringify(want)}`}`);
}

// 1. Hàng cân: giá mỗi kg + khối lượng ở một dòng, thành tiền ở dòng sau
let r = items(["Tên hàng SL Đơn giá Thành tiền", "Rau muống 21 000/KG X 0, 464 KG", "9,744", "Tổng cộng 9,744"]);
check("hàng cân '21 000/KG X 0, 464 KG'", r.items.map(i => [i.name, i.quantity, i.unit_price, i.amount, i.line_ok]),
  [["Rau muống", 0.464, 21000, 9744, true]]);

// 2. Hàng cân không ghi /KG: "0.39 Kg 25,000 9,750"
r = items(["Tên hàng SL Đơn giá Thành tiền", "Táo Mỹ", "0.39 Kg 25,000 9,750", "Tổng cộng 9,750"]);
check("số lượng thập phân '0.39 Kg 25,000 9,750'", r.items.map(i => [i.name, i.quantity, i.amount]), [["Táo Mỹ", 0.39, 9750]]);

// 3. Số dính chữ trong tên không phải số lượng
r = items(["Tên hàng SL Đơn giá Thành tiền", "Coca Cola 330ml 2 45,000 90,000", "Tổng cộng 90,000"]);
check("'Coca Cola 330ml 2 45,000 90,000' có số lượng 2", r.items.map(i => [i.quantity, i.unit_price, i.line_ok]), [[2, 45000, true]]);

// 4. "công nghiệp" trong tên không làm dừng bảng món
r = items(["Tên hàng SL Đơn giá Thành tiền", "Trứng gà công nghiệp", "10 3,500 35,000", "Bánh mì 1 15,000", "Tổng cộng 50,000"]);
check("'Trứng gà công nghiệp' không bị coi là dòng tổng", r.items.map(i => i.name), ["Trứng gà công nghiệp", "Bánh mì"]);

// 5. Mã thuế Co.op không phải tên hay số lượng
r = items(["Mặt hàng SL Đơn giá Thành tiền", "8934673100113 Sữa đặc", "VAT05% 58,500.00 58,500.00", "Tổng cộng 58,500"]);
check("bỏ 'VAT05%' khỏi dòng hàng", r.items.map(i => [i.name, i.quantity, i.amount]), [["Sữa đặc", 1, 58500]]);

// 6. Một dòng mất chữ số: sửa nhờ tổng in sẵn
r = items(["Tên hàng SL Đơn giá Thành tiền", "Sữa tươi 2 45,000 0,000", "Bánh mì 1 15,000", "Tổng cộng 105,000"]);
check("sửa '45,000 x 2 = 0,000' nhờ tổng 105,000", r.items.map(i => [i.amount, !!i.repaired]), [[90000, true], [15000, false]]);

// 7–8. Chọn tổng tiền khi có chiết khấu cả đơn: tổng các món 78.000, khách trả 70.200
const disc = lines(["CO.OP FOOD", "Tên hàng SL Đơn giá Thành tiền", "Sữa tươi 2 24,000 48,000", "Bánh mì 2 15,000 30,000",
  "Tổng cộng 78,000", "Chiết khấu 10% 7,800", "Thanh toán 70,200", "Tiền khách đưa 100,000", "Tiền thừa 29,800"]);
let o = E._t.applyRules({ total: 70200, candidates: [70200, 78000], conf: 0.6 }, disc);
check("đã đọc 70.200 (in trên dòng 'Thanh toán'): giữ 70.200", [o.total, o.itemsCheck.status], [70200, "verified"]);
o = E._t.applyRules({ total: 100000, candidates: [100000], conf: 0.4 }, disc);
check("đã đọc nhầm 100.000 (tiền khách đưa): lấy tổng các món", [o.total, o.conf], [78000, 0.95]);

console.log(`\n${ok}/${n} trường hợp đúng`);
process.exitCode = ok === n ? 0 : 1;

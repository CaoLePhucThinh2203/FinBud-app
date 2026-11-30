# Luật đọc hóa đơn từ QuetHoaDon

`www/receipt-rules.js` là bản JS của các luật thuần Python trong đồ án
[QuetHoaDon](https://github.com/CaoLePhucThinh2203/QuetHoaDon) (`src/extraction/`):

| Python (QuetHoaDon) | JS (FinBud) |
|---|---|
| `line_items.py` (bản luật 4, 23/11/2026): `text_slope`, `group_lines`, `parse_amounts`, `extract_items`, `check_items` | `textSlope`, `groupLines`, `parseAmounts`, `extractItems`, `checkItems` |
| `total_check.py`: `choose_total` | `chooseTotal` |
| `datetime_rules.py`: `extract_time`, `datetime_candidates`, `read_datetime`; `field_eval.normalize_date` | `extractTime`, `datetimeCandidates`, `readDatetime`, `normalizeDate` |
| `rules.py`: `fold`, `rule_total`; `decode.py`: `merge_split_amount`, `parse_amount_token`, `amount_candidates`; `metrics.normalize_amount` | `fold`, `ruleTotal`, `mergeSplitAmount`, `parseAmountToken`, `amountCandidates`, `normalizeAmount` |
| `field_cleanup.py`: `dedupe_tokens`, `strip_trailing_junk`, `clean_field` | `dedupeTokens`, `stripTrailingJunk`, `cleanField` |

`receipt-engine.js` gọi các luật này sau bước chấm điểm dòng (`applyRules`): danh sách món, xác nhận tổng khi tổng các
món bằng một số in trên hóa đơn, ngày giờ, làm sạch tên cửa hàng.

Bản luật 4 đọc thêm: hàng cân ký (`21 000/KG X 0,464 KG`, `0.39 Kg 25,000 9,750`, khối lượng nằm riêng một dòng), không lấy
số dính chữ làm số lượng (`330ml`, `80g`), không cắt bảng món ở chữ "công" trong tên, bỏ mã thuế `VAT05%`, nhận tiêu đề cột
bị OCR đọc méo, gom dòng theo độ nghiêng của ảnh, ghép số bị tách thành hai khung chồng nhau, và sửa một dòng mất chữ số
khi tổng in sẵn cho phép.

**Chọn tổng tiền** (`choose_total`): khi tổng các món bằng một số trên dòng "tổng", app giữ tổng đã đọc nếu nó cũng in trên
một dòng "tổng" (ví dụ tổng sau chiết khấu cả đơn: `Tổng cộng 78,000` → `Thanh toán 70,200`), không thì lấy tổng các món.

```bash
node tools/receipt-rules/check_scan.js     # 8 trường hợp: hàng cân, 330ml, "công nghiệp", VAT, sửa dòng, chiết khấu cả đơn
```

## Chọn tên cửa hàng (riêng của FinBud, không có trong QuetHoaDon)

`receipt-engine.js` (`pickSeller`) bỏ qua dòng tiêu đề / nhãn khi chọn tên cửa hàng. Kiểm tra trên 12 kiểu đầu hóa đơn và
21 tên / nhãn dễ nhầm:

```bash
node tools/receipt-rules/check_seller.js
```

## Kiểm tra JS khớp Python

Cần một bản clone QuetHoaDon (chỉ đọc, script không ghi gì vào đó) và Python có `numpy`:

```bash
git clone --depth 1 https://github.com/CaoLePhucThinh2203/QuetHoaDon.git ../QuetHoaDon
python tools/receipt-rules/check_rules.py ../QuetHoaDon
```

Script sinh ngẫu nhiên (seed cố định) khoảng 31.000 ca — hóa đơn có dòng hàng, giảm giá, mã vạch, nhiều kiểu viết số,
hàng cân ký, mã VAT, ảnh nghiêng, số bị tách thành hai khung; ngày giờ bị OCR tách; số tiền bị tách; tên cửa hàng dính số
điện thoại; chọn tổng tiền — chạy cùng ca qua hàm Python gốc và hàm JS rồi so từng kết quả. Bản hiện tại khớp 100 % với
QuetHoaDon commit `0363671` (24/11/2026). Khi QuetHoaDon sửa luật, sửa `receipt-rules.js` theo rồi chạy lại.

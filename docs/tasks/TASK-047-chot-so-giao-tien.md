# TASK-047: Chốt sổ giao tiền cho chủ (gym)

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`). Có phần lõi (cấu trúc bảng, luật tiền): Opus đọc từng dòng.

## Mục tiêu

Mỗi tuần, mỗi tháng hoặc khi cần, nhân viên **chốt sổ**: từ lần chốt sổ trước đến nay thu bao nhiêu, chi bao nhiêu,
tiền mặt trong két còn bao nhiêu, **giao cho chủ bao nhiêu, để lại két bao nhiêu** làm tiền lẻ. Chốt xong app tạo
**ảnh phiếu chốt sổ** để nhân viên gửi Zalo cho chủ. Sau khi chốt, mọi khoản thuộc kỳ đã chốt **bị khóa**, không sửa,
không xóa, không hủy được nữa.

Quyết định của chủ dự án (21/11/2026):
- **Giữ cả "Chốt ca"** như hiện nay. Chốt sổ là bước riêng, **gom các ca đã chốt** từ lần chốt sổ trước.
- Tiền **chuyển khoản chỉ để xem** (vào thẳng tài khoản chủ), tiền phải giao chỉ là tiền mặt.
- Chủ xác nhận bằng **ảnh phiếu gửi Zalo**, không thêm mã PIN chủ.
- **Khóa sổ**: đơn, khoản thu chi thuộc kỳ đã chốt không sửa/xóa/hủy được.

## Tài liệu cần đọc

- `CLAUDE.md` (Quy tắc dữ liệu, Giao diện), `AGY.md` (mục 4)
- `src/db/schema.ts` (`Shift`, `ShiftSummary`, `CashEntry`, các `this.version`, `TABLE_NAMES`, `SCHEMA_VERSION`)
- `src/domain/shift.ts` + `shift.test.ts` (cách tính tiền két, test mẫu dùng `fake-indexeddb`)
- `src/domain/order.ts` (`cancelOrder`), `src/domain/util.ts` (`stamp`)
- `src/features/shift/ShiftPage.tsx` (giao diện chốt ca, chia sẻ ảnh phiếu ca: làm theo y kiểu này)
- `src/features/settings/CashPage.tsx` (thêm/xóa/hoàn tác khoản thu chi)
- `src/features/orders/OrdersPage.tsx` (nút hủy đơn)
- `src/printing/reportImage.ts` (`renderShiftReport`: làm hàm vẽ phiếu mới theo y kiểu này), `src/printing/share.ts`
- `src/features/settings/MorePage.tsx`, `src/App.tsx` (thêm mục menu + route)
- `src/backup/backup.ts` (sao lưu dựa vào `TABLE_NAMES`)

## Phạm vi file

Tạo mới:
- `src/domain/handover.ts` + `src/domain/handover.test.ts`
- `src/features/handover/HandoverPage.tsx`

Sửa:
- `src/db/schema.ts`: thêm kiểu `Handover`, `HandoverSummary`, bảng `handovers`, `this.version(6)`, `SCHEMA_VERSION = 6`,
  thêm `'handovers'` vào cuối `TABLE_NAMES`. **Không sửa version 1–5.**
- `src/domain/order.ts`: `cancelOrder` kiểm tra khóa sổ.
- `src/features/settings/CashPage.tsx`: xóa / hoàn tác khoản thu chi đi qua hàm domain có kiểm tra khóa sổ (tạo hàm
  `deleteCashEntry`, `restoreCashEntry` trong `src/domain/handover.ts` hoặc file domain mới `src/domain/cash.ts` + test).
- `src/features/orders/OrdersPage.tsx`: đơn bị khóa thì ẩn nút hủy, hiện chữ nhỏ "Đã chốt sổ".
- `src/features/shift/ShiftPage.tsx`: gợi ý tiền đầu ca (xem mục 4).
- `src/printing/reportImage.ts`: thêm `renderHandoverReport`.
- `src/features/settings/MorePage.tsx`, `src/App.tsx`.
- `docs/MAY-TRANG-THAI.md`: thêm một mục ngắn "Chốt sổ giao tiền" (luật khóa sổ, hủy lần chốt gần nhất).
- `docs/tasks/TASK-047-chot-so-giao-tien.md` (mục Báo cáo)

## 1. Dữ liệu (`schema.ts`)

```ts
export interface HandoverSummary {
  shiftCount: number;        // số ca gom vào
  cashSales: number;         // cộng summary.cashSales các ca
  transferSales: number;     // chỉ để xem
  debtCollected: number;
  cashIn: number;
  cashOut: number;           // chi từ két
  cashRefunds: number;
  outsidePaid: number;       // chi chủ trả ngoài (chỉ để xem), tính từ cashEntries trong khoảng kỳ
  shiftDiff: number;         // cộng (countedCash - expectedCash) các ca: thừa dương, thiếu âm
  orderCount: number;
}

export interface Handover extends Base {
  fromAt: number;            // closedAt của lần chốt sổ trước (lần đầu: openedAt của ca sớm nhất được gom)
  closedAt: number;
  staffName?: string;
  cashOnHand: number;        // tiền mặt trong két = countedCash của ca cuối cùng được gom
  handedCash: number;        // giao chủ
  keptCash: number;          // để lại két = cashOnHand - handedCash
  summary: HandoverSummary;
  shiftIds: string[];
  note?: string;
}
```
- `this.version(6).stores({ handovers: 'id, closedAt' })`. Bảng mới nên không cần `upgrade`.
- File sao lưu cũ (không có `handovers`) phải khôi phục được: `restoreBackup` đã bỏ qua bảng thiếu, chỉ cần test.

## 2. Luật (`src/domain/handover.ts`, hàm thuần tách riêng để test)

- `getLockAt(): Promise<number>`: `closedAt` của lần chốt sổ **chưa xóa mềm** mới nhất; chưa có thì `0`.
- **Ca được gom** = ca đã chốt (`closedAt != null`, chưa xóa) có `closedAt > lockAt` và `<= lúc chốt`.
- `summarizeHandover(shifts, cashEntries, range)` (thuần): cộng các trường `summary` của ca (trường thiếu ở bản ghi
  cũ = 0), `outsidePaid` = tổng `cashEntries` loại `out`, `paidFrom === 'outside'`, chưa xóa, `at` trong `(from, to]`.
  `cashOnHand` = `countedCash` của ca có `closedAt` lớn nhất.
- `previewHandover(now)`: trả về số liệu xem trước, hoặc lý do không chốt được:
  - **đang có ca mở** → "Đang có ca chưa chốt. Hãy chốt ca trước rồi chốt sổ."
  - **không có ca nào mới** → "Chưa có ca nào chốt từ lần chốt sổ trước."
- `closeHandover({ handedCash, staffName, note })`: trong **một transaction** gồm `shifts`, `cashEntries`, `handovers`:
  tính lại xem trước (không tin số từ giao diện), kiểm tra `handedCash` là số nguyên, `0 <= handedCash <= cashOnHand`
  (lỗi tiếng Việt), ghi bản ghi `Handover` (`stamp`, `keptCash = cashOnHand - handedCash`).
- `cancelLastHandover(id)`: chỉ hủy được **lần chốt sổ mới nhất** chưa xóa; xóa mềm (`deletedAt`). Hủy xong thì kỳ đó
  mở khóa lại (vì `getLockAt` bỏ qua bản ghi đã xóa). Không phải lần mới nhất → lỗi "Chỉ hủy được lần chốt sổ gần nhất".
- `listHandovers(limit = 30)`: mới nhất trước, gồm cả bản đã hủy (giao diện ghi "Đã hủy").
- **Khóa sổ** (dùng `getLockAt`):
  - `cancelOrder`: đơn đã thanh toán có `paidAt <= lockAt` → ném lỗi "Đơn thuộc kỳ đã chốt sổ, không hủy được".
  - Xóa / hoàn tác khoản thu chi có `at <= lockAt` → ném lỗi "Khoản này thuộc kỳ đã chốt sổ, không sửa được".
  - Thêm khoản thu chi mới luôn lấy `at = Date.now()` như hiện nay, nên không cần chặn.
  - Kiểm tra khóa nằm **bên trong** transaction của thao tác đó (đọc `handovers` trong cùng transaction).

## 3. Màn "Chốt sổ giao tiền" (`/chot-so`)

- Menu "Thêm", nhóm có "Thu chi khác" / "Chốt ca": mục **"Chốt sổ giao tiền"**, gợi ý "Tổng kết thu chi, giao tiền cho
  chủ", biểu tượng có sẵn (vd `cash`), `show: isGym`. Route `chot-so` qua `guard(...)` như các trang khác.
- **Khối xem trước** (card): "Từ <ngày giờ> đến bây giờ · <n> ca". Các dòng:
  - Tiền mặt bán được, Thu nợ, Thu khác, Chi từ két (bấm xem chi theo loại, dùng `summarizeShiftCashOut` trên cả kỳ),
    Hoàn tiền hủy đơn (chỉ hiện khi > 0).
  - Chênh lệch khi chốt các ca (thừa xanh / thiếu đỏ, 0 thì "Khớp").
  - **Tiền mặt đang có trong két** (chữ to).
  - Dòng nhỏ màu xám, để xem: "Chuyển khoản: <số> (vào tài khoản chủ, không giao)", "Chủ trả ngoài: <số>".
- Không chốt được → hiện lý do + nút đi tới "Chốt ca".
- **Nhập**: "Tên người chốt" (nhớ tên lần trước như ShiftPage), "Để lại két làm tiền lẻ" (`MoneyInput`, mặc định =
  `keptCash` lần chốt sổ trước, nếu lớn hơn `cashOnHand` thì = `cashOnHand`), hiện ngay **"Giao chủ: <số>"** chữ to =
  `cashOnHand - để lại`. Ghi chú (không bắt buộc).
- Nút **"Chốt sổ"** → `confirmDialog` nêu rõ số giao chủ và "Sau khi chốt, các đơn và khoản thu chi trong kỳ không sửa,
  không hủy được nữa." → `closeHandover` → màn kết quả có nút **"Gửi phiếu cho chủ"** (ảnh) và "Xong".
- **Lịch sử** dưới cùng: mỗi lần chốt một dòng: ngày giờ, người chốt, giao chủ, để lại; bấm mở xem lại chi tiết +
  "Gửi lại phiếu". Lần mới nhất có nút "Hủy lần chốt này" (`confirmDialog`: "Hủy chốt sổ thì các khoản trong kỳ được
  sửa lại. Chỉ làm khi chốt nhầm."). Bản đã hủy hiện mờ, chữ "Đã hủy".

## 4. Tiền đầu ca

Trong `ShiftPage`, khi mở ca mới: nếu lần chốt sổ mới nhất (chưa hủy) có `closedAt` **sau** ca đã chốt gần nhất thì ô
"Tiền đầu ca" mặc định = `keptCash` của lần chốt sổ đó (vì chủ đã lấy phần còn lại), kèm chữ nhỏ "Theo lần chốt sổ
<ngày>". Ngược lại mặc định = `countedCash` của ca gần nhất (nếu đang mặc định 0 thì vẫn giữ cách cũ, chỉ thêm gợi ý).
Người dùng vẫn sửa được.

## 5. Ảnh phiếu (`renderHandoverReport`)

Theo kiểu `renderShiftReport`: tên tiệm, tiêu đề "PHIẾU CHỐT SỔ GIAO TIỀN", từ – đến, số ca, người chốt; các dòng ở
mục 3; khối nổi bật **"Giao chủ"** và "Để lại két"; dòng "Chuyển khoản (để đối chiếu)"; ghi chú; giờ tạo phiếu. Tên
file `chot-so-YYYYMMDD-HHmm.png`. Chia sẻ bằng `shareCanvas`.

## 6. Test bắt buộc (`handover.test.ts`, `fake-indexeddb` như `shift.test.ts`)

- `summarizeHandover`: cộng đúng nhiều ca, ca cũ thiếu `cashRefunds`, `shiftDiff` thừa/thiếu, `outsidePaid` chỉ tính
  `paidFrom: 'outside'` trong khoảng, bỏ bản ghi xóa mềm.
- `previewHandover`: lỗi khi có ca mở; lỗi khi không có ca mới; lần đầu gom mọi ca đã chốt; lần sau chỉ gom ca sau
  lần chốt trước; `cashOnHand` lấy ca chốt muộn nhất.
- `closeHandover`: `handedCash` âm / lớn hơn két / không nguyên → lỗi; đúng → `keptCash` đúng, `shiftIds` đúng.
- Khóa sổ: hủy đơn đã thanh toán trước khi chốt → lỗi; hủy đơn sau khi chốt → được; xóa khoản thu chi trước khi chốt
  → lỗi; sau khi `cancelLastHandover` → hủy đơn đó lại được.
- `cancelLastHandover` trên bản không phải mới nhất → lỗi.
- Sao lưu: file sao lưu không có `handovers` (schemaVersion 5) khôi phục được; xuất/khôi phục giữ `handovers`.

## Điều cấm

- Không sửa version 1–5 trong `schema.ts`. Không sửa thẳng `product.stock`, `customer.debt`. Tiền là số nguyên VND.
- Không sửa file ngoài phạm vi. Không cài package. Không chạy `wrangler`, không triển khai, không commit.
- Chữ tiếng Việt thường ngày ("hóa", "hủy"), không emoji, không dấu chấm than. Dùng `confirmDialog`, `toast`, class
  chung `btn-primary`, `card`, `input`. 360px không cuộn ngang, nút cao ≥ 44px.

## Lệnh kiểm tra

`npm run test`, `npm run build` (phải đạt cả hai).

## Báo cáo

### Đã làm gì
- Mở rộng cấu trúc dữ liệu trong [src/db/schema.ts](file:///E:/AI_Graphic/quanly_shop/src/db/schema.ts): thêm `HandoverSummary`, `Handover`, bảng `handovers`, `this.version(6).stores({ handovers: 'id, closedAt' })`, tăng `SCHEMA_VERSION = 6`, thêm `'handovers'` vào cuối `TABLE_NAMES` (giữ nguyên version 1–5).
- Viết phần logic nghiệp vụ chốt sổ và khóa sổ trong [src/domain/handover.ts](file:///E:/AI_Graphic/quanly_shop/src/domain/handover.ts): `getLatestHandover`, `getLockAt`, `summarizeHandover`, `handoverCashOutDetails`, `previewHandover`, `closeHandover`, `cancelLastHandover`, `listHandovers`, `deleteCashEntry`, `restoreCashEntry`.
- Cập nhật `cancelOrder` trong [src/domain/order.ts](file:///E:/AI_Graphic/quanly_shop/src/domain/order.ts): đọc `handovers` trong cùng transaction, chặn hủy đơn đã thanh toán có `paidAt <= lockAt`.
- Tạo màn hình [src/features/handover/HandoverPage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/handover/HandoverPage.tsx): xem trước số liệu kỳ (bấm mở chi tiết chi từ két theo loại qua `summarizeShiftCashOut`), lý do + nút sang `/ca` khi chưa chốt được, nhập tên người chốt (lưu `localStorage`), tiền để lại két (mặc định theo `keptCash` lần trước), hiện ngay tiền giao chủ, xác nhận bằng `confirmDialog`, màn kết quả có nút "Gửi phiếu cho chủ" và "Xong", lịch sử chốt sổ kèm modal chi tiết, "Gửi lại phiếu" và "Hủy lần chốt này" cho lần mới nhất chưa hủy.
- Cập nhật [src/printing/reportImage.ts](file:///E:/AI_Graphic/quanly_shop/src/printing/reportImage.ts): thêm `handoverReportFilename` (`chot-so-YYYYMMDD-HHmm.png`) và `renderHandoverReport` theo kiểu `renderShiftReport`.
- Cập nhật [src/features/settings/CashPage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/settings/CashPage.tsx): xóa / hoàn tác khoản thu chi qua `deleteCashEntry` / `restoreCashEntry`, ẩn nút xóa và hiện chữ nhỏ "Đã chốt sổ" với khoản có `at <= lockAt`.
- Cập nhật [src/features/orders/OrdersPage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/orders/OrdersPage.tsx): ẩn nút hủy và hiện chữ nhỏ "Đã chốt sổ" ở `OrderDetail` khi đơn `paid` có `paidAt <= lockAt`.
- Cập nhật [src/features/shift/ShiftPage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/shift/ShiftPage.tsx): gợi ý tiền đầu ca mặc định bằng `keptCash` kèm dòng "Theo lần chốt sổ `<ngày>`" khi lần chốt sổ mới nhất sau ca chốt gần nhất; ngược lại giữ mặc định `0` và hiện gợi ý "Ca trước đếm được: `<số>`".
- Gắn menu trong [src/features/settings/MorePage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/settings/MorePage.tsx) (`show: isGym`) và route `/chot-so` qua `guard(...)` trong [src/App.tsx](file:///E:/AI_Graphic/quanly_shop/src/App.tsx).
- Cập nhật tài liệu trạng thái trong [docs/MAY-TRANG-THAI.md](file:///E:/AI_Graphic/quanly_shop/docs/MAY-TRANG-THAI.md) (mục 9 "Chốt sổ giao tiền").
- Viết test đơn vị và tích hợp (`fake-indexeddb`) trong [src/domain/handover.test.ts](file:///E:/AI_Graphic/quanly_shop/src/domain/handover.test.ts) cho đủ các ca ở mục 6.

### File đã tạo / sửa
- Tạo mới: `src/domain/handover.ts`, `src/domain/handover.test.ts`, `src/features/handover/HandoverPage.tsx`.
- Sửa: `src/db/schema.ts`, `src/domain/order.ts`, `src/features/settings/CashPage.tsx`, `src/features/orders/OrdersPage.tsx`, `src/features/shift/ShiftPage.tsx`, `src/printing/reportImage.ts`, `src/features/settings/MorePage.tsx`, `src/App.tsx`, `docs/MAY-TRANG-THAI.md`, `docs/tasks/TASK-047-chot-so-giao-tien.md`.

### Lệnh đã chạy và kết quả thật
- `npm run test`: thoát mã 1. Kết quả: **34/35 file test đạt**, **321/322 test đạt** (toàn bộ test mới trong `src/domain/handover.test.ts` đạt). Có **1 test hỏng ngoài phạm vi file**:
  - `src/domain/domain.test.ts:303` (`sao lưu > xuất rồi khôi phục giữ nguyên memberships và dữ liệu gym`): `expect(before.schemaVersion).toBe(5)` nhưng nhận `6` do task yêu cầu tăng `SCHEMA_VERSION = 6`. Chưa sửa file này vì không nằm trong mục "Phạm vi file".
- `npm run build`: thoát mã 0 (`tsc --noEmit && tsc -p worker --noEmit && tsc -p tap --noEmit && vite build && vite build -c vite.config.tap.ts` đều đạt).

### Giả định đã đặt
- Ở `previewHandover` / `closeHandover` cho **lần chốt sổ đầu tiên** (`lockAt === 0`), `Handover.fromAt` được ghi là `openedAt` của ca sớm nhất được gom (đúng mục 1), nhưng khoảng lọc `outsidePaid` truyền vào `summarizeHandover` dùng `from = minOpenedAt - 1` để khoản chi ngoài két ghi trong cùng mili-giây với lúc mở ca đầu tiên vẫn được tính (còn các khoản trước khi mở ca đầu tiên thì không).
- Với `ShiftPage`: do code hiện tại đang mặc định `openingCash = 0`, khi chưa có lần chốt sổ sau ca gần nhất thì giữ nguyên mặc định `0` và chỉ thêm gợi ý "Ca trước đếm được: `<số>`" theo đúng lưu ý mục 4.
- Route `/chot-so` trong `App.tsx` chặn không cho loại hình khác `gym` vào thẳng URL (chuyển hướng về `/`, giống route `/pt` và `/le-tan`).
- Chưa xác định rõ trường hợp xem lại chi tiết chi từ két trong `HandoverPage` nếu có khoản chi từ két phát sinh *giữa hai ca* (không nằm trong `summary.cashOut` của từng ca): phần tổng `cashOut` vẫn cộng đúng `summary.cashOut` của các ca theo mục 2, còn phần chi tiết theo loại gọi `summarizeShiftCashOut` trên cả khoảng `(fromAt, closedAt]` (hoặc `[fromAt, closedAt]` ở kỳ đầu).

### Việc chưa thử
- Mở app thực tế trên trình duyệt, xem trên điện thoại, kiểm tra bố cục ở chiều rộng 360px (không cuộn ngang, chiều cao nút): **chưa thử**.
- Kiểm tra trực quan ảnh canvas phiếu chốt sổ (`renderHandoverReport`) và thao tác chia sẻ file ảnh qua Zalo trên điện thoại: **chưa thử**.

### Câu hỏi còn mở
- Cần cập nhật `expect(before.schemaVersion).toBe(6)` trong `src/domain/domain.test.ts:303` (nằm ngoài phạm vi file của task này).
- Nếu có khoản chi từ két ghi lúc *giữa hai ca* (không thuộc ca nào), anh/chị muốn `HandoverSummary.cashOut` giữ nguyên cộng từ `shift.summary.cashOut` như hiện nay hay tính trực tiếp từ `cashEntries` cả kỳ như `outsidePaid`?

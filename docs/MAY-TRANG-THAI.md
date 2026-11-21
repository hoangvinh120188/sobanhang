# Các máy trạng thái trong app

Mỗi mục: các trạng thái, luật nằm ở đâu, điều không được phá. Sửa luật thì sửa đúng file nêu ở đây và chạy test của nó.
Đừng thêm `if (status === ...)` rải rác ở giao diện; hỏi hàm luật.

## 1. Cửa vào app — `src/features/auth/gate.ts` (`entryStage`, có test)

`login` → `pin-setup` → `setup` → `app`. Đầu vào: `signedIn` (máy đã đăng nhập Google, chưa tự đăng xuất),
`hasPin`, `settings.onboarded`. `App.tsx` chỉ chọn bộ route theo kết quả.

- `signedIn` **khác** `session`: hết phiên đăng nhập (401) chỉ làm mất `session` (không sao lưu được), **không** đá
  ra khỏi app. Chỉ `logout()` (chủ tiệm tự đăng xuất, Quên PIN, xoá tài khoản) mới về `login`. Xem mục 4.

## 2. Khoá PIN — `src/features/auth/pin.ts` (có test)

`mở` ↔ `khoá` (sau 5 phút không mở app, `shouldLock`). Sai 5 lần → chờ 30 giây (`failState`, `registerFail`).
`sellFree` bật thì khi khoá vẫn bán được, chỉ khoá các trang quản lý (`guard` trong `App.tsx`).
Dữ liệu PIN ở localStorage, không vào file sao lưu.

## 3. Đơn hàng — `src/domain/orderState.ts` (`orderPhase`, `ORDER_ACTIONS`, `canDo`, có test)

```
open ──pay──▶ paid                       (bán thường)
open ──pay──▶ waiting ──serve──▶ served  (bán theo số, serve/unserve qua lại)
open ──merge(nguồn)──▶ merged
open | paid | waiting | served ──cancel──▶ cancelled   (đã thanh toán thì hoàn kho, hoàn nợ)
```
Chỉ `open` được sửa, báo bếp, chuyển/gộp/tách bàn. Thực hiện chuyển: `order.ts` (pay, cancel), `table.ts`
(move, merge, split, kitchen), `serving.ts` (serve). Trừ kho chỉ khi `pay`, trong cùng transaction.
`sentQty` trên từng món = số đã báo bếp; `kitchenLines` tính phần chênh lệch.

## 4. Đăng nhập đám mây — `src/cloud/api.ts` (`useCloud`)

- `config`: `undefined` (chưa hỏi) | `null` (không có máy chủ / mất mạng) | có giá trị.
- `session`: có token. Máy chủ cấp token mới mỗi lần `GET /api/me`, nên dùng đều thì phiên không hết.
  401 → `dropSession()`; 403 (tài khoản bị khoá) → chỉ báo lỗi.
- Thuê bao: `worker/sub.ts` (`isActive`, `extend`): dùng thử → đã trả → hết hạn; hết hạn vẫn lấy lại được bản cũ.

## 5. Tự sao lưu đám mây — `src/cloud/cloudBackup.ts` (`autoCloudBackup`)

Chỉ đẩy khi đủ hết: có phiên, có mạng, đã đặt mật khẩu sao lưu, đã quá 20 giờ từ lần trước, máy có ít nhất 1 đơn,
thuê bao còn hạn. Lỗi thì im lặng, lần sau thử lại.

## 6. Giỏ hàng — `src/features/pos/cartStore.ts`

- `orderId` trống = đơn mới chưa lưu; có = đang mở một đơn chờ.
- `dirty` = có thay đổi chưa lưu. Trước khi thay giỏ bằng đơn khác phải hỏi nếu `dirty`.
- Giỏ được giữ tạm trong máy ở localStorage (`sbh.cart`, phiên bản 1); tắt app / tải lại trang không mất, khi mở lại mà đơn chờ đã đóng thì xoá giỏ.
- Gộp dòng (`sameLine`, `addOrderLine` trong `src/domain/order.ts`): bấm thêm món chỉ cộng dồn vào dòng có sẵn khi cùng món + cùng size/topping + cùng ghi chú (so sánh sau khi `trim`, không phân biệt hoa thường; rỗng = không ghi chú). Khác ghi chú thì tạo dòng mới.
- Tách dòng khi sửa ghi chú (`splitLineWithNote` trong `src/domain/order.ts`): dòng có số lượng ≥ 2 khi đổi ghi chú và chọn "Chỉ 1 ly" sẽ tách 1 ly ra dòng mới (`id` mới) mang ghi chú mới, dòng cũ còn `N − 1` ly giữ ghi chú cũ; `sentQty` giữ đúng (`dòng cũ = min(sent, N − 1)`, `dòng mới = max(0, sent − (N − 1))`). Nếu dòng mới trùng hẳn với một dòng khác chưa báo bếp (`sentQty` = 0) thì gộp vào dòng đó; đã báo bếp thì để riêng.
- Ly đã báo bếp rồi mới tách đổi ghi chú: lần báo bếp sau in "bớt 1 ly ghi chú cũ, thêm 1 ly ghi chú mới" (vì
  `kitchenLines` so theo `id` của đơn đã lưu), để quầy pha biết làm lại. Chủ dự án duyệt 18/11/2026.

## 7. Ca bán — `src/domain/shift.ts`

- Trạng thái: `chưa mở` → `đang mở` (`closedAt` trống, không `deletedAt`) → `đã chốt` (`closedAt` có giá trị, lưu `countedCash`, `summary`, `note`).
- Mỗi lúc chỉ có tối đa một ca `đang mở`: `openShift` kiểm tra trong transaction, đang có ca mở sẽ báo lỗi `'Đang có ca chưa chốt'`; ca `đã chốt` không chốt lại được (`closeShift` báo lỗi `'Ca này đã chốt'`).
- Công thức tiền mặt phải có trong khoảng `[openedAt, closedAt hoặc bây giờ]`: `expectedCash = openingCash + cashSales + debtCollected + cashIn - cashOut - cashRefunds` (`cashRefunds`: đơn tiền mặt bán trước ca, huỷ trong ca; chuyển khoản chỉ để xem, không cộng vào két; đơn đã huỷ và bản ghi xoá mềm bỏ qua; thu nợ chỉ tính dòng `amount < 0` không có `orderId`).

## 8. Màn hình làm món — `worker/kitchenRoom.ts` (`applyKitchen`)

```
new ──claim──▶ doing(máy A) ──done──▶ done ──undo (≤10 phút, máy nào cũng được)──▶ doing(máy bấm)
new ──done──▶ done                    doing(A) ──unclaim (chỉ A)──▶ new
new | doing ──cancelOrder──▶ cancelled          new | doing ──served──▶ done (doneBy "Máy bán hàng")
```

- `add`, `cancelOrder`, `served` chỉ máy bán hàng; `claim`, `unclaim`, `done`, `undo` chỉ máy làm món.
- Máy B bấm `claim` hoặc `done` phiếu đang do máy A làm thì từ chối; `add` trùng `id` bỏ qua êm, `lines` rỗng từ chối. Phòng giữ tối đa 300 phiếu trong 24 giờ.
- Hàng chờ máy bán hàng (`sbh.kitchenOutbox` trong localStorage, `src/cloud/kitchenLink.ts`): lưu tin `add`/`cancelOrder`/`served` khi bật `settings.kitchenScreen`; bỏ tin cũ quá 12 giờ, tối đa 200 tin. Có mạng và đang nối `online` thì gửi lần lượt, bỏ khỏi hàng chờ ngay khi `ws.send` không lỗi; phòng trả `rejected` thì `console.warn`, không gửi lại.
- Khi mọi phiếu (trừ `cancelled`) của một đơn sang `done` (`ordersToServe` trong `src/domain/kitchenFeed.ts`), máy bán hàng tự chuyển đơn `serving: 'waiting'` sang `done` (`markServed`).

## 9. Chốt sổ giao tiền — `src/domain/handover.ts`

- Trạng thái: chưa chốt (gom các ca đã chốt có `closedAt > lockAt`) → đã chốt (`Handover`, giữ `fromAt`, `closedAt`, `cashOnHand`, `handedCash`, `keptCash`, `shiftIds`) → đã hủy (`deletedAt`, xóa mềm).
- Điều kiện chốt (`previewHandover`, `closeHandover`): không được có ca đang mở và phải có ít nhất một ca đã chốt từ lần chốt trước; `handedCash` là số nguyên trong `[0, cashOnHand]`.
- Luật khóa sổ (`getLockAt`): trả về `closedAt` của lần chốt sổ chưa xóa mềm mới nhất (`0` nếu chưa có). Bên trong transaction của `cancelOrder` (đơn `paid` có `paidAt <= lockAt`) và `deleteCashEntry`/`restoreCashEntry` (khoản có `at <= lockAt`) đều bị chặn.
- Hủy chốt sổ (`cancelLastHandover`): chỉ hủy được lần chốt sổ chưa xóa mềm mới nhất; hủy xong thì `getLockAt` lùi về lần trước đó (hoặc `0`), mở khóa lại các đơn và khoản thu chi trong kỳ vừa hủy.
- Bắt buộc mở ca ở phòng gym (`src/domain/shiftGuard.ts`, `assertShiftOpenForGym`): khi `settings.businessType === 'gym'` và chưa có ca đang mở, mọi thao tác làm thay đổi tiền két đều bị chặn bên trong transaction (`payOrder` tiền mặt/chuyển khoản, `collectDebt`, `payTrainerFee` với `paidFrom === 'drawer'`, `addCashEntry` loại `in` hoặc `out` khác `'outside'`).
- Vẫn cho phép khi gym chưa mở ca: bán ghi nợ (`payOrder` với `method === 'debt'`), chi/trả công PT nguồn `'outside'`, lưu đơn chờ, hủy đơn (theo luật khóa sổ), điểm danh, ghi buổi PT, mở/chốt ca và chốt sổ; các loại hình khác (`cart`, `cafe`, `retail`) giữ nguyên.

## Còn để ngỏ

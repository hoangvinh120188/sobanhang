#!/usr/bin/env bash
# Dùng: scripts/agent/run-agy.sh <TASK-file.md> [model]
# Chạy agy ngầm ở gốc dự án, chỉ cho phép lệnh kiểm tra đúng nguyên văn (xem agy-settings.json).
# Mặc định Gemini 3.8 Flash. Log ghi vào .agent-runs/ (gitignore).
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TASK="$1"; MODEL="${2:-gemini-3.8-flash-medium}"
L="$ROOT/.agent-runs"; mkdir -p "$L"; J=$(cat "$ROOT/scripts/agent/agy-settings.json"); ID=${TASK%.md}
P="Đọc AGY.md rồi thực hiện docs/tasks/$TASK. QUAN TRỌNG về công cụ: KHÔNG gọi bất kỳ công cụ MCP nào (kể cả claude-mem: search, timeline, save_memory, work_state) — sẽ bị từ chối và làm bạn dừng. KHÔNG dùng lệnh shell để đọc, liệt kê hay tìm file (không Select-String, Get-ChildItem, Get-Content, ls, cat, grep, dir) — chúng sẽ bị từ chối và làm bạn dừng. Chỉ dùng công cụ đọc file/tìm kiếm/liệt kê thư mục/tạo ảnh có sẵn của bạn. Lệnh shell CHỈ được chạy ĐÚNG NGUYÊN VĂN (từng chữ, không thêm tham số) một trong các lệnh: npm run test | npm run build | node scripts/gen-icons.mjs. Mọi lệnh khác sẽ bị từ chối và làm bạn DỪNG NGAY, mất hết việc đang làm. Chạy lệnh thì CHỜ chạy xong hẳn rồi mới đọc kết quả. Không mở file nhị phân (.zip, .xlsx). Không đọc .dev.vars, .wrangler/. Chỉ sửa, tạo file trong mục Phạm vi file. Không cài package, không triển khai, không chạy wrangler. Báo cáo trung thực: việc nào không tự kiểm được (xem trên điện thoại, đo 360px) thì ghi \"chưa thử\". Điền mục Báo cáo trong file task với kết quả thật."
start=$(date +%s)
cd "$ROOT" && timeout 1800 agy -p "$P" --model "$MODEL" --mode accept-edits --settings "$J" \
  --print-timeout 28m > "$L/$ID-agy.md" 2>&1
echo "exit=$? t=$(( $(date +%s)-start ))s" >> "$L/$ID-agy.md"
echo "== $ID"; tail -8 "$L/$ID-agy.md"

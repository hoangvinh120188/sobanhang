-- Khóa tài khoản: 0 là bình thường, lớn hơn 0 là thời điểm bị khóa
ALTER TABLE users ADD COLUMN locked_at INTEGER NOT NULL DEFAULT 0;

-- Nhật ký thao tác của chủ dự án (khóa, mở khóa, chuyển gói, xóa)
CREATE TABLE admin_log (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT ''
);
CREATE INDEX admin_log_time ON admin_log (created_at);

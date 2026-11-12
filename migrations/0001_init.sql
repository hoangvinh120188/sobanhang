-- Tài khoản dùng sao lưu đám mây. id là mã người dùng của Google (sub).
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  -- Mã ghi trong nội dung chuyển khoản để chủ dự án biết ai trả tiền
  pay_code TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  trial_ends_at INTEGER NOT NULL,
  paid_until INTEGER NOT NULL DEFAULT 0,
  last_login_at INTEGER NOT NULL
);
CREATE INDEX users_email ON users (email);

CREATE TABLE backups (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  size INTEGER NOT NULL,
  chunks INTEGER NOT NULL,
  shop_name TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT '',
  order_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX backups_user ON backups (user_id, created_at);

-- File sao lưu (đã nén) cắt thành từng khúc vì D1 giới hạn 2MB mỗi dòng
CREATE TABLE backup_chunks (
  backup_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (backup_id, seq)
);

-- Nhật ký mỗi lần chủ dự án kích hoạt / gia hạn bằng tay
CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  plan TEXT NOT NULL,
  amount INTEGER NOT NULL,
  months INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  admin_email TEXT NOT NULL,
  paid_until_after INTEGER NOT NULL
);
CREATE INDEX payments_user ON payments (user_id, created_at);

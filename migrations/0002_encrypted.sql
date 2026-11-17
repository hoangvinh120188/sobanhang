-- Đánh dấu bản sao lưu đã mã hóa trên điện thoại (1) hay bản cũ chưa mã hóa (0)
ALTER TABLE backups ADD COLUMN encrypted INTEGER NOT NULL DEFAULT 0;

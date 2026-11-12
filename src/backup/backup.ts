import { db, SCHEMA_VERSION, TABLE_NAMES } from '../db/schema';

export interface BackupFile {
  app: 'quanly-shop';
  schemaVersion: number;
  exportedAt: number;
  data: Record<string, unknown[]>;
}

export async function exportBackup(): Promise<BackupFile> {
  const data: Record<string, unknown[]> = {};
  for (const name of TABLE_NAMES) data[name] = await db.table(name).toArray();
  return { app: 'quanly-shop', schemaVersion: SCHEMA_VERSION, exportedAt: Date.now(), data };
}

/** Kiểm tra file sao lưu, ném lỗi tiếng Việt nếu không hợp lệ. */
export function parseBackup(text: string): BackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('File không đúng định dạng sao lưu');
  }
  const f = parsed as Partial<BackupFile>;
  if (!f || f.app !== 'quanly-shop' || typeof f.data !== 'object' || f.data === null) {
    throw new Error('Đây không phải file sao lưu của Sổ Bán Hàng');
  }
  if (typeof f.schemaVersion !== 'number' || f.schemaVersion > SCHEMA_VERSION) {
    throw new Error('File sao lưu thuộc phiên bản mới hơn. Hãy cập nhật ứng dụng rồi thử lại');
  }
  for (const name of TABLE_NAMES) {
    const rows = f.data[name];
    if (rows !== undefined && !Array.isArray(rows)) throw new Error('File sao lưu bị hỏng');
  }
  return f as BackupFile;
}

/** Ghi đè toàn bộ dữ liệu hiện tại bằng nội dung file sao lưu. */
export async function restoreBackup(file: BackupFile): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const name of TABLE_NAMES) {
      const table = db.table(name);
      await table.clear();
      const rows = file.data[name];
      if (rows?.length) await table.bulkAdd(rows);
    }
  });
}

export function backupFileName(at = Date.now()): string {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, '0');
  return `so-ban-hang-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

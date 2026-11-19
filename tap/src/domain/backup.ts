import { db, SCHEMA_VERSION, seedTapDatabase, TABLE_NAMES, type TapDB } from '../db';

export interface TapBackupFile {
  app: 'so-tap';
  schemaVersion: number;
  exportedAt: number;
  data: Record<string, unknown[]>;
}

export async function exportTapBackup(database: TapDB = db): Promise<TapBackupFile> {
  const data: Record<string, unknown[]> = {};
  for (const name of TABLE_NAMES) {
    data[name] = await database.table(name).toArray();
  }
  return {
    app: 'so-tap',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: Date.now(),
    data,
  };
}

/** Kiểm tra file sao lưu của Sổ Tập, ném lỗi tiếng Việt nếu không hợp lệ. */
export function parseTapBackup(text: string): TapBackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('File không đúng định dạng sao lưu');
  }
  const f = parsed as Partial<TapBackupFile>;
  if (!f || f.app !== 'so-tap' || typeof f.data !== 'object' || f.data === null || Array.isArray(f.data)) {
    throw new Error('Đây không phải file sao lưu của Sổ Tập');
  }
  if (typeof f.schemaVersion !== 'number' || f.schemaVersion < 1 || f.schemaVersion > SCHEMA_VERSION) {
    throw new Error('File sao lưu thuộc phiên bản mới hơn. Hãy cập nhật ứng dụng rồi thử lại');
  }
  for (const name of TABLE_NAMES) {
    const rows = f.data[name];
    if (rows !== undefined && !Array.isArray(rows)) {
      throw new Error('File sao lưu bị hỏng');
    }
  }
  return f as TapBackupFile;
}

/** Ghi đè toàn bộ dữ liệu Sổ Tập bằng nội dung file sao lưu. */
export async function restoreTapBackup(file: TapBackupFile, database: TapDB = db): Promise<void> {
  await database.transaction('rw', database.tables, async () => {
    for (const name of TABLE_NAMES) {
      const table = database.table(name);
      await table.clear();
      const rows = file.data[name];
      if (rows?.length) await table.bulkAdd(rows);
    }
  });
  await seedTapDatabase(database);
}

export function tapBackupFileName(at = Date.now()): string {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, '0');
  return `so-tap-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

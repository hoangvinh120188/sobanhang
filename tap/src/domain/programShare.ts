import { uid } from '../../../src/domain/util';
import type { Program, ProgramDay, ProgramExercise } from '../db';

export const MAX_SHARE_TOKEN_LENGTH = 8192;
export const MAX_SHARE_DECOMPRESSED_BYTES = 32_768;
const MAX_DAYS = 14;
const MAX_EXERCISES_PER_DAY = 40;

const FLAG_RAW = 0x00;
const FLAG_DEFLATE = 0x01;

type CompactExerciseTuple = [
  exerciseId: string,
  targetSets: number,
  targetReps: number,
  targetSeconds: number,
  restSeconds: number,
];

type CompactDayTuple = [name: string, exercises: CompactExerciseTuple[]];

interface CompactProgramPayload {
  v: 1;
  n: string;
  desc?: string;
  d: CompactDayTuple[];
}

export interface SharedProgramDraft {
  name: string;
  description?: string;
  days: ProgramDay[];
}

export type DecodeProgramResult =
  | {
      ok: true;
      program: SharedProgramDraft;
      droppedExerciseCount: number;
    }
  | {
      ok: false;
      error: string;
    };

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(token: string): Uint8Array | null {
  if (!token || !/^[A-Za-z0-9_-]+={0,2}$/.test(token)) return null;
  const base64 = token.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function compressDeflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream !== 'function') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    const reader = cs.readable.getReader();

    const writePromise = writer
      .write(bytes as unknown as BufferSource)
      .then(() => writer.close())
      .catch(() => undefined);

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        chunks.push(value);
      }
    }
    await writePromise;

    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out;
  } catch {
    return null;
  }
}

async function decompressDeflateRaw(bytes: Uint8Array, maxBytes: number): Promise<Uint8Array | null> {
  if (typeof DecompressionStream !== 'function') return null;
  try {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const reader = ds.readable.getReader();

    const writePromise = writer
      .write(bytes as unknown as BufferSource)
      .then(() => writer.close())
      .catch(() => undefined);

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => undefined);
          return null;
        }
        chunks.push(value);
      }
    }
    await writePromise;

    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out;
  } catch {
    return null;
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLen);
}

/**
 * Mã hóa giáo trình (chỉ khung giáo trình, không có dữ liệu cá nhân) thành chuỗi nén base64url.
 */
export async function encodeSharedProgram(
  program: Pick<Program, 'name' | 'description' | 'days'>,
): Promise<string> {
  const name = cleanText(program.name, 100) || 'Giáo trình tập';
  const desc = cleanText(program.description, 300);

  const days: CompactDayTuple[] = program.days.slice(0, MAX_DAYS).map((day) => [
    cleanText(day.name, 60) || 'Ngày tập',
    day.exercises.slice(0, MAX_EXERCISES_PER_DAY).map((ex) => [
      cleanText(ex.exerciseId, 120),
      clampInt(ex.targetSets, 1, 20, 3),
      ex.targetReps ? clampInt(ex.targetReps, 1, 200, 0) : 0,
      ex.targetSeconds ? clampInt(ex.targetSeconds, 1, 3600, 0) : 0,
      ex.restSeconds ? clampInt(ex.restSeconds, 10, 600, 0) : 0,
    ]),
  ]);

  const payload: CompactProgramPayload = {
    v: 1,
    n: name,
    ...(desc ? { desc } : {}),
    d: days,
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const compressed = await compressDeflateRaw(jsonBytes);
  const useCompressed = compressed !== null && compressed.length < jsonBytes.length;
  const body = useCompressed ? compressed : jsonBytes;
  const framed = new Uint8Array(1 + body.length);
  framed[0] = useCompressed ? FLAG_DEFLATE : FLAG_RAW;
  framed.set(body, 1);

  const token = toBase64Url(framed);
  if (token.length > MAX_SHARE_TOKEN_LENGTH) {
    throw new Error('Giáo trình quá dài để tạo mã QR hoặc đường link');
  }
  return token;
}

/**
 * Giải mã và kiểm tra dữ liệu giáo trình nhận từ QR/link.
 * Không bao giờ ném lỗi lạ; dữ liệu hỏng trả về { ok: false, error }.
 */
export async function decodeSharedProgram(
  rawToken: string,
  knownExerciseIds: ReadonlySet<string>,
): Promise<DecodeProgramResult> {
  try {
    if (typeof rawToken !== 'string') {
      return { ok: false, error: 'Dữ liệu giáo trình không hợp lệ' };
    }
    const token = rawToken.trim();
    if (!token) {
      return { ok: false, error: 'Thiếu dữ liệu giáo trình trong đường link' };
    }
    if (token.length > MAX_SHARE_TOKEN_LENGTH) {
      return { ok: false, error: 'Dữ liệu giáo trình vượt quá kích thước cho phép' };
    }

    const framed = fromBase64Url(token);
    if (!framed || framed.length < 2) {
      return { ok: false, error: 'Mã giáo trình bị hỏng hoặc không đúng định dạng' };
    }

    const flag = framed[0];
    const body = framed.subarray(1);
    let plainBytes: Uint8Array | null = null;

    if (flag === FLAG_RAW) {
      if (body.byteLength > MAX_SHARE_DECOMPRESSED_BYTES) {
        return { ok: false, error: 'Dữ liệu giáo trình vượt quá kích thước cho phép' };
      }
      plainBytes = body;
    } else if (flag === FLAG_DEFLATE) {
      if (typeof DecompressionStream !== 'function') {
        return { ok: false, error: 'Trình duyệt không hỗ trợ giải nén giáo trình này' };
      }
      plainBytes = await decompressDeflateRaw(body, MAX_SHARE_DECOMPRESSED_BYTES);
      if (!plainBytes) {
        return { ok: false, error: 'Mã giáo trình bị hỏng hoặc không giải nén được' };
      }
    } else {
      return { ok: false, error: 'Phiên bản giáo trình không được hỗ trợ' };
    }

    let parsed: unknown;
    try {
      const jsonText = new TextDecoder('utf-8', { fatal: true }).decode(plainBytes);
      parsed = JSON.parse(jsonText);
    } catch {
      return { ok: false, error: 'Dữ liệu giáo trình bị hỏng, không đọc được' };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Cấu trúc giáo trình không hợp lệ' };
    }

    const obj = parsed as Record<string, unknown>;
    if (obj.v !== 1 || !Array.isArray(obj.d)) {
      return { ok: false, error: 'Cấu trúc giáo trình không đúng phiên bản' };
    }

    const name = cleanText(obj.n, 100);
    if (!name) {
      return { ok: false, error: 'Giáo trình thiếu tên' };
    }
    const description = cleanText(obj.desc, 300) || undefined;

    if (obj.d.length === 0 || obj.d.length > MAX_DAYS) {
      return { ok: false, error: 'Số ngày tập trong giáo trình không hợp lệ' };
    }

    let droppedExerciseCount = 0;
    let totalValidExercises = 0;
    const days: ProgramDay[] = [];

    for (const rawDay of obj.d) {
      if (!Array.isArray(rawDay) || rawDay.length < 2) {
        return { ok: false, error: 'Dữ liệu ngày tập bị hỏng' };
      }
      const dayName = cleanText(rawDay[0], 60) || `Ngày ${days.length + 1}`;
      const rawExercises = rawDay[1];
      if (!Array.isArray(rawExercises) || rawExercises.length > MAX_EXERCISES_PER_DAY) {
        return { ok: false, error: 'Danh sách bài tập trong ngày không hợp lệ' };
      }

      const validExercises: ProgramExercise[] = [];
      for (const rawEx of rawExercises) {
        if (!Array.isArray(rawEx) || rawEx.length < 2) continue;
        const exId = cleanText(rawEx[0], 120);
        if (!exId || !knownExerciseIds.has(exId)) {
          droppedExerciseCount++;
          continue;
        }
        const targetSets = clampInt(rawEx[1], 1, 20, 3);
        const targetReps = clampInt(rawEx[2], 0, 200, 0);
        const targetSeconds = clampInt(rawEx[3], 0, 3600, 0);
        const restSeconds = clampInt(rawEx[4], 0, 600, 0);

        validExercises.push({
          exerciseId: exId,
          targetSets,
          ...(targetReps > 0 ? { targetReps } : {}),
          ...(targetSeconds > 0 ? { targetSeconds } : {}),
          ...(restSeconds >= 10 ? { restSeconds } : {}),
        });
        totalValidExercises++;
      }

      days.push({
        id: uid(),
        name: dayName,
        exercises: validExercises,
      });
    }

    if (totalValidExercises === 0) {
      return {
        ok: false,
        error: 'Không có bài tập nào trong giáo trình khớp với thư viện hiện tại',
      };
    }

    return {
      ok: true,
      program: {
        name,
        ...(description ? { description } : {}),
        days,
      },
      droppedExerciseCount,
    };
  } catch {
    return { ok: false, error: 'Không đọc được dữ liệu giáo trình' };
  }
}

export function buildProgramShareUrl(token: string, origin: string, pathname: string): string {
  const cleanPath = pathname.replace(/index\.html$/, '');
  const base = cleanPath.endsWith('/') ? cleanPath : `${cleanPath}/`;
  return `${origin}${base}#/nhan?d=${encodeURIComponent(token)}`;
}

/** Rút trích tham số `d` từ link chia sẻ hoặc mã QR. */
export function extractShareTokenFromQr(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const hashIdx = trimmed.indexOf('#');
  if (hashIdx >= 0) {
    const hashPart = trimmed.slice(hashIdx + 1);
    const qIdx = hashPart.indexOf('?');
    if (qIdx >= 0 && hashPart.slice(0, qIdx).includes('nhan')) {
      const params = new URLSearchParams(hashPart.slice(qIdx + 1));
      const d = params.get('d');
      return d && d.trim() ? d.trim() : null;
    }
  }

  try {
    const u = new URL(trimmed);
    const d = u.searchParams.get('d');
    if (d && d.trim()) return d.trim();
  } catch {
    // Không phải URL đầy đủ
  }

  if (/^[A-Za-z0-9_-]{8,}={0,2}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

import { useState } from 'react';
import { Modal } from '../../ui/Modal';

function splitNote(note: string): string[] {
  return note
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Kiểm tra một ghi chú nhanh đã có trong chuỗi ghi chú chưa (so khớp từng đoạn phân cách bằng dấu phẩy). */
export function hasQuickNote(note: string, chip: string): boolean {
  const target = chip.trim().toLowerCase();
  return target.length > 0 && splitNote(note).some((p) => p.toLowerCase() === target);
}

/** Bật/tắt một ghi chú nhanh trong chuỗi ghi chú, nối các phần bằng `, `. */
export function toggleQuickNote(note: string, chip: string): string {
  const clean = chip.trim();
  if (!clean) return note;
  const target = clean.toLowerCase();
  const parts = splitNote(note);
  const exists = parts.some((p) => p.toLowerCase() === target);
  const next = exists ? parts.filter((p) => p.toLowerCase() !== target) : [...parts, clean];
  return next.join(', ');
}

/** Hộp thoại chọn ghi chú nhanh và nhập ghi chú tự do cho một món trong giỏ. */
export function NoteModal({
  itemName,
  qty = 1,
  initialNote,
  quickNotes,
  onSave,
  onSplit,
  onClose,
}: {
  itemName: string;
  qty?: number;
  initialNote: string;
  quickNotes: string[];
  onSave: (note: string) => void;
  onSplit?: (note: string) => void;
  onClose: () => void;
}) {
  const [note, setNote] = useState(initialNote);
  const [askingScope, setAskingScope] = useState(false);

  const noteChanged = (next: string) => next.trim().toLowerCase() !== initialNote.trim().toLowerCase();

  const submitNote = (next: string) => {
    const clean = next.trim();
    if (qty >= 2 && onSplit && noteChanged(clean)) {
      setNote(clean);
      setAskingScope(true);
      return;
    }
    onSave(clean);
    onClose();
  };

  const handleModalClose = () => {
    if (askingScope || (qty >= 2 && onSplit && noteChanged(note))) {
      onClose();
      return;
    }
    onSave(note.trim());
    onClose();
  };

  return (
    <Modal
      title={`Ghi chú · ${itemName}`}
      onClose={handleModalClose}
      footer={
        askingScope ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-secondary min-w-0 flex-1"
                onClick={() => {
                  onSave(note.trim());
                  onClose();
                }}
              >
                Cả {qty} ly
              </button>
              <button
                type="button"
                className="btn-primary min-w-0 flex-1"
                onClick={() => {
                  onSplit?.(note.trim());
                  onClose();
                }}
              >
                Chỉ 1 ly
              </button>
            </div>
            <button type="button" className="btn-ghost w-full" onClick={() => setAskingScope(false)}>
              Quay lại
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {note.trim() && (
              <button type="button" className="btn-ghost shrink-0" onClick={() => submitNote('')}>
                Xóa ghi chú
              </button>
            )}
            <button type="button" className="btn-primary min-w-0 flex-1" onClick={() => submitNote(note)}>
              Xong
            </button>
          </div>
        )
      }
    >
      {askingScope ? (
        <p className="text-base text-stone-600">
          Dòng này có <span className="font-medium text-stone-900 tabular-nums">{qty}</span> ly.{' '}
          {note.trim() ? (
            <>
              Đổi ghi chú <span className="font-medium text-stone-900">“{note.trim()}”</span>
            </>
          ) : (
            'Xóa ghi chú'
          )}{' '}
          cho mấy ly?
        </p>
      ) : (
        <>
          {quickNotes.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {quickNotes.map((q) => {
                const on = hasQuickNote(note, q);
                return (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={on}
                    className={`chip min-h-11 ${on ? 'chip-on' : ''}`}
                    onClick={() => setNote((cur) => toggleQuickNote(cur, q))}
                  >
                    {q}
                  </button>
                );
              })}
            </div>
          )}
          <input
            className="input"
            autoFocus={quickNotes.length === 0}
            placeholder="Ghi chú khác"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitNote(note)}
          />
        </>
      )}
    </Modal>
  );
}

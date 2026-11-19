import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { confirmDialog, toast } from '../../../src/ui/dialogs';
import { ProgramEditorSheet } from '../components/ProgramEditorSheet';
import { ProgramShareSheet } from '../components/ProgramShareSheet';
import { QrScannerSheet } from '../components/QrScannerSheet';
import { TapPage } from '../components/Shell';
import { TapIcon } from '../components/TapIcon';
import { PROGRAM_TEMPLATES } from '../data/programTemplates';
import type { Exercise, Program } from '../db';
import {
  restoreTemplatePrograms,
  setActiveProgram,
  softDeleteProgram,
  useExercises,
  usePrograms,
  useTapSettings,
} from '../hooks/useTapData';

export function ProgramsPage() {
  const navigate = useNavigate();
  const settings = useTapSettings();
  const programs = usePrograms();
  const exercises = useExercises();

  const [editing, setEditing] = useState<Program | 'new' | null>(null);
  const [sharing, setSharing] = useState<Program | null>(null);
  const [scanning, setScanning] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of exercises ?? []) map.set(ex.id, ex);
    return map;
  }, [exercises]);

  if (!settings || !programs || !exercises) return null;

  const hasMissingTemplates = PROGRAM_TEMPLATES.some(
    (tpl) => !programs.some((p) => p.id === tpl.id),
  );

  const handleSelectActive = async (p: Program) => {
    if (settings.activeProgramId === p.id) {
      await setActiveProgram(undefined);
      toast('Đã bỏ chọn giáo trình đang theo');
    } else {
      await setActiveProgram(p.id);
      toast(`Đang theo: ${p.name}`);
    }
  };

  const handleDelete = async (p: Program) => {
    const ok = await confirmDialog({
      title: `Xóa giáo trình "${p.name}"?`,
      message: 'Các buổi tập đã ghi trước đây vẫn được giữ nguyên.',
      okText: 'Xóa',
      danger: true,
    });
    if (!ok) return;
    await softDeleteProgram(p.id);
    toast('Đã xóa giáo trình');
  };

  const handleRestoreTemplates = async () => {
    const count = await restoreTemplatePrograms();
    if (count > 0) toast(`Đã khôi phục ${count} giáo trình mẫu`);
    else toast('Các giáo trình mẫu đã có đủ');
  };

  return (
    <>
      <TapPage
        title="Giáo trình"
        back="/them"
        actions={
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScanning(true)}
              className="btn-secondary min-h-11 px-2.5 text-sm"
              aria-label="Nhận giáo trình qua QR"
            >
              <TapIcon name="qr" size={18} />
              Nhận
            </button>
            <button
              type="button"
              onClick={() => setEditing('new')}
              className="btn-primary min-h-11 px-3 text-sm"
            >
              <TapIcon name="plus" size={18} />
              Tạo
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {programs.length === 0 ? (
            <div className="card p-6 text-center space-y-3">
              <p className="text-sm text-stone-600">Chưa có giáo trình nào.</p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setEditing('new')}
                  className="btn-primary w-full"
                >
                  Tạo giáo trình mới
                </button>
                <button
                  type="button"
                  onClick={handleRestoreTemplates}
                  className="btn-secondary w-full"
                >
                  Nạp 3 giáo trình mẫu
                </button>
              </div>
            </div>
          ) : (
            programs.map((p) => {
              const isActive = settings.activeProgramId === p.id;
              const isExpanded = expandedId === p.id;
              return (
                <section
                  key={p.id}
                  className={`card p-3.5 space-y-2.5 ${
                    isActive ? 'border-brand-600 bg-brand-50/30' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : p.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="text-base font-semibold text-stone-900">{p.name}</h2>
                        {isActive && (
                          <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                            Đang theo
                          </span>
                        )}
                        {p.template && (
                          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
                            Mẫu
                          </span>
                        )}
                      </div>
                      {p.description && (
                        <p className="mt-1 text-xs leading-relaxed text-stone-600">
                          {p.description}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-stone-500">
                        {p.days.length} buổi:{' '}
                        {p.days.map((d) => `${d.name} (${d.exercises.length} bài)`).join(' · ')}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      aria-label={`Xóa ${p.name}`}
                      className="btn-icon text-stone-400 hover:text-red-600"
                    >
                      <TapIcon name="trash" size={18} />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-2.5">
                      {p.days.map((d) => (
                        <div key={d.id}>
                          <div className="text-xs font-semibold text-stone-800">{d.name}</div>
                          <ul className="mt-1 space-y-1 text-xs text-stone-600">
                            {d.exercises.map((ex, idx) => {
                              const name = exerciseMap.get(ex.exerciseId)?.name ?? ex.exerciseId;
                              const target = ex.targetReps
                                ? `${ex.targetSets} × ${ex.targetReps} lần`
                                : ex.targetSeconds
                                  ? `${ex.targetSets} × ${ex.targetSeconds}s`
                                  : `${ex.targetSets} hiệp`;
                              return (
                                <li key={`${ex.exerciseId}-${idx}`} className="flex justify-between gap-2">
                                  <span className="min-w-0 truncate">{name}</span>
                                  <span className="shrink-0 tabular-nums text-stone-500">{target}</span>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectActive(p)}
                      className={`min-h-11 flex-1 px-3 text-sm ${
                        isActive ? 'btn-secondary' : 'btn-primary'
                      }`}
                    >
                      {isActive ? 'Bỏ theo' : 'Chọn theo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      className="btn-secondary min-h-11 px-3 text-sm"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => setSharing(p)}
                      className="btn-secondary min-h-11 px-3 text-sm"
                    >
                      <TapIcon name="share" size={16} />
                      Gửi
                    </button>
                  </div>
                </section>
              );
            })
          )}

          {hasMissingTemplates && programs.length > 0 && (
            <button
              type="button"
              onClick={handleRestoreTemplates}
              className="btn-secondary w-full text-sm"
            >
              Khôi phục giáo trình mẫu
            </button>
          )}
        </div>
      </TapPage>

      {editing && (
        <ProgramEditorSheet
          program={editing === 'new' ? undefined : editing}
          exercises={exercises}
          onClose={() => setEditing(null)}
        />
      )}

      {sharing && <ProgramShareSheet program={sharing} onClose={() => setSharing(null)} />}

      {scanning && (
        <QrScannerSheet
          onClose={() => setScanning(false)}
          onReceiveToken={(token) => {
            setScanning(false);
            navigate(`/nhan?d=${encodeURIComponent(token)}`);
          }}
        />
      )}
    </>
  );
}

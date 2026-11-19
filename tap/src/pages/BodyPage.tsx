import { TapPage } from '../components/Shell';
import { TapIcon } from '../components/TapIcon';

export function BodyPage() {
  return (
    <TapPage title="Cơ thể">
      <div className="card p-6 text-center">
        <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <TapIcon name="body" size={24} />
        </div>
        <h2 className="text-lg font-semibold text-stone-900">Sắp có</h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Theo dõi cân nặng, tỷ lệ mỡ, số đo các vòng, chỉ số BMI và so sánh ảnh trước / sau sẽ có ở bản cập nhật tiếp theo.
        </p>
      </div>
    </TapPage>
  );
}

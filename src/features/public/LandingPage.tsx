import { useCloud } from '../../cloud/api';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../../ui/Icon';
import { INTRO } from './content';
import { DebtMockup, HeroMockup, ReportMockup } from './mockups';
import { PublicLayout } from './PublicLayout';
import { BTN_PRIMARY, BTN_TEXT } from './styles';

const FEATURE_ICONS: IconName[] = ['cart', 'receipt', 'box', 'users', 'chart', 'cash', 'phone', 'download'];

const H2 = 'text-2xl font-semibold sm:text-[32px] sm:leading-tight';
const SECTION = 'mt-14 sm:mt-24';

function FeatureList({ from, to }: { from: number; to: number }) {
  return (
    <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
      {INTRO.features.slice(from, to).map((f, i) => (
        <li key={f.title}>
          <div className="text-stone-500">
            <Icon name={FEATURE_ICONS[from + i]} size={20} />
          </div>
          <h3 className="mt-2 text-base font-semibold text-stone-900">{f.title}</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-stone-600">{f.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function LandingPage({ onboarded }: { onboarded: boolean }) {
  const signedIn = useCloud((s) => s.signedIn);
  const startTo = !signedIn ? '/dang-nhap' : onboarded ? '/' : '/bat-dau';
  const [imgOk, setImgOk] = useState(true);
  const [free, cloud] = INTRO.pricing;

  return (
    <PublicLayout onboarded={onboarded}>
      {/* Hero */}
      <section className="grid items-center gap-10 overflow-hidden pt-6 pb-2 sm:pt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-8">
        <div>
          <h1 className="text-[32px] leading-[1.15] font-semibold tracking-tight sm:text-5xl lg:text-[56px]">
            {INTRO.headline}
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-stone-600">{INTRO.subline}</p>
          <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <Link to={startTo} className={`${BTN_PRIMARY} sm:min-w-48`}>
              {INTRO.cta}
            </Link>
            <Link to="/huong-dan-cai" className={BTN_TEXT}>
              Xem hướng dẫn cài
            </Link>
          </div>
          <p className="mt-4 text-sm text-stone-500">Miễn phí bán hàng · Không cần mạng · Không cần tải app</p>
        </div>
        <HeroMockup />
      </section>

      {/* Tính năng */}
      <section className={SECTION}>
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_260px] lg:gap-16">
          <FeatureList from={0} to={4} />
          <DebtMockup />
        </div>
        <div className="mt-14 grid items-center gap-10 sm:mt-20 lg:grid-cols-[260px_1fr] lg:gap-16">
          <div className="order-2 lg:order-1">
            <ReportMockup />
          </div>
          <div className="order-1 lg:order-2">
            <FeatureList from={4} to={8} />
          </div>
        </div>
      </section>

      {/* 3 bước */}
      <section className={SECTION}>
        <h2 className={H2}>Bắt đầu trong 3 bước</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {INTRO.steps.map((s, i) => (
            <li key={s.title} className="border-t border-stone-900/10 pt-4">
              <span className="text-5xl font-semibold text-brand-700 tabular-nums">{i + 1}</span>
              <h3 className="mt-3 text-base font-semibold">{s.title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-stone-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Quầy tiệm + loại hình */}
      <section className={SECTION}>
        <div className="relative mx-auto max-w-4xl overflow-hidden rounded-[20px] bg-white ring-1 ring-stone-900/8">
          {imgOk && (
            <img
              src="img/quay-tiem.jpg"
              alt="Quầy bánh mì buổi sáng với ly cà phê sữa đá"
              loading="lazy"
              onError={() => setImgOk(false)}
              className="aspect-[16/9] w-full object-cover"
              style={{
                maskImage: 'linear-gradient(to right, transparent, #000 12%, #000 88%, transparent)',
                WebkitMaskImage: 'linear-gradient(to right, transparent, #000 12%, #000 88%, transparent)',
              }}
            />
          )}
          <p
            className={`text-lg leading-relaxed font-medium text-stone-900 ${
              imgOk ? 'p-5 md:absolute md:inset-y-0 md:left-0 md:flex md:w-[44%] md:items-center md:p-10 md:text-xl' : 'p-6'
            }`}
          >
            {INTRO.shopTypes}
          </p>
        </div>
      </section>

      {/* Bảng giá */}
      <section className={SECTION}>
        <h2 className={H2}>Bảng giá</h2>
        <div className="mt-8 grid grid-cols-1 items-start gap-4 md:grid-cols-2 md:gap-6 [&>*]:min-w-0">
          <div className="rounded-[20px] bg-white p-6 ring-1 ring-stone-900/8 sm:p-8">
            <h3 className="text-lg font-semibold">{free.name}</h3>
            <div className="mt-3 text-3xl font-semibold tabular-nums sm:text-4xl">{free.price}</div>
            <p className="mt-1 text-sm text-stone-500">{free.note}</p>
            <ul className="mt-6 flex flex-col gap-3 text-[15px] leading-relaxed text-stone-700">
              {free.items.map((it) => (
                <li key={it} className="flex gap-2.5">
                  <Icon name="check" size={20} className="mt-0.5 shrink-0 text-brand-700" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="drop-shadow-[0_8px_20px_rgba(28,25,23,0.12)]">
            <div className="bill-edge bg-stone-900 p-6 pb-10 text-white sm:p-8 sm:pb-12">
              <h3 className="text-lg font-semibold">{cloud.name}</h3>
              <div className="mt-3 text-3xl font-semibold tabular-nums sm:text-4xl">{cloud.price}</div>
              <p className="mt-1 text-sm text-stone-300">{cloud.note}</p>
              <ul className="mt-6 flex flex-col gap-3 text-[15px] leading-relaxed text-stone-100">
                {cloud.items.map((it) => (
                  <li key={it} className="flex gap-2.5">
                    <Icon name="check" size={20} className="mt-0.5 shrink-0 text-brand-500" />
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className={`${SECTION} grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-16`}>
        <div>
          <h2 className={H2}>Câu hỏi thường gặp</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-stone-600">
            Chưa thấy câu trả lời?{' '}
            <Link to="/chinh-sach" className="font-medium text-brand-700 underline underline-offset-4">
              Xem chính sách hoặc liên hệ
            </Link>
          </p>
        </div>
        <div className="border-t border-stone-900/10">
          {INTRO.faqs.map((f) => (
            <details key={f.q} className="group border-b border-stone-900/10">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-medium [&::-webkit-details-marker]:hidden">
                <span>{f.q}</span>
                <Icon
                  name="plus"
                  size={20}
                  className="shrink-0 text-stone-500 transition-transform group-open:rotate-45"
                />
              </summary>
              <p className="pb-5 text-[15px] leading-relaxed text-stone-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Kêu gọi cuối */}
      <section className={`${SECTION} rounded-[20px] bg-white px-6 py-12 text-center ring-1 ring-stone-900/8 sm:py-16`}>
        <h2 className="text-[28px] leading-tight font-semibold sm:text-4xl">Mở sổ, bán ngay hôm nay</h2>
        <Link to={startTo} className={`${BTN_PRIMARY} mt-8 w-full sm:w-auto sm:min-w-56`}>
          {INTRO.cta}
        </Link>
      </section>
    </PublicLayout>
  );
}

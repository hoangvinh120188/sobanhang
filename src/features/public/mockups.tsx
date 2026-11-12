import type { ReactNode } from 'react';
import { Icon } from '../../ui/Icon';

/** Khung điện thoại vẽ bằng CSS. Chữ bên trong luôn >= 11px. */
export function PhoneFrame({ children, small = false, className = '' }: { children: ReactNode; small?: boolean; className?: string }) {
  return (
    <div
      className={`relative overflow-hidden border-stone-900 bg-stone-100 ${
        small ? 'rounded-[32px] border-4' : 'rounded-[40px] border-[5px]'
      } ${className}`}
    >
      <div
        className={`absolute left-1/2 z-10 -translate-x-1/2 rounded-full bg-stone-900 ${
          small ? 'top-1.5 h-3.5 w-14' : 'top-2 h-4 w-16'
        }`}
      />
      <div className={small ? 'pt-6' : 'pt-7'}>{children}</div>
    </div>
  );
}

const POS_ITEMS: { name: string; price: string; qty?: number }[] = [
  { name: 'Bánh mì thịt', price: '20.000đ', qty: 2 },
  { name: 'Bánh mì trứng', price: '15.000đ' },
  { name: 'Bánh mì chả', price: '18.000đ' },
  { name: 'Cà phê sữa đá', price: '18.000đ', qty: 1 },
  { name: 'Bạc xỉu', price: '22.000đ' },
  { name: 'Trà đá', price: '5.000đ' },
];

/** Màn hình bán hàng giống app thật. */
export function PosScreen() {
  return (
    <div className="flex h-[404px] flex-col text-[11px] text-stone-900 sm:h-[444px]">
      <div className="flex items-center justify-between border-b border-stone-200 bg-white px-3 pb-2">
        <span className="text-sm font-semibold">Bánh mì Cô Ba</span>
        <span className="rounded-lg border border-stone-300 px-2 py-1 font-medium text-stone-700">Đơn chờ</span>
      </div>
      <div className="flex gap-1.5 overflow-hidden bg-white px-3 py-2">
        <span className="shrink-0 whitespace-nowrap rounded-full bg-brand-600 px-2.5 py-1 font-medium text-white">Tất cả</span>
        <span className="shrink-0 whitespace-nowrap rounded-full border border-stone-300 px-2.5 py-1 font-medium text-stone-700">Bánh mì</span>
        <span className="shrink-0 whitespace-nowrap rounded-full border border-stone-300 px-2.5 py-1 font-medium text-stone-700">Đồ uống</span>
      </div>
      <div className="grid flex-1 grid-cols-2 content-start gap-1.5 p-2">
        {POS_ITEMS.map((p) => (
          <div
            key={p.name}
            className={`relative flex min-h-[52px] flex-col justify-between rounded-xl bg-white p-2 ring-1 ${
              p.qty ? 'ring-2 ring-brand-600' : 'ring-stone-200'
            }`}
          >
            <span className="pr-4 leading-tight font-semibold">{p.name}</span>
            <span className="mt-1 font-semibold tabular-nums">{p.price}</span>
            {p.qty && (
              <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] leading-none font-semibold text-white">
                {p.qty}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-stone-200 bg-white p-2">
        <span className="pl-1 text-xs font-semibold tabular-nums">3 món · 58.000đ</span>
        <span className="rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white">Thu tiền</span>
      </div>
    </div>
  );
}

/** Tờ bill giấy in nhiệt, mép dưới răng cưa. */
export function BillPaper({ className = '' }: { className?: string }) {
  return (
    <div className={`drop-shadow-[0_8px_16px_rgba(28,25,23,0.14)] ${className}`}>
      <div className="bill-edge bg-[#fdfbf4] px-3 pt-4 pb-6 font-mono text-[11px] leading-snug text-stone-900">
        <div className="text-center font-semibold">BÁNH MÌ CÔ BA</div>
        <div className="my-2 border-t border-dashed border-stone-400" />
        <div>2 x Bánh mì thịt</div>
        <div className="text-right tabular-nums">40.000</div>
        <div className="mt-1">1 x Cà phê sữa đá</div>
        <div className="text-right tabular-nums">18.000</div>
        <div className="my-2 border-t border-dashed border-stone-400" />
        <div className="flex justify-between font-semibold">
          <span>Tổng</span>
          <span className="tabular-nums">58.000đ</span>
        </div>
        <div className="mt-3 text-center">Cảm ơn quý khách</div>
      </div>
    </div>
  );
}

export function HeroMockup() {
  return (
    <div className="relative mx-auto h-[470px] w-full max-w-[340px] sm:h-[510px] sm:max-w-[430px]">
      <PhoneFrame className="absolute top-0 left-0 w-[232px] shadow-[0_16px_40px_rgba(28,25,23,0.12)] sm:left-2 sm:w-[270px]">
        <PosScreen />
      </PhoneFrame>
      <BillPaper className="absolute top-24 right-0 w-[164px] -rotate-[4deg] sm:top-28 sm:w-[184px]" />
    </div>
  );
}

function ScreenHead({ title }: { title: string }) {
  return (
    <div className="border-b border-stone-200 bg-white px-3 pb-2 text-sm font-semibold text-stone-900">{title}</div>
  );
}

export function ReportMockup() {
  const top = [
    { name: 'Bánh mì thịt', n: 48, w: '100%' },
    { name: 'Cà phê sữa đá', n: 36, w: '75%' },
    { name: 'Bạc xỉu', n: 21, w: '44%' },
  ];
  return (
    <PhoneFrame small className="mx-auto w-[240px] shadow-[0_12px_32px_rgba(28,25,23,0.1)]">
      <div className="h-[330px] text-[11px] text-stone-900">
        <ScreenHead title="Báo cáo" />
        <div className="flex flex-col gap-2 p-2">
          <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200">
            <div className="text-stone-600">Doanh thu hôm nay</div>
            <div className="mt-0.5 text-xl font-semibold tabular-nums">1.245.000đ</div>
          </div>
          <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200">
            <div className="text-stone-600">Lãi</div>
            <div className="mt-0.5 text-lg font-semibold text-brand-700 tabular-nums">412.000đ</div>
          </div>
          <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200">
            <div className="font-semibold">Bán chạy</div>
            <div className="mt-2 flex flex-col gap-2">
              {top.map((t) => (
                <div key={t.name}>
                  <div className="flex justify-between">
                    <span>{t.name}</span>
                    <span className="text-stone-600 tabular-nums">{t.n}</span>
                  </div>
                  <div className="mt-1 h-1 rounded-full bg-stone-100">
                    <div className="h-1 rounded-full bg-brand-600" style={{ width: t.w }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PhoneFrame>
  );
}

export function DebtMockup() {
  const rows = [
    { name: 'Chị Lan', amount: '120.000đ', paid: false },
    { name: 'Anh Tuấn', amount: '45.000đ', paid: false },
    { name: 'Cô Hoa', amount: '0đ', paid: true },
  ];
  return (
    <PhoneFrame small className="mx-auto w-[240px] shadow-[0_12px_32px_rgba(28,25,23,0.1)]">
      <div className="h-[330px] text-[11px] text-stone-900">
        <ScreenHead title="Sổ nợ" />
        <div className="flex flex-col gap-2 p-2">
          <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200">
            <div className="text-stone-600">Tổng khách đang nợ</div>
            <div className="mt-0.5 text-xl font-semibold tabular-nums">165.000đ</div>
          </div>
          {rows.map((r) => (
            <div key={r.name} className="flex items-center gap-2 rounded-xl bg-white p-3 ring-1 ring-stone-200">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-semibold text-stone-600">
                {r.name.split(' ').pop()?.[0]}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{r.name}</div>
                {r.paid && <div className="text-brand-700">Đã trả</div>}
              </div>
              <span className={`font-semibold tabular-nums ${r.paid ? 'text-stone-500' : 'text-stone-900'}`}>{r.amount}</span>
            </div>
          ))}
        </div>
      </div>
    </PhoneFrame>
  );
}

/* ---------- Hình minh họa các bước cài ---------- */

const HI = 'rounded-lg bg-brand-50 text-brand-700 ring-2 ring-brand-600';

function ArtBox({ children }: { children: ReactNode }) {
  return (
    <div
      aria-hidden
      className="flex h-36 w-full items-center justify-center overflow-hidden rounded-2xl bg-stone-100 p-3 text-[11px] text-stone-700 ring-1 ring-stone-900/8"
    >
      {children}
    </div>
  );
}

function PageStub() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5">
      <img src="favicon.svg" alt="" className="h-10 w-10" />
      <span className="font-semibold text-stone-900">Sổ Bán Hàng</span>
    </div>
  );
}

function SafariBar({ highlight }: { highlight: boolean }) {
  return (
    <div className="flex w-full max-w-[220px] flex-col overflow-hidden rounded-xl bg-white ring-1 ring-stone-900/10">
      <div className="flex h-[72px]">
        <PageStub />
      </div>
      <div className="flex items-center justify-between border-t border-stone-200 px-3 py-2 text-stone-600">
        <Icon name="back" size={20} />
        <Icon name="right" size={20} />
        <span className={`flex h-8 w-8 items-center justify-center ${highlight ? HI : ''}`}>
          <Icon name="share" size={20} />
        </span>
        <Icon name="menu" size={20} />
      </div>
    </div>
  );
}

function ShareSheet() {
  const rows = ['Sao chép', 'Thêm dấu trang', 'Thêm vào màn hình chính', 'In'];
  return (
    <div className="w-[170px] shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-stone-900/10">
      {rows.map((r, i) => (
        <div
          key={r}
          className={`flex min-h-6 items-center border-b border-stone-100 px-2 py-1.5 leading-tight last:border-b-0 ${
            i === 2 ? 'bg-brand-50 font-semibold text-brand-700 ring-2 ring-inset ring-brand-600' : ''
          }`}
        >
          {r}
        </div>
      ))}
    </div>
  );
}

function HomeIcon() {
  return (
    <div className="flex w-[64px] shrink-0 flex-col items-center gap-1">
      <img src="favicon.svg" alt="" className="h-12 w-12 rounded-xl ring-1 ring-stone-900/10" />
      <span className="text-stone-900">Bán Hàng</span>
    </div>
  );
}

function ChromeBar({ highlight }: { highlight: boolean }) {
  return (
    <div className="flex w-full max-w-[220px] flex-col overflow-hidden rounded-xl bg-white ring-1 ring-stone-900/10">
      <div className="flex items-center gap-2 border-b border-stone-200 px-2 py-2">
        <span className="min-w-0 flex-1 truncate rounded-full bg-stone-100 px-3 py-1.5 text-stone-600">Sổ Bán Hàng</span>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center ${highlight ? HI : ''}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="5" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="12" cy="19" r="1.8" />
          </svg>
        </span>
      </div>
      <div className="flex h-[72px]">
        <PageStub />
      </div>
    </div>
  );
}

function ChromeMenu() {
  const rows = ['Thẻ mới', 'Cài đặt ứng dụng', 'Chia sẻ'];
  return (
    <div className="w-[190px] overflow-hidden rounded-xl bg-white ring-1 ring-stone-900/10">
      <div className="flex justify-end border-b border-stone-200 px-2 py-1">
        <span className={`flex h-7 w-7 items-center justify-center ${HI}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="5" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="12" cy="19" r="1.8" />
          </svg>
        </span>
      </div>
      {rows.map((r, i) => (
        <div
          key={r}
          className={`flex min-h-6 items-center border-b border-stone-100 px-2 py-1.5 leading-tight last:border-b-0 ${
            i === 1 ? 'bg-brand-50 font-semibold text-brand-700 ring-2 ring-inset ring-brand-600' : ''
          }`}
        >
          {r}
        </div>
      ))}
    </div>
  );
}

function InstallDialog() {
  return (
    <div className="w-[190px] rounded-2xl bg-white p-3 ring-1 ring-stone-900/10">
      <div className="flex items-center gap-2">
        <img src="favicon.svg" alt="" className="h-8 w-8" />
        <span className="font-semibold text-stone-900">Cài đặt ứng dụng?</span>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <span className="px-2 py-1.5 font-medium text-stone-600">Hủy</span>
        <span className="rounded-lg bg-brand-700 px-3 py-1.5 font-semibold text-white">Cài đặt</span>
      </div>
    </div>
  );
}

export function InstallArt({ platform, step }: { platform: 'iphone' | 'android'; step: number }) {
  if (platform === 'iphone') {
    if (step === 0)
      return (
        <ArtBox>
          <SafariBar highlight={false} />
        </ArtBox>
      );
    if (step === 1)
      return (
        <ArtBox>
          <SafariBar highlight />
        </ArtBox>
      );
    return (
      <ArtBox>
        <div className="flex items-center gap-2">
          <ShareSheet />
          <Icon name="right" size={20} className="shrink-0 text-stone-500" />
          <HomeIcon />
        </div>
      </ArtBox>
    );
  }
  if (step === 0)
    return (
      <ArtBox>
        <ChromeBar highlight={false} />
      </ArtBox>
    );
  if (step === 1)
    return (
      <ArtBox>
        <ChromeMenu />
      </ArtBox>
    );
  return (
    <ArtBox>
      <InstallDialog />
    </ArtBox>
  );
}

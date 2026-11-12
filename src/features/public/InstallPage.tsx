import { useState } from 'react';
import { isInstalled, isIOS, promptInstall, useInstall } from '../settings/install';
import { INSTALL } from './content';
import { InstallArt } from './mockups';
import { PublicLayout } from './PublicLayout';
import { BTN_PRIMARY } from './styles';

export function InstallPage({ onboarded }: { onboarded: boolean }) {
  const [tab, setTab] = useState<'iphone' | 'android'>(isIOS() ? 'iphone' : 'android');
  const installEvent = useInstall((s) => s.event);
  const steps = INSTALL[tab];

  return (
    <PublicLayout onboarded={onboarded} title="Hướng dẫn cài">
      <div className="mx-auto max-w-2xl pt-8 sm:pt-14">
        <h1 className="text-[32px] leading-[1.15] font-semibold tracking-tight sm:text-5xl">Hướng dẫn cài</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-stone-600">{INSTALL.intro}</p>

        {isInstalled() && (
          <p className="mt-5 rounded-xl bg-white p-4 text-sm font-medium text-brand-700 ring-1 ring-brand-600/30">
            Bạn đang mở trong app đã cài.
          </p>
        )}

        <div className="mt-8 grid grid-cols-2 gap-1 rounded-xl bg-stone-900/6 p-1" role="tablist">
          {(['iphone', 'android'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`min-h-11 rounded-lg text-base font-semibold transition-colors ${
                tab === t
                  ? 'bg-white text-stone-900 shadow-sm ring-1 ring-stone-900/8'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {t === 'iphone' ? 'iPhone' : 'Android'}
            </button>
          ))}
        </div>

        <ol className="mt-10 flex flex-col gap-10">
          {steps.map((s, i) => (
            <li key={`${tab}-${s.title}`} className="grid gap-4 sm:grid-cols-[1fr_260px] sm:gap-8">
              <div className="flex gap-4">
                <span className="w-8 shrink-0 text-4xl leading-none font-semibold text-brand-700 tabular-nums">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold">{s.title}</h2>
                  <p className="mt-1 text-[15px] leading-relaxed text-stone-600">{s.text}</p>
                </div>
              </div>
              <InstallArt platform={tab} step={i} />
            </li>
          ))}
        </ol>

        {installEvent && (
          <button className={`${BTN_PRIMARY} mt-10 w-full`} onClick={promptInstall}>
            Cài ứng dụng
          </button>
        )}

        <ul className="mt-12 flex flex-col gap-2 border-t border-stone-900/10 pt-6 text-sm leading-relaxed text-stone-500">
          {INSTALL.notes.map((n) => (
            <li key={n} className="flex gap-2.5">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-stone-400" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      </div>
    </PublicLayout>
  );
}

import { POLICY } from './content';
import { PublicLayout } from './PublicLayout';

const sectionId = (i: number) => `muc-${i + 1}`;

export function PolicyPage({ onboarded }: { onboarded: boolean }) {
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <PublicLayout onboarded={onboarded} title="Chính sách bảo mật và điều khoản">
      <div className="grid gap-12 pt-8 sm:pt-14 lg:grid-cols-[220px_minmax(0,680px)] lg:gap-16">
        <nav aria-label="Mục lục" className="hidden lg:block">
          <ul className="sticky top-24 flex flex-col gap-0.5 border-l border-stone-900/10 text-sm">
            {POLICY.sections.map((s, i) => (
              <li key={s.title}>
                <button
                  type="button"
                  onClick={() => goTo(sectionId(i))}
                  className="-ml-px min-h-11 w-full border-l border-transparent py-2 pl-4 text-left leading-snug text-stone-600 transition-colors hover:border-brand-700 hover:text-stone-900"
                >
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <article className="text-[17px] leading-relaxed">
          <h1 className="text-[32px] leading-[1.15] font-semibold tracking-tight sm:text-5xl">
            Chính sách bảo mật và điều khoản
          </h1>
          <p className="mt-3 text-sm text-stone-500">Cập nhật: {POLICY.updated}</p>
          <p className="mt-6 text-stone-700">{POLICY.intro}</p>
          {POLICY.sections.map((s, i) => (
            <section key={s.title} id={sectionId(i)} className="mt-12 scroll-mt-24 border-t border-stone-900/10 pt-8">
              <h2 className="text-2xl font-semibold">{s.title}</h2>
              {s.paragraphs?.map((p) => (
                <p key={p} className="mt-4 text-stone-700">
                  {p}
                </p>
              ))}
              {s.bullets && (
                <ul className="mt-4 flex flex-col gap-2 text-stone-700">
                  {s.bullets.map((b) => (
                    <li key={b} className="flex gap-2.5">
                      <span className="mt-3 h-1 w-1 shrink-0 rounded-full bg-stone-400" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </article>
      </div>
    </PublicLayout>
  );
}

import { Icon, type IconName } from '../../../src/ui/Icon';

const EXTRA_PATHS = {
  dumbbell: 'M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12',
  calendar: 'M4 6h16v14H4V6zm0 4h16M8 3v3M16 3v3',
  body: 'M12 6a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm-5 4h10l-1.5 6H14v6h-4v-6H8.5L7 10z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4zm0 2H4v2a3 3 0 0 0 4 2.8M16 6h4v2a3 3 0 0 1-4 2.8M12 13v4M8 20h8',
  play: 'M7 5l12 7-12 7V5z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M6 6h12v12H6z',
  refresh: 'M4 12a8 8 0 0 1 13.7-5.7L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.7L4 15.5M4 20v-4.5h4.5',
} as const;

export type TapIconName = IconName | keyof typeof EXTRA_PATHS;

export function TapIcon({
  name,
  size = 22,
  className,
}: {
  name: TapIconName;
  size?: number;
  className?: string;
}) {
  if (name in EXTRA_PATHS) {
    const path = EXTRA_PATHS[name as keyof typeof EXTRA_PATHS];
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden
      >
        <path d={path} />
      </svg>
    );
  }
  return <Icon name={name as IconName} size={size} className={className} />;
}

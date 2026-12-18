import type { ComponentChildren } from 'preact';
import type { Category } from '../schema/event.ts';
import { CATEGORY_NAMES } from '../lib/copy.ts';

const Svg = ({ children, label, class: cls }: { children: ComponentChildren; label?: string | undefined; class: string }) => (
  <svg
    class={cls}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' })}
  >
    {children}
  </svg>
);

const SHAPES: Record<Category, ComponentChildren> = {
  // Ball with two seams
  sports: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M3.8 3.6c2.6 2.4 2.6 6.4 0 8.8M12.2 3.6c-2.6 2.4-2.6 6.4 0 8.8" />
    </>
  ),
  // Chart bars
  econ: <path d="M3.5 13.5v-5M8 13.5v-11M12.5 13.5v-8M1.5 13.75h13" />,
  // Rocket profile
  launch: <path d="M8 1.5C10 3 10.75 5 10.75 7.5V11h-5.5V7.5C5.25 5 6 3 8 1.5ZM5.25 8 3 10.5V13l2.25-2M10.75 8 13 10.5V13l-2.25-2M8 13v1.5" />,
  // Checkered flag
  motorsport: (
    <>
      <path d="M2.5 14.5v-12h11v8h-11" />
      <path d="M2.5 2.5h3.7v4H2.5zM9.8 2.5h3.7v4H9.8zM6.2 6.5h3.6v4H6.2z" fill="currentColor" stroke="none" />
    </>
  ),
  // Ticker tick
  earnings: <path d="M1.5 11.5 6 7l3 3 5.25-5.5M10.5 4.5h3.75v3.75" />,
};

export const Glyph = ({ category, decorative }: { category: Category; decorative?: boolean }) => (
  <Svg class={`glyph ${category}`} label={decorative ? undefined : CATEGORY_NAMES[category]}>
    {SHAPES[category]}
  </Svg>
);

export const Chevron = () => (
  <Svg class="chevron">
    <path d="m4 6 4 4 4-4" />
  </Svg>
);

export const SettingsGlyph = () => (
  <Svg class="settings-glyph">
    <path d="M1.5 4.5h7M12.5 4.5h2M1.5 11.5h2M7.5 11.5h7" />
    <circle cx="10.5" cy="4.5" r="2" />
    <circle cx="5.5" cy="11.5" r="2" />
  </Svg>
);

export const MoreGlyph = () => (
  <Svg class="more-glyph">
    <path d="M3 8h.01M8 8h.01M13 8h.01" stroke-width="2.5" />
  </Svg>
);

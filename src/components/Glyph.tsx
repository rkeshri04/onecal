import type { ComponentChildren } from 'preact';
import type { Category } from '../schema/event.ts';
import { CATEGORY_NAMES } from '../lib/copy.ts';
import { sportOf, type Sport } from '../lib/sport.ts';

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

/** `SHAPES.sports` stays the generic ball, for the category as a whole. */
const SPORT_SHAPES: Record<Sport, ComponentChildren> = {
  // Leather ball with white stripes and laces, filled so it can't be taken for a leaf
  football: (
    <g transform="rotate(-35 8 8)">
      <path d="M.5 8C3 3.75 5.5 3 8 3s5 .75 7.5 5C13 12.25 10.5 13 8 13S3 12.25.5 8Z" fill="var(--football)" stroke="none" />
      <path d="M3.5 5.6v4.8M12.5 5.6v4.8M5.75 8h4.5M6.75 6.75v2.5M9.25 6.75v2.5" stroke="#fff" stroke-width="1" />
    </g>
  ),
  // White with black patches: one in the middle and five cut off by the rim
  soccer: (
    <>
      <circle cx="8" cy="8" r="6.75" fill="var(--ball-white)" stroke="none" />
      <path d="M8.00 5.30L10.57 7.17 9.59 10.18 6.41 10.18 5.43 7.17ZM5.80 1.62A6.75 6.75 0 0 1 10.20 1.62L8.85 3.17 7.15 3.17ZM13.39 3.94A6.75 6.75 0 0 1 14.75 8.12L12.85 7.32 12.33 5.70ZM13.53 11.87A6.75 6.75 0 0 1 9.97 14.46L10.15 12.40 11.52 11.40ZM6.03 14.46A6.75 6.75 0 0 1 2.47 11.87L4.48 11.40 5.85 12.40ZM1.25 8.12A6.75 6.75 0 0 1 2.61 3.94L3.67 5.70 3.15 7.32Z" fill="var(--ball-ink)" stroke="none" />
      <circle cx="8" cy="8" r="6.75" stroke="var(--ball-edge)" stroke-width="1" />
    </>
  ),
  // Orange with dark seams
  basketball: (
    <g stroke="var(--ball-ink)" stroke-width="1">
      <circle cx="8" cy="8" r="6.75" fill="var(--basketball)" />
      <path d="M8 1.25v13.5M1.25 8h13.5M3.25 3.25c3 2.5 3 7 0 9.5M12.75 3.25c-3 2.5-3 7 0 9.5" />
    </g>
  ),
  // White with red stitches
  baseball: (
    <>
      <circle cx="8" cy="8" r="6.75" fill="var(--ball-white)" stroke="var(--ball-edge)" stroke-width="1" />
      <g stroke="var(--stitch)" stroke-width="1">
        <path d="M4 2.6c2.75 2.9 2.75 7.9 0 10.8M12 2.6c-2.75 2.9-2.75 7.9 0 10.8" />
        <path d="m4.9 5 1.6-.7M5.6 8h1.8M4.9 11l1.6.7M11.1 5l-1.6-.7M10.4 8H8.6M11.1 11l-1.6.7" />
      </g>
    </>
  ),
  // Stick and puck
  hockey: (
    <>
      <path d="M11.5 1.5 7 12.5a2 2 0 0 1-1.9 1.25H1.5v-2.5h3.75" />
      <rect x="10" y="11.5" width="5" height="2.5" rx="1" />
    </>
  ),
  // Bicycle
  cycling: (
    <>
      <circle cx="3.5" cy="11" r="2.75" />
      <circle cx="12.5" cy="11" r="2.75" />
      <path d="M3.5 11 6 6h5L8 11H3.5M11 6l1.5 5M9.5 3.5H11V6M5 4.5h2" />
    </>
  ),
};

interface GlyphProps {
  category: Category;
  league?: string;
  decorative?: boolean;
}

export const Glyph = ({ category, league = '', decorative }: GlyphProps) => {
  const sport = category === 'sports' ? sportOf(league) : undefined;
  return (
    <Svg class={`glyph ${category}`} label={decorative ? undefined : CATEGORY_NAMES[category]}>
      {sport ? SPORT_SHAPES[sport] : SHAPES[category]}
    </Svg>
  );
};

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

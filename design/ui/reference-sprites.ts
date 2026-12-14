// Flat, geometric inline-SVG sprites for the lifesim UI.
// Everything is plain strings: no images, no fonts, no external files.

const P = {
  ink: '#0f1420',
  dark: '#2a3142',
  mid: '#4a5570',
  gray: '#8a94a6',
  white: '#f5f7fa',
  tan: '#d9a86c',
  brown: '#8a5a36',
  green: '#4cc38a',
  blue: '#4da3ff',
  yellow: '#f5c542',
  orange: '#f08a3c',
  red: '#ef5b5b',
  purple: '#9b7cf6',
  bg: '#1b2130',
} as const;

const AVATAR_SKIN = ['#f1c7a5', '#d9a07a', '#b57a55', '#8d5a3b', '#f7d9bf'];
const AVATAR_HAIR = ['#2b2118', '#6b4424', '#d9a441', '#c94a4a', '#e8e8ee'];
const AVATAR_SHIRT = ['#4da3ff', '#4cc38a', '#9b7cf6', '#f08a3c', '#ef5b5b', '#f5c542'];

function wrap(inner: string, size: number, vb = 32): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb} ${vb}" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>`;
}

const ICONS: Record<string, string> = {
  // Tasks
  serve: `<rect x="4" y="22" width="24" height="3" rx="1.5" fill="${P.tan}"/><path d="M7 22a9 9 0 0 1 18 0z" fill="${P.blue}"/><circle cx="16" cy="9" r="2" fill="${P.white}"/>`,
  stock: `<rect x="5" y="9" width="22" height="18" rx="2" fill="${P.brown}"/><rect x="5" y="14" width="22" height="3" fill="${P.tan}"/><rect x="14" y="9" width="4" height="18" fill="${P.tan}" opacity="0.6"/>`,
  marketing: `<path d="M4 12h6l13-7v22L10 20H4z" fill="${P.yellow}"/><rect x="8" y="20" width="4" height="7" rx="1" fill="${P.orange}"/>`,
  books: `<rect x="5" y="20" width="22" height="5" rx="1" fill="${P.red}"/><rect x="7" y="13" width="20" height="6" rx="1" fill="${P.blue}"/><rect x="5" y="6" width="18" height="6" rx="1" fill="${P.green}"/>`,
  manage: `<rect x="4" y="10" width="24" height="16" rx="2" fill="${P.brown}"/><path d="M12 10V7h8v3" fill="none" stroke="${P.tan}" stroke-width="2.5"/><rect x="4" y="16" width="24" height="2" fill="${P.tan}"/>`,
  develop: `<path d="M4 25L12 17L17 22L28 10" fill="none" stroke="${P.green}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 8h8v8z" fill="${P.green}"/>`,
  suppliers: `<rect x="3" y="10" width="15" height="12" rx="1.5" fill="${P.blue}"/><path d="M18 14h6l4 5v3H18z" fill="${P.blue}"/><circle cx="9" cy="24" r="3" fill="${P.dark}" stroke="${P.white}" stroke-width="1.5"/><circle cx="23" cy="24" r="3" fill="${P.dark}" stroke="${P.white}" stroke-width="1.5"/>`,
  sleep: `<path d="M20 4a12 12 0 1 0 8 20A10 10 0 0 1 20 4z" fill="${P.purple}"/><circle cx="26" cy="7" r="1.6" fill="${P.white}"/><circle cx="29" cy="13" r="1" fill="${P.white}"/>`,
  eat: `<path d="M5 15h22c0 6-5 10-11 10S5 21 5 15z" fill="${P.orange}"/><path d="M11 10c-2-2 2-3 0-5M16 10c-2-2 2-3 0-5M21 10c-2-2 2-3 0-5" fill="none" stroke="${P.gray}" stroke-width="1.8" stroke-linecap="round"/>`,
  shower: `<rect x="14" y="3" width="4" height="8" fill="${P.gray}"/><rect x="9" y="10" width="14" height="4" rx="2" fill="${P.gray}"/><path d="M11 18v6M16 17v7M21 18v6" stroke="${P.blue}" stroke-width="2.2" stroke-linecap="round"/>`,
  rest: `<rect x="2" y="8" width="2.5" height="16" fill="${P.brown}"/><rect x="27.5" y="8" width="2.5" height="16" fill="${P.brown}"/><path d="M3 12Q16 26 29 12" fill="none" stroke="${P.tan}" stroke-width="2.5" stroke-linecap="round"/>`,
  socialize: `<rect x="3" y="5" width="16" height="11" rx="3" fill="${P.blue}"/><path d="M7 15v5l5-5z" fill="${P.blue}"/><rect x="13" y="13" width="16" height="11" rx="3" fill="${P.green}"/><path d="M25 24v4l-5-4z" fill="${P.green}"/>`,
  idle: `<path d="M9 4h14v4l-5 8 5 8v4H9v-4l5-8-5-8z" fill="${P.gray}"/><path d="M12 24h8l-4-5z" fill="${P.tan}"/>`,
  off: `<path d="M16 4v11" stroke="${P.gray}" stroke-width="3" stroke-linecap="round"/><path d="M10 9.5A10 10 0 1 0 22 9.5" fill="none" stroke="${P.gray}" stroke-width="3" stroke-linecap="round"/>`,

  // Business types
  coffee: `<path d="M5 13h17v8a6 6 0 0 1-6 6h-5a6 6 0 0 1-6-6z" fill="${P.brown}"/><path d="M22 15h2a3 3 0 0 1 0 6h-2" fill="none" stroke="${P.brown}" stroke-width="2.5"/><path d="M10 3c-2 2 2 4 0 6M16 3c-2 2 2 4 0 6" fill="none" stroke="${P.gray}" stroke-width="1.8" stroke-linecap="round"/>`,
  stall: `<path d="M3 8h26l-2 7H5z" fill="${P.red}"/><rect x="9" y="8" width="3" height="7" fill="${P.white}"/><rect x="20" y="8" width="3" height="7" fill="${P.white}"/><path d="M5 15v11h22V15" fill="none" stroke="${P.tan}" stroke-width="2"/><rect x="13" y="19" width="6" height="7" fill="${P.brown}"/>`,
  print: `<rect x="9" y="4" width="14" height="8" fill="${P.white}"/><rect x="4" y="12" width="24" height="11" rx="2" fill="${P.mid}"/><rect x="9" y="19" width="14" height="9" fill="${P.white}"/><circle cx="24" cy="16" r="1.5" fill="${P.green}"/>`,
  repair: `<path d="M8 24L19 13" stroke="${P.gray}" stroke-width="4.5" stroke-linecap="round"/><circle cx="22" cy="10" r="6" fill="${P.gray}"/><rect x="22" y="4" width="8" height="5" fill="${P.bg}" transform="rotate(20 26 6)"/>`,

  // Furniture / build items
  bed: `<rect x="3" y="8" width="3" height="18" fill="${P.brown}"/><rect x="3" y="18" width="26" height="6" rx="1" fill="${P.brown}"/><rect x="12" y="12" width="17" height="7" rx="2" fill="${P.blue}"/><rect x="6" y="11" width="6" height="4" rx="2" fill="${P.white}"/>`,
  fridge: `<rect x="8" y="3" width="16" height="26" rx="2" fill="${P.white}"/><rect x="8" y="13" width="16" height="1.5" fill="${P.gray}"/><rect x="19" y="6" width="2" height="5" rx="1" fill="${P.gray}"/><rect x="19" y="17" width="2" height="6" rx="1" fill="${P.gray}"/>`,
  shower_unit: `<path d="M6 4h20v24H6z" fill="none" stroke="${P.gray}" stroke-width="2"/><rect x="9" y="8" width="14" height="4" rx="2" fill="${P.gray}"/><path d="M12 16v8M16 15v9M20 16v8" stroke="${P.blue}" stroke-width="2" stroke-linecap="round"/>`,
  sofa: `<rect x="6" y="8" width="20" height="9" rx="3" fill="${P.red}"/><rect x="3" y="15" width="26" height="8" rx="3" fill="${P.red}"/><rect x="5" y="23" width="3" height="3" fill="${P.dark}"/><rect x="24" y="23" width="3" height="3" fill="${P.dark}"/>`,
  tv: `<rect x="3" y="5" width="26" height="18" rx="2" fill="${P.dark}" stroke="${P.gray}" stroke-width="1.5"/><rect x="6" y="8" width="20" height="12" rx="1" fill="${P.blue}"/><rect x="13" y="23" width="6" height="3" fill="${P.gray}"/><rect x="9" y="26" width="14" height="2" rx="1" fill="${P.gray}"/>`,
  desk: `<rect x="3" y="12" width="26" height="3" rx="1" fill="${P.tan}"/><rect x="5" y="15" width="3" height="12" fill="${P.brown}"/><rect x="24" y="15" width="3" height="12" fill="${P.brown}"/><rect x="19" y="15" width="8" height="5" rx="1" fill="${P.brown}"/>`,
  plant: `<path d="M10 20h12l-2 8H12z" fill="${P.orange}"/><circle cx="16" cy="11" r="7" fill="${P.green}"/><circle cx="9" cy="15" r="4" fill="${P.green}"/><circle cx="23" cy="15" r="4" fill="${P.green}"/>`,
  rug: `<ellipse cx="16" cy="18" rx="13" ry="7" fill="${P.purple}"/><ellipse cx="16" cy="18" rx="8" ry="4" fill="none" stroke="${P.yellow}" stroke-width="2"/>`,
  lamp: `<path d="M8 4h16l-4 8h-8z" fill="${P.yellow}"/><rect x="15" y="12" width="2" height="13" fill="${P.gray}"/><ellipse cx="16" cy="26" rx="6" ry="2" fill="${P.gray}"/>`,
  counter: `<rect x="3" y="11" width="26" height="5" rx="1" fill="${P.tan}"/><rect x="4" y="16" width="24" height="12" fill="${P.brown}"/><rect x="13" y="20" width="6" height="8" fill="${P.dark}"/>`,
  register: `<rect x="4" y="15" width="24" height="11" rx="2" fill="${P.mid}"/><rect x="8" y="6" width="16" height="9" rx="1" fill="${P.blue}"/><rect x="9" y="19" width="14" height="3" fill="${P.dark}"/>`,
  shelf: `<rect x="3" y="20" width="26" height="3" fill="${P.tan}"/><rect x="6" y="11" width="6" height="9" fill="${P.blue}"/><rect x="14" y="14" width="5" height="6" fill="${P.green}"/><rect x="21" y="9" width="5" height="11" fill="${P.orange}"/>`,
  workstation: `<rect x="5" y="4" width="22" height="15" rx="2" fill="${P.dark}" stroke="${P.gray}" stroke-width="1.5"/><rect x="8" y="7" width="16" height="9" rx="1" fill="${P.blue}"/><rect x="14" y="19" width="4" height="4" fill="${P.gray}"/><rect x="8" y="24" width="16" height="3" rx="1" fill="${P.gray}"/>`,
  coffee_machine: `<rect x="5" y="8" width="22" height="14" rx="3" fill="${P.gray}"/><rect x="8" y="3" width="16" height="5" rx="1" fill="${P.dark}"/><rect x="13" y="22" width="6" height="2" fill="${P.dark}"/><rect x="11" y="24" width="10" height="5" rx="1" fill="${P.white}"/>`,
  display: `<rect x="3" y="4" width="26" height="19" rx="2" fill="${P.mid}"/><rect x="7" y="9" width="6" height="9" fill="${P.orange}"/><rect x="19" y="11" width="6" height="7" fill="${P.green}"/><rect x="6" y="24" width="20" height="3" rx="1" fill="${P.tan}"/>`,
  art: `<rect x="4" y="5" width="24" height="22" rx="1" fill="${P.tan}"/><rect x="7" y="8" width="18" height="16" fill="${P.blue}"/><path d="M7 24L14 15L18 20L21 17L25 24z" fill="${P.green}"/><circle cx="21" cy="12" r="2" fill="${P.yellow}"/>`,
  chair: `<rect x="9" y="4" width="4" height="14" rx="1" fill="${P.brown}"/><rect x="9" y="16" width="16" height="4" rx="1" fill="${P.brown}"/><rect x="10" y="20" width="3" height="7" fill="${P.brown}"/><rect x="22" y="20" width="3" height="7" fill="${P.brown}"/>`,
  bookcase: `<rect x="5" y="3" width="22" height="26" rx="1" fill="${P.brown}"/><rect x="8" y="6" width="16" height="20" fill="${P.dark}"/><rect x="8" y="15" width="16" height="2" fill="${P.brown}"/><rect x="9" y="8" width="3" height="7" fill="${P.red}"/><rect x="13" y="9" width="3" height="6" fill="${P.blue}"/><rect x="17" y="8" width="4" height="7" fill="${P.green}"/><rect x="9" y="19" width="4" height="5" fill="${P.orange}"/>`,

  // UI
  cash: `<rect x="3" y="8" width="26" height="16" rx="2" fill="${P.green}"/><circle cx="16" cy="16" r="4" fill="none" stroke="${P.white}" stroke-width="2"/><circle cx="7.5" cy="16" r="1.4" fill="${P.white}"/><circle cx="24.5" cy="16" r="1.4" fill="${P.white}"/>`,
  reputation: `<polygon points="16,3 19.7,11.4 28.8,12.2 21.9,18.3 24,27.2 16,22.4 8,27.2 10.1,18.3 3.2,12.2 12.3,11.4" fill="${P.yellow}"/>`,
  staff: `<circle cx="16" cy="10" r="5.5" fill="${P.blue}"/><path d="M5 28a11 10 0 0 1 22 0z" fill="${P.blue}"/>`,
  home: `<path d="M4 16L16 5L28 16" fill="none" stroke="${P.red}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><rect x="7" y="15" width="18" height="12" fill="${P.tan}"/><rect x="14" y="20" width="4" height="7" fill="${P.brown}"/>`,
  office: `<rect x="6" y="3" width="20" height="26" rx="1" fill="${P.mid}"/><rect x="9" y="7" width="14" height="3" fill="${P.blue}"/><rect x="9" y="14" width="14" height="3" fill="${P.blue}"/><rect x="13" y="22" width="6" height="7" fill="${P.dark}"/>`,
  calendar: `<rect x="4" y="7" width="24" height="21" rx="3" fill="${P.white}"/><rect x="4" y="7" width="24" height="6" rx="2" fill="${P.red}"/><path d="M10 4v6M22 4v6" stroke="${P.gray}" stroke-width="2.5" stroke-linecap="round"/><rect x="9" y="16" width="7" height="6" rx="1" fill="${P.dark}"/>`,
  clock: `<circle cx="16" cy="16" r="11.5" fill="none" stroke="${P.white}" stroke-width="2.5"/><path d="M16 9v7l5 3" fill="none" stroke="${P.white}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  warning: `<polygon points="16,4 29,27 3,27" fill="${P.yellow}" stroke="${P.yellow}" stroke-width="2" stroke-linejoin="round"/><rect x="14.5" y="11" width="3" height="9" rx="1.5" fill="${P.ink}"/><circle cx="16" cy="23.5" r="1.8" fill="${P.ink}"/>`,
};

const FALLBACK = `<rect x="3" y="3" width="26" height="26" rx="6" fill="${P.mid}"/><path d="M12 12a4 4 0 1 1 6 3.5c-1.3.8-2 1.5-2 3V19" fill="none" stroke="${P.white}" stroke-width="2.5" stroke-linecap="round"/><circle cx="16" cy="23.5" r="1.6" fill="${P.white}"/>`;

/** Every sprite key implemented in this file. */
export const SPRITE_KEYS: string[] = Object.keys(ICONS);

/** Inline SVG for a sprite key. Unknown keys get a neutral "?" tile. */
export function sprite(key: string, size = 32): string {
  const inner = Object.prototype.hasOwnProperty.call(ICONS, key) ? ICONS[key] : FALLBACK;
  return wrap(inner, size);
}

function hash(seed: string): number {
  // FNV-1a, 32-bit.
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Flat face avatar, colours and hair style chosen deterministically from seed. */
export function avatar(seed: string, size = 40): string {
  const h = hash(seed);
  const skin = AVATAR_SKIN[h % AVATAR_SKIN.length];
  const hair = AVATAR_HAIR[(h >>> 8) % AVATAR_HAIR.length];
  const shirt = AVATAR_SHIRT[(h >>> 16) % AVATAR_SHIRT.length];
  const style = (h >>> 24) % 3;

  const back = style === 1 ? `<path d="M10 18Q10 6 20 6Q30 6 30 18L30 28L10 28z" fill="${hair}"/>` : '';
  const bun = style === 2 ? `<circle cx="20" cy="5" r="4" fill="${hair}"/>` : '';
  const inner =
    `<circle cx="20" cy="20" r="20" fill="${P.bg}"/>` +
    `<path d="M8 40Q8 28 20 27Q32 28 32 40z" fill="${shirt}"/>` +
    back +
    bun +
    `<circle cx="20" cy="17" r="9" fill="${skin}"/>` +
    `<path d="M11 16Q11 7 20 7Q29 7 29 16Q25 11 20 11Q15 11 11 16z" fill="${hair}"/>` +
    `<circle cx="16.5" cy="18" r="1.3" fill="${P.ink}"/>` +
    `<circle cx="23.5" cy="18" r="1.3" fill="${P.ink}"/>` +
    `<path d="M16 22Q20 25 24 22" fill="none" stroke="${P.ink}" stroke-width="1.5" stroke-linecap="round"/>`;
  return wrap(inner, size, 40);
}

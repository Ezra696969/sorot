// Ilustrasi kecil (avatar bulat) untuk tiap tanda ADHD dewasa di halaman depan.
// Gaya: garis navy, aksen kuning (lampu sorot) dan cyan (neon), supaya serasi dengan Kilo.

const N = '#16214A';
const Y = '#FACC15';
const C = '#22D3EE';
const B = '#2563EB';

const common = { width: 64, height: 64, viewBox: '0 0 64 64', fill: 'none', 'aria-hidden': true } as const;

export function SignArt({ kind }: { kind: number }) {
  switch (kind) {
    case 0: // pikiran melayang
      return (
        <svg {...common}>
          <path d="M18 46c-4-3-6-8-6-13 0-10 8-18 18-18s18 8 18 18c0 4-1 7-3 10l2 7-8-2" stroke={N} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="32" r="2.5" fill={N} />
          <circle cx="36" cy="32" r="2.5" fill={N} />
          <path d="M44 14l8-6m-4 10l9-2" stroke={C} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M50 6l6 4-7 2z" fill={Y} stroke={N} strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="10" cy="14" r="3" fill={C} />
          <circle cx="16" cy="8" r="2" fill={Y} />
        </svg>
      );
    case 1: // mepet deadline
      return (
        <svg {...common}>
          <rect x="10" y="14" width="40" height="38" rx="6" stroke={N} strokeWidth="2.5" />
          <path d="M10 24h40M20 9v9M40 9v9" stroke={N} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 31v9" stroke={B} strokeWidth="3" strokeLinecap="round" />
          <circle cx="30" cy="45" r="1.8" fill={B} />
          <path d="M52 36c4 4 4 9 1 12-2 2-6 2-8 0-2-3-1-6 1-8 0 3 2 4 3 3 1-2 0-4 3-7z" fill={Y} stroke={N} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 2: // time blindness
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="21" stroke={N} strokeWidth="2.5" />
          <path d="M32 18v14l9 6" stroke={B} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14 50c4 6 12 9 20 7" stroke={C} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 5" />
          <path d="M50 12l4-4M54 18h5M46 8V3" stroke={Y} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 3: // gelisah saat diam
      return (
        <svg {...common}>
          <path d="M18 44V22a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v22" stroke={N} strokeWidth="2.5" />
          <path d="M14 44h36M20 44v10M44 44v10" stroke={N} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M6 22l4 4-4 4 4 4M58 22l-4 4 4 4-4 4" stroke={C} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="32" cy="10" r="4" fill={Y} stroke={N} strokeWidth="1.5" />
        </svg>
      );
    case 4: // lupa hal kecil
      return (
        <svg {...common}>
          <circle cx="20" cy="38" r="9" stroke={N} strokeWidth="2.5" />
          <path d="M27 33l20-14M40 24l4 5M45 20l3 4" stroke={N} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="20" cy="38" r="3" fill={Y} />
          <path d="M44 38c0-4 3-6 6-6s5 2 5 5c0 4-5 4-5 8" stroke={B} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="50" cy="51" r="1.8" fill={B} />
          <path d="M8 12h10M8 18h6" stroke={C} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    default: // bereaksi sebelum selesai
      return (
        <svg {...common}>
          <path d="M8 14h26a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H18l-7 6v-6H8a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z" stroke={N} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M12 24h10" stroke={N} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="2 4" />
          <path d="M30 28h24a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4h-4v7l-8-7H30a4 4 0 0 1-4-4V32a4 4 0 0 1 4-4z" fill={Y} stroke={N} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M38 35v6M44 35v6" stroke={N} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M22 6l3 5M30 4v6" stroke={C} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
  }
}

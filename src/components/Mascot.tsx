import { useEffect, useRef } from 'react';

// Maskot Kilas: "Kilo", robot kecil dengan lampu di kepala.
// Gambar: public/mascot/sorot-mascot.webp (latar sudah dibuang).

interface MascotProps {
  size?: number; // tinggi dalam px
  message?: string; // isi balon ucapan
  mood?: 'idle' | 'cheer' | 'focus';
  bubbleSide?: 'left' | 'right' | 'top';
  interactive?: boolean; // miring mengikuti kursor
  className?: string;
}

export function Mascot({ size = 220, message, mood = 'idle', bubbleSide = 'right', interactive = false, className = '' }: MascotProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!interactive) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
        const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
        el.style.setProperty('--tilt-x', `${(-dy * 14).toFixed(2)}deg`);
        el.style.setProperty('--tilt-y', `${(dx * 18).toFixed(2)}deg`);
      });
    };
    window.addEventListener('pointermove', onMove);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
    };
  }, [interactive]);

  return (
    <div ref={ref} className={`mascot mascot-${mood} bubble-${bubbleSide} ${className}`} style={{ ['--m-size' as string]: `${size}px` }}>
      {message && (
        <p className="mascot-bubble" role="status">
          {message}
        </p>
      )}
      <div className="mascot-body">
        <span className="mascot-glow" aria-hidden="true" />
        <img src="/mascot/sorot-mascot.webp" alt="Kilo, maskot Kilas" width={Math.round(size * 0.77)} height={size} draggable={false} />
      </div>
    </div>
  );
}

export function MascotAvatar() {
  return <img className="avatar avatar-img" src="/mascot/sorot-mascot-head.webp" alt="" aria-hidden="true" />;
}

// Latar neon "hipnotis": lingkaran konsentris + spiral berputar pelan.
// Hanya dipakai di layar non-tes supaya tidak mengganggu pengukuran.
export function HypnoRings({ className = '' }: { className?: string }) {
  return (
    <div className={`hypno ${className}`} aria-hidden="true">
      <span className="hypno-spiral" />
      <span className="hypno-rings" />
      <span className="hypno-core" />
    </div>
  );
}

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { MascotAvatar } from './Mascot';

// Tur/tutorial bertahap dengan sorotan pada elemen target.
// Diadaptasi dari komponen "product tour" (21st.dev) tanpa Tailwind & framer-motion,
// supaya cocok dengan gaya Kilas. Keyboard: Esc keluar, ←/→/Enter navigasi.

export type TourPlacement = 'top' | 'bottom' | 'left' | 'right' | 'auto' | 'center';

export interface TourStep {
  target?: string; // selector CSS
  title: string;
  content: ReactNode;
  placement?: TourPlacement;
  padding?: number;
}

interface TourProps {
  steps: TourStep[];
  open: boolean;
  onClose: () => void; // dipanggil saat selesai maupun dilewati
}

type Rect = { top: number; left: number; width: number; height: number };

export function Tour({ steps, open, onClose }: TourProps) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [card, setCard] = useState({ w: 340, h: 190 });
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  const cardRef = useRef<HTMLDivElement | null>(null);

  const step = steps[index];
  const isFirst = index === 0;
  const isLast = index === steps.length - 1;
  const pad = step?.padding ?? 10;

  const close = useCallback(() => {
    setIndex(0);
    onClose();
  }, [onClose]);
  const next = useCallback(() => (isLast ? close() : setIndex((i) => i + 1)), [isLast, close]);
  const back = useCallback(() => !isFirst && setIndex((i) => i - 1), [isFirst]);

  useEffect(() => {
    if (!open) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = step?.target ? (document.querySelector(step.target) as HTMLElement | null) : null;
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    const measure = () => {
      setVp({ w: window.innerWidth, h: window.innerHeight });
      const t = step?.target ? (document.querySelector(step.target) as HTMLElement | null) : null;
      if (!t) return setRect(null);
      const r = t.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    measure();
    const settle = window.setTimeout(measure, reduce ? 0 : 450);
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(settle);
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [open, index, step]);

  useLayoutEffect(() => {
    if (cardRef.current) {
      const r = cardRef.current.getBoundingClientRect();
      setCard({ w: r.width, h: r.height });
    }
  }, [index, open, rect]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        back();
      } else if (e.key === 'Tab') {
        const f = cardRef.current?.querySelectorAll<HTMLElement>('button');
        if (!f || !f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => cardRef.current?.querySelector<HTMLElement>('[data-primary]')?.focus(), 60);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [open, index, next, back, close]);

  if (!open || !step) return null;

  const gap = 16;
  let place: TourPlacement = step.placement ?? 'auto';
  if (!rect) place = 'center';
  if (place === 'auto' && rect) {
    if (rect.top + rect.height + gap + card.h < vp.h) place = 'bottom';
    else if (rect.top - gap - card.h > 0) place = 'top';
    else if (rect.left + rect.width + gap + card.w < vp.w) place = 'right';
    else place = 'left';
  }
  let left = vp.w / 2 - card.w / 2;
  let top = vp.h / 2 - card.h / 2;
  if (rect) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    if (place === 'bottom') [left, top] = [cx - card.w / 2, rect.top + rect.height + gap + pad];
    else if (place === 'top') [left, top] = [cx - card.w / 2, rect.top - gap - pad - card.h];
    else if (place === 'right') [left, top] = [rect.left + rect.width + gap + pad, cy - card.h / 2];
    else if (place === 'left') [left, top] = [rect.left - gap - pad - card.w, cy - card.h / 2];
  }
  left = Math.min(Math.max(12, left), vp.w - 12 - card.w);
  top = Math.min(Math.max(12, top), vp.h - 12 - card.h);

  return createPortal(
    <div className="tour" role="dialog" aria-modal="true" aria-label={step.title}>
      <div className="tour-catch" onClick={close} />
      {rect ? (
        <div
          className="tour-spot"
          style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
        />
      ) : (
        <div className="tour-dim" />
      )}
      <div ref={cardRef} className="tour-card" style={{ left, top }} onClick={(e) => e.stopPropagation()}>
        <div className="tour-head">
          <MascotAvatar />
          <h3>{step.title}</h3>
          <button type="button" className="tour-x" onClick={close} aria-label="Tutup tutorial">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="tour-body">{step.content}</div>
        <div className="tour-foot">
          <div className="tour-dots" aria-hidden="true">
            {steps.map((_, i) => (
              <span key={i} className={i === index ? 'on' : ''} />
            ))}
          </div>
          <div className="row">
            {!isFirst && (
              <button type="button" className="tour-btn ghost" onClick={back}>
                <ArrowLeft size={14} aria-hidden="true" /> Kembali
              </button>
            )}
            <button type="button" className="tour-btn" data-primary onClick={next}>
              {isLast ? 'Selesai' : 'Lanjut'} {!isLast && <ArrowRight size={14} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

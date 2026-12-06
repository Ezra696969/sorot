import { useState } from 'react';
import { ArrowRight, Camera, ChevronDown, ClipboardCheck, FileText, ShieldCheck } from 'lucide-react';
import { HypnoRings, Mascot } from './Mascot';
import { Reveal } from './Effects';
import { SignArt } from './SignArt';
import { Tour, type TourStep } from './Tour';
import { PROFILES, PROFILE_ORDER } from '../data/profiles';

interface LandingViewProps {
  onStart: () => void;
  tourOpen: boolean;
  onTourClose: () => void;
}

const SIGNS = [
  { title: 'Pikiran gampang melayang', text: 'Fokus hilang saat rapat, kuliah, atau membaca, apalagi untuk tugas yang monoton.' },
  { title: 'Semua serba mepet deadline', text: 'Tugas penting ditunda sampai detik terakhir, walau sudah tahu dari jauh hari.' },
  { title: 'Lupa waktu (time blindness)', text: 'Niatnya 5 menit, ternyata sudah satu jam.' },
  { title: 'Gelisah saat harus diam', text: 'Sulit duduk tenang lama, ingin terus bergerak.' },
  { title: 'Sering lupa hal kecil', text: 'Janji, kunci, atau langkah kecil sering terlewat.' },
  { title: 'Bereaksi sebelum selesai', text: 'Menyela orang lain atau membalas sebelum selesai membaca.' },
];

const STEPS = [
  { icon: ShieldCheck, title: 'Setuju & kalibrasi', text: 'Kamera mengenali arah pandangmu.' },
  { icon: Camera, title: '3 tes singkat', text: 'Go/No-Go, Stroop, dan tebak waktu.' },
  { icon: ClipboardCheck, title: 'Kuesioner resmi', text: 'ASRS v1.1, PHQ-2, dan GAD-2.' },
  { icon: FileText, title: 'Hasil & formulir', text: 'Profil fokus dan laporan untuk psikolog.' },
];

const TOUR: TourStep[] = [
  {
    title: 'Hai, aku Kilo!',
    content: 'Aku antar keliling sebentar, kurang dari 30 detik. Tekan Esc kapan saja untuk keluar.',
    placement: 'center',
  },
  { target: '#tour-start', title: 'Mulai dari sini', content: 'Tombol ini membawamu ke alur deteksi dini, langkah demi langkah.', placement: 'bottom' },
  { target: '#tour-signs', title: 'Kenali tandanya', content: 'Klik tiap tanda untuk penjelasan singkat. Satu tanda belum tentu ADHD.', placement: 'top' },
  { target: '#tour-profiles', title: '6 profil fokus', content: 'Di akhir tes, kamu akan bertemu salah satu hewan ini sesuai pola fokusmu.', placement: 'top' },
  { target: '#tour-steps', title: 'Empat langkah', content: 'Setiap langkah pendek dan ada progresnya, jadi tidak melelahkan.', placement: 'top' },
  { target: '#tour-help', title: 'Buka lagi kapan saja', content: 'Lupa? Klik "Tutorial" di atas untuk mengulang tur ini.', placement: 'bottom' },
];

export function LandingView({ onStart, tourOpen, onTourClose }: LandingViewProps) {
  const [open, setOpen] = useState<number[]>([]);

  return (
    <div className="stack-xl landing">
      <section className="hero">
        <div className="hero-copy">
          <Reveal>
            <span className="pill">
              <span className="pill-dot" aria-hidden="true" />
              Deteksi dini ADHD dewasa · 18 tahun ke atas
            </span>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="display">
              Cek pola fokusmu <span className="neon-text">sekilas</span>, sebelum makin berat
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="lead">Kuesioner resmi, tiga tes singkat, dan kamera yang bekerja di perangkatmu.</p>
          </Reveal>
          <Reveal delay={240} className="row" id="tour-start">
            <button type="button" className="btn btn-primary btn-lg btn-glow" onClick={onStart}>
              Mulai deteksi dini <ArrowRight size={18} aria-hidden="true" />
            </button>
            <a className="btn btn-outline btn-lg" href="#tour-signs">Kenali tandanya</a>
          </Reveal>
        </div>
        <div className="hero-visual">
          <HypnoRings />
          <Mascot size={340} interactive message="Hai, aku Kilo! Aku temani kamu sampai selesai." bubbleSide="top" />
        </div>
      </section>

      <section className="narrative" aria-label="Kenapa Kilas">
        <Reveal as="p" className="narrative-line">Sulit fokus <span className="neon-text">bukan berarti malas.</span></Reveal>
        <Reveal as="p" className="narrative-line">Bisa jadi otakmu bekerja <span className="neon-text">dengan cara berbeda.</span></Reveal>
        <Reveal as="p" className="narrative-line">Kilas membantumu <span className="neon-text">melihat polanya, lebih awal.</span></Reveal>
      </section>

      <section id="tour-signs" className="stack-md">
        <Reveal className="section-head">
          <span className="eyebrow">Kenali tandanya</span>
          <h2 className="h2">Pernah merasa seperti ini?</h2>
        </Reveal>
        <div className="signs">
          {SIGNS.map((s, i) => {
            const on = open.includes(i);
            return (
              <Reveal key={s.title} delay={(i % 2) * 90}>
                <button
                  type="button"
                  className={`sign ${on ? 'on' : ''}`}
                  aria-expanded={on}
                  onClick={() => setOpen((o) => (on ? o.filter((x) => x !== i) : [...o, i]))}
                >
                  <span className="sign-art"><SignArt kind={i} /></span>
                  <span className="sign-text">
                    <strong>{s.title}</strong>
                    <span className="sign-more">{s.text}</span>
                  </span>
                  <ChevronDown className="sign-chev" size={20} aria-hidden="true" />
                </button>
              </Reveal>
            );
          })}
        </div>
        {open.length >= 3 && (
          <div className="nudge">
            <Mascot size={88} mood="cheer" />
            <p>{open.length} tanda terasa akrab? Coba cek sekarang.</p>
            <button type="button" className="btn btn-accent" onClick={onStart}>Mulai</button>
          </div>
        )}
      </section>

      <section id="tour-profiles" className="stack-md">
        <Reveal className="section-head center-head">
          <span className="eyebrow">6 profil fokus</span>
          <h2 className="h2">Kamu yang mana?</h2>
        </Reveal>
        <div className="profile-row">
          {PROFILE_ORDER.map((k, i) => (
            <Reveal key={k} delay={i * 80} className="profile-chip">
              <img src={PROFILES[k].image} alt="" />
              <span>{PROFILES[k].name}</span>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="tour-steps" className="stack-md">
        <Reveal className="section-head">
          <span className="eyebrow">Cara kerja</span>
          <h2 className="h2">Empat langkah, satu per satu</h2>
        </Reveal>
        <ol className="timeline">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 90} className="card timeline-item">
              <span className="timeline-icon"><s.icon size={22} aria-hidden="true" /></span>
              <span className="eyebrow">Langkah {i + 1}</span>
              <h3 className="h3">{s.title}</h3>
              <p className="muted">{s.text}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      <Reveal as="section" className="band">
        <HypnoRings className="hypno-band" />
        <div className="band-copy stack-sm">
          <h2 className="h2">Videomu tidak pernah meninggalkan perangkat</h2>
          <p>Kamera diproses di browser, lalu dimatikan begitu tes selesai.</p>
          <button type="button" className="btn btn-accent btn-lg self-start" onClick={onStart}>
            Mulai sekarang <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </Reveal>

      <footer className="footer muted small">
        <span>Kilas · prototipe Hackvidia, Arkavidia 11.0</span>
        <span>Deteksi dini, bukan diagnosis medis</span>
      </footer>

      <Tour steps={TOUR} open={tourOpen} onClose={onTourClose} />
    </div>
  );
}

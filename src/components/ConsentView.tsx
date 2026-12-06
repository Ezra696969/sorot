import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { llmEnabled } from '../utils/llm';
import { Mascot } from './Mascot';

interface ConsentViewProps {
  onAgree: () => void;
}

const STATEMENTS = [
  'Saya berusia 18 tahun ke atas.',
  'Saya paham hasil Kilas adalah skrining awal, bukan diagnosis.',
  'Saya setuju kamera diaktifkan selama kalibrasi dan tes. Video diproses di perangkat dan tidak disimpan.',
];

export function ConsentView({ onAgree }: ConsentViewProps) {
  const [checked, setChecked] = useState([false, false, false]);
  const all = checked.every(Boolean);

  return (
    <div className="split split-top">
      <div className="stack-md">
        <h1 className="h1">Sebelum mulai, ini yang perlu kamu tahu</h1>
        <p className="lead">Tes ini butuh kamera aktif sampai tes selesai. Baca rincian data di samping, lalu centang ketiga pernyataan.</p>
        <div className="notice">
          <AlertCircle size={20} aria-hidden="true" />
          <p>Hasil Kilas tidak bisa dipakai sebagai diagnosis, surat keterangan, atau dasar minum obat.</p>
        </div>
        <div className="card stack-md">
          {STATEMENTS.map((s, i) => (
            <label key={s} className="check">
              <input
                type="checkbox"
                checked={checked[i]}
                onChange={() => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
              />
              <span>{s}</span>
            </label>
          ))}
          <button type="button" className="btn btn-primary btn-lg self-start" disabled={!all} onClick={onAgree}>
            {all ? 'Setuju & lanjut ke kalibrasi' : 'Centang ketiganya untuk lanjut'}
          </button>
        </div>
      </div>

      <aside className="stack-md">
        <Mascot size={150} bubbleSide="right" message={all ? 'Siap! Ayo kalibrasi kamera.' : 'Tenang, videomu nggak disimpan. Baca dulu ya.'} mood={all ? 'cheer' : 'idle'} />
        <div className="card stack-md">
        <h2 className="h3">Data yang dipakai</h2>
        <dl className="data-list">
          <dt>Dari kamera</dt>
          <dd>Titik-titik wajah (landmark) untuk menghitung arah pandang, gerak kepala, dan kedipan. Videonya tidak disimpan.</dd>
          <dt>Dari tes</dt>
          <dd>Waktu reaksi, respons terlewat, dan respons pada stimulus pengecoh.</dd>
          <dt>Dari wawancara</dt>
          <dd>
            {llmEnabled
              ? 'Jawabanmu dikirim ke layanan AI (Gemini) hanya untuk ditafsirkan dan diringkas. Jangan tulis nama atau nomor identitas.'
              : 'Jawabanmu diproses di perangkat ini.'}
          </dd>
          <dt>Penyimpanan</dt>
          <dd>Ringkasan hasil disimpan di perangkatmu dan bisa dihapus dari halaman laporan.</dd>
        </dl>
        </div>
      </aside>
    </div>
  );
}

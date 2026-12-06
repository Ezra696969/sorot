import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { QUESTIONS as QS, guessOption, mentionsSelfHarm } from '../data/triage';
import { ASRS_ATTRIBUTION, ASRS_INSTRUCTION, PHQ_ATTRIBUTION, PHQ_GAD_INSTRUCTION, missingOfficialText, provisionalText } from '../data/officialItems';
import { interpretAnswer, llmEnabled } from '../utils/llm';
import { MascotAvatar } from './Mascot';
import type { Question, TriageAnswer } from '../types/sorot';

interface TriageChatViewProps {
  onComplete: (answers: TriageAnswer[]) => void;
}

interface Msg {
  from: 'bot' | 'user';
  text: string;
  tone?: 'safety' | 'official' | 'section';
  tag?: string;
}

const TAG: Record<Question['instrument'], string> = {
  asrs: 'ASRS v1.1 · resmi',
  phq2: 'PHQ-2 · resmi',
  gad2: 'GAD-2 · resmi',
  konteks: 'Konteks',
};

function sectionIntro(q: Question): Msg | null {
  if (q.instrument === 'asrs')
    return {
      from: 'bot',
      tone: 'section',
      text: ASRS_INSTRUCTION || 'Bagian 1: ASRS v1.1 Screener. Pilih jawaban yang paling menggambarkan perasaan dan perilakumu selama 6 bulan terakhir.',
    };
  if (q.id === 'ctx_onset')
    return { from: 'bot', tone: 'section', text: 'Bagian 2: dua pertanyaan konteks untuk melihat riwayat dan dampaknya.' };
  if (q.instrument === 'phq2')
    return {
      from: 'bot',
      tone: 'section',
      text: PHQ_GAD_INSTRUCTION || 'Bagian 3: selama 2 minggu terakhir, seberapa sering kamu terganggu oleh masalah berikut?',
    };
  return null;
}

const questionMsg = (q: Question): Msg => ({
  from: 'bot',
  tone: q.official ? 'official' : undefined,
  tag: TAG[q.instrument],
  text: q.text || `[Teks resmi ${q.id} belum diisi — tempel di src/data/officialItems.ts]`,
});

function openingFor(i: number): Msg[] {
  const q = QS[i];
  const prev = QS[i - 1];
  const intro = !prev || prev.instrument !== q.instrument || q.id === 'ctx_onset' ? sectionIntro(q) : null;
  return intro ? [intro, questionMsg(q)] : [questionMsg(q)];
}

export function TriageChatView({ onComplete }: TriageChatViewProps) {
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    { from: 'bot', text: 'Tesnya selesai, makasih ya. Sekarang beberapa pertanyaan singkat. Bagian bertanda "resmi" memakai kuesioner standar, jadi jawab dengan pilihan yang tersedia.' },
    ...openingFor(0),
  ]);
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState<TriageAnswer[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<{ value: number; freeText: string } | null>(null);
  const [multiSel, setMultiSel] = useState<string[]>([]);
  const [thinking, setThinking] = useState(false);
  const [done, setDone] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const missing = missingOfficialText();
  const provisional = provisionalText();

  const q = QS[qi];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, pending, thinking]);

  const push = (...m: Msg[]) => setMsgs((prev) => [...prev, ...m]);

  const record = (answer: TriageAnswer, userText?: string) => {
    setAnswers((prev) => [...prev.filter((a) => a.questionId !== answer.questionId), answer]);
    setPending(null);
    setMultiSel([]);
    const extra: Msg[] = userText ? [{ from: 'user', text: userText }] : [];
    if (qi + 1 < QS.length) {
      push(...extra, ...openingFor(qi + 1));
      setQi(qi + 1);
    } else {
      push(...extra, { from: 'bot', text: 'Makasih sudah menjawab. Laporanmu siap dilihat.' });
      setDone(true);
    }
  };

  const base = { questionId: q.id, instrument: q.instrument, domain: q.domain };

  const pickOption = (value: number) => {
    const opt = q.options.find((o) => o.value === value)!;
    record({ ...base, value, labels: [opt.label], freeText: pending?.freeText }, pending ? undefined : opt.label);
  };

  const submitMulti = (none: boolean) => {
    const labels = none ? [] : multiSel;
    record({ ...base, value: labels.length, labels }, none ? 'Tidak terlalu berdampak' : labels.join(', '));
  };

  const sendFreeText = async () => {
    const text = draft.trim();
    if (!text || thinking) return;
    setDraft('');
    push({ from: 'user', text });

    if (mentionsSelfHarm(text)) {
      push({
        from: 'bot',
        tone: 'safety',
        text: 'Makasih sudah jujur. Kalau kamu sedang terpikir menyakiti diri, tolong jangan hadapi sendirian: hubungi orang terdekat sekarang, atau layanan darurat 119. Psikolog atau psikiater juga bisa membantu. Wawancara bisa dilanjutkan kapan pun kamu siap.',
      });
      return;
    }

    setThinking(true);
    let value: number | null = null;
    let reply = '';
    if (llmEnabled) {
      const r = await interpretAnswer(q.text, q.options, text);
      if (r) {
        value = r.value;
        reply = r.reply;
      }
    }
    if (value === null) value = guessOption(q.id, text);
    setThinking(false);

    if (value === null) {
      push({ from: 'bot', text: 'Aku belum yakin menangkapnya. Pilih yang paling mendekati, ya:' });
      setPending({ value: -1, freeText: text });
      return;
    }
    const label = q.options.find((o) => o.value === value)?.label ?? '';
    push({ from: 'bot', text: `${reply ? reply + ' ' : ''}Aku catat: “${label}”. Kalau kurang pas, pilih yang lebih sesuai.` });
    setPending({ value, freeText: text });
  };

  return (
    <div className="split split-top chat-layout">
      <section className="card chat" aria-live="polite">
        <div className="chat-log">
          {msgs.map((m, i) => (
            <div key={i} className={`msg ${m.from} ${m.tone ?? ''}`}>
              {m.from === 'bot' && m.tone !== 'section' && <MascotAvatar />}
              <div className="stack-xs">
                {m.tag && <span className="msg-tag">{m.tag}</span>}
                <p>{m.text}</p>
              </div>
            </div>
          ))}
          {thinking && (
            <div className="msg bot">
              <MascotAvatar />
              <p><Loader2 size={16} className="spin" aria-label="Memproses" /></p>
            </div>
          )}

          {!done && !thinking && (
            <div className="chat-options">
              {q.multi ? (
                <>
                  {q.options.map((o) => {
                    const on = multiSel.includes(o.label);
                    return (
                      <button key={o.label} type="button" aria-pressed={on} className={`chip ${on ? 'chip-on' : ''}`}
                        onClick={() => setMultiSel((s) => (on ? s.filter((x) => x !== o.label) : [...s, o.label]))}>
                        {o.label}
                      </button>
                    );
                  })}
                  <button type="button" className="chip" onClick={() => submitMulti(true)}>Tidak terlalu berdampak</button>
                  <button type="button" className="btn btn-primary" disabled={multiSel.length === 0} onClick={() => submitMulti(false)}>Lanjut</button>
                </>
              ) : (
                <>
                  {q.options.map((o) => (
                    <button key={o.label} type="button" aria-pressed={pending?.value === o.value}
                      className={`chip ${pending?.value === o.value ? 'chip-on' : ''}`} onClick={() => pickOption(o.value)}>
                      {o.label}
                    </button>
                  ))}
                  {pending && pending.value >= 0 && (
                    <button type="button" className="btn btn-primary" onClick={() => pickOption(pending.value)}>Benar, lanjut</button>
                  )}
                </>
              )}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {done ? (
          <button type="button" className="btn btn-primary btn-lg self-start" onClick={() => onComplete(answers)}>
            Lihat laporan <ArrowRight size={18} aria-hidden="true" />
          </button>
        ) : q.allowFreeText ? (
          <form className="composer" onSubmit={(e) => { e.preventDefault(); sendFreeText(); }}>
            <label htmlFor="jawab" className="sr-only">Tulis jawabanmu</label>
            <input id="jawab" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Atau ceritakan dengan kata-katamu sendiri…" autoComplete="off" />
            <button type="submit" className="icon-btn" aria-label="Kirim" disabled={!draft.trim() || thinking}>
              <ArrowRight size={20} aria-hidden="true" />
            </button>
          </form>
        ) : (
          <p className="muted small">Item resmi dijawab dengan pilihan yang tersedia supaya skornya tetap valid.</p>
        )}
      </section>

      <aside className="stack-md">
        <div className="card stack-sm">
          <h2 className="h3">Progres</h2>
          <div className="row-between small"><span>Pertanyaan</span><strong>{answers.length} / {QS.length}</strong></div>
          <div className="bar"><div style={{ width: `${(answers.length / QS.length) * 100}%` }} /></div>
          <p className="muted small">
            {llmEnabled
              ? 'AI (Gemini) hanya menafsirkan jawaban bebas di pertanyaan konteks. Item resmi dan skor tidak disentuh AI.'
              : 'Jawaban bebas di pertanyaan konteks ditafsirkan dengan kata kunci, lalu kamu konfirmasi.'}
          </p>
        </div>
        {provisional.length > 0 && (
          <div className="notice small">
            <p>{provisional.length} pertanyaan memakai terjemahan tim (sementara). Untuk versi final, ganti dengan teks resmi tervalidasi.</p>
          </div>
        )}
        {missing.length > 0 && (
          <div className="notice notice-error small">
            <p>{missing.length} teks item PHQ-2/GAD-2 belum diisi. Tempel teks resmi di <code>src/data/officialItems.ts</code>.</p>
          </div>
        )}
        <div className="notice small">
          <p>Kalau kamu sedang merasa ingin menyakiti diri, hubungi orang terdekat atau layanan darurat 119.</p>
        </div>
        <p className="muted tiny">{ASRS_ATTRIBUTION} {PHQ_ATTRIBUTION}</p>
      </aside>
    </div>
  );
}

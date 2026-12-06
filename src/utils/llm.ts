// Integrasi LLM opsional (Gemini API). Tanpa API key, aplikasi tetap jalan
// dengan fallback berbasis aturan.
//
// Peran LLM dibatasi dua hal:
// 1. Menafsirkan jawaban bebas user menjadi salah satu opsi (user tetap bisa koreksi).
// 2. Menulis narasi laporan dari angka yang SUDAH dihitung kode.
// LLM tidak pernah menghitung skor dan tidak boleh mendiagnosis.
//
// Catatan: key di VITE_ terbawa ke browser. Cukup untuk demo lomba; untuk produksi
// panggil lewat backend/proxy.

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
const MODEL = (import.meta.env.VITE_GEMINI_MODEL as string | undefined) ?? 'gemini-2.5-flash';

export const llmEnabled = Boolean(API_KEY);

const SYSTEM = `Kamu adalah asisten wawancara skrining Kilas, berbahasa Indonesia santai dan hangat.
Aturan mutlak:
- Jangan pernah mendiagnosis atau menyebut pengguna "punya ADHD".
- Jangan memberi saran obat.
- Jawab singkat (maksimal 2 kalimat untuk balasan chat).
- Ikuti format JSON yang diminta, tanpa teks lain.`;

async function callGemini(prompt: string): Promise<string | null> {
  if (!API_KEY) return null;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3, responseMimeType: 'application/json' },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
  } catch {
    return null;
  }
}

export async function interpretAnswer(
  question: string,
  options: { label: string; value: number }[],
  userText: string
): Promise<{ value: number; reply: string } | null> {
  const prompt = `Pertanyaan: "${question}"
Opsi (value: label): ${options.map((o) => `${o.value}: ${o.label}`).join('; ')}
Jawaban bebas pengguna: """${userText.slice(0, 600)}"""

Pilih opsi yang paling sesuai dengan jawaban pengguna. Jika jawaban tidak menjawab pertanyaan, value = -1.
Balas JSON: {"value": <angka>, "reply": "<tanggapan empatik singkat yang merangkum jawabannya, tanpa menilai>"}`;
  const raw = await callGemini(prompt);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const value = Number(parsed.value);
    if (!options.some((o) => o.value === value)) return null;
    return { value, reply: String(parsed.reply ?? '') };
  } catch {
    return null;
  }
}

export async function writeNarrative(facts: object): Promise<string | null> {
  const prompt = `Berikut hasil skrining yang SUDAH dihitung sistem (jangan ubah angka atau tingkatnya):
${JSON.stringify(facts)}

Tulis 3-4 kalimat untuk pengguna: pola apa yang paling menonjol, sebut menit atau indikator spesifik bila ada,
sebut faktor yang bisa memengaruhi (tidur/stres) bila relevan, dan tutup dengan pengingat bahwa ini bukan diagnosis
serta langkah berikutnya. Balas JSON: {"narrative": "<teks>"}`;
  const raw = await callGemini(prompt);
  if (!raw) return null;
  try {
    const text = String(JSON.parse(raw).narrative ?? '').trim();
    return text.length > 20 ? text : null;
  } catch {
    return null;
  }
}

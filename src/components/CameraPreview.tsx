import { useEffect, useRef } from 'react';

interface CameraPreviewProps {
  stream: MediaStream | null;
  className?: string;
}

// Menampilkan stream kamera yang sama dengan yang dianalisis MediaPipe.
// Video hanya ditampilkan di layar, tidak direkam dan tidak dikirim ke mana pun.
export function CameraPreview({ stream, className }: CameraPreviewProps) {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    if (stream) el.play().catch(() => undefined);
  }, [stream]);

  return <video ref={ref} className={className} muted playsInline aria-label="Pratinjau kamera" />;
}

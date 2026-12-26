'use client';
import { parseEntryCode } from '@venue/shared';
import { useRouter } from 'next/navigation';
import { frameLoop, QRCanvas, rearCamera, type QRCamera } from 'qr/dom.js';
import { useEffect, useRef, useState } from 'react';

/** Camera scanner: opens the reservation as soon as an entry code is recognised. */
export function Scanner() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!active || !video.current) return;
    const player = video.current;
    let done = false;
    let camera: QRCamera | undefined;
    let stopLoop: (() => void) | undefined;
    const stop = () => { done = true; stopLoop?.(); camera?.stop(); };

    void (async () => {
      try {
        const opened = await rearCamera(player);
        if (done) { opened.stop(); return; }
        camera = opened;
      } catch {
        // Permission denied, no camera, or the page is not served over HTTPS.
        if (!done) { setActive(false); setMessage('The camera is not available. Allow camera access, or enter the code below.'); }
        return;
      }
      const canvas = new QRCanvas();
      let reading = false;
      stopLoop = frameLoop(async () => {
        if (reading || done) return;
        reading = true;
        try {
          const text = await camera!.readFrame(canvas);
          if (done || typeof text !== 'string') return;
          const reference = parseEntryCode(text);
          if (!reference) { setMessage('This is not a reservation code.'); return; }
          stop();
          setActive(false);
          router.push(`/merchant/check-in?code=${reference}`);
        } catch {
          // Frame not ready or unreadable: the next frame retries.
        } finally {
          reading = false;
        }
      });
    })();
    return stop;
  }, [active, router]);

  return (
    <div className="card stack">
      {active ? <video ref={video} muted playsInline autoPlay aria-label="Camera preview" style={{ width: '100%', maxWidth: 420, borderRadius: 12, background: '#000' }} /> : null}
      {message ? <p className="error" role="alert">{message}</p> : null}
      <div>
        <button type="button" className={active ? 'btn secondary' : 'btn'} onClick={() => { setMessage(null); setActive(!active); }}>
          {active ? 'Stop camera' : 'Scan with camera'}
        </button>
      </div>
    </div>
  );
}

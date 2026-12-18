'use client';
import { Button } from '@ui-sdk/react/button';
import { useState, useRef, useEffect } from 'react';
import 'leaflet/dist/leaflet.css';
export function CopyAddress({ address, id }: { address: string; id: boolean }) {
  const [status, setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setStatus(id ? 'Tersalin' : 'Copied');
    } catch {
      setStatus(
        id
          ? 'Pilih dan salin alamat di atas'
          : 'Select and copy the address above',
      );
    }
  }
  return (
    <Button
      className="tw-copy-inline-btn"
      type="button"
      aria-live="polite"
      onClick={copy}>
      {status || (id ? 'Salin alamat' : 'Copy address')}
    </Button>
  );
}

type Pin = { lat: number; lng: number; name: string; address: string };
function createMap(
  L: typeof import('leaflet'),
  canvas: HTMLDivElement,
  { lat, lng, name, address }: Pin,
) {
  const map = L.map(canvas, { scrollWheelZoom: false }).setView([lat, lng], 16);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">OpenStreetMap contributors</a>',
  }).addTo(map);
  const popup = document.createElement('div');
  popup.textContent = [name, address].filter(Boolean).join(' · ');
  const icon = L.divIcon({
    className: 'tw-map-pin-wrapper',
    html: '<span class="tw-map-pin"></span>',
    iconSize: [20, 20],
  });
  L.marker([lat, lng], { icon, title: name, alt: name })
    .addTo(map)
    .bindPopup(popup);
  const observer = new ResizeObserver(() =>
    map.invalidateSize({ animate: false }),
  );
  observer.observe(canvas);
  return () => {
    observer.disconnect();
    map.remove();
  };
}
export function VenueMap({ lat, lng, name, address }: Pin) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    let disposed = false;
    let remove: (() => void) | undefined;
    void import('leaflet')
      .then((L) => {
        if (canvas && !disposed)
          remove = createMap(L, canvas, { lat, lng, name, address });
      })
      .catch(() => {
        if (canvas && !disposed) canvas.hidden = true;
      });
    return () => {
      disposed = true;
      remove?.();
    };
  }, [lat, lng, name, address]);
  return (
    <div className="tw-occasion-venue-map">
      <div className="tw-venue-map">
        <div ref={ref} className="tw-venue-map-canvas" aria-label={name} />
      </div>
    </div>
  );
}

'use client';

import { useRef, useEffect } from 'react';
import 'leaflet/dist/leaflet.css';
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

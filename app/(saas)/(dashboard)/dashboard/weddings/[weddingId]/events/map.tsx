import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { coordinates } from '@/lib/events/schema';

export default function VenueMap({
  value,
  onChange,
}: {
  value: string;
  onChange: (s: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  useEffect(() => {
    const instance = L.map(container.current!, {
      zoomAnimation: false,
      fadeAnimation: false,
    }).setView([-6.2, 106.8], 11);
    map.current = instance;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(instance);
    instance.on('click', (e) => onChange(point(e.latlng)));
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(container.current!);
    return () => {
      observer.disconnect();
      instance.remove();
    };
  }, [onChange]);
  useEffect(() => {
    const result = coordinates.safeParse(value);
    if (!result.success || result.data.venue_lat === null) return;
    const pos = L.latLng(result.data.venue_lat, result.data.venue_lng!);
    const instance = map.current!;
    instance.setView(pos, Math.max(instance.getZoom(), 15), { animate: false });
    const marker = L.marker(pos, {
      draggable: true,
      title: 'Venue pin',
      icon: L.divIcon({
        className:
          'rounded-full border-4 border-background bg-primary shadow-lg',
        iconSize: [24, 24],
      }),
    }).addTo(instance);
    marker.on('dragend', () => onChange(point(marker.getLatLng())));
    return () => {
      marker.remove();
    };
  }, [value, onChange]);
  return (
    <div
      className="isolate h-64 w-full"
      ref={container}
      aria-label="Venue map"
    />
  );
}
function point(pos: L.LatLng) {
  return pos.lat.toFixed(6) + ', ' + pos.wrap().lng.toFixed(6);
}

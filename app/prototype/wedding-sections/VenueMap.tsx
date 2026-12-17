"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";

interface VenueMapProps {
  lat: number;
  lng: number;
  venueName: string;
  venueAddress: string;
  mapsUrl: string;
}

export function VenueMap({
  lat,
  lng,
  venueName,
  venueAddress,
  mapsUrl,
}: VenueMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let disposed = false;
    let mapInstance: import("leaflet").Map | null = null;
    let observer: ResizeObserver | null = null;

    void (async () => {
      const L = await import("leaflet");
      if (disposed || !el) return;

      const map = L.map(el, {
        center: [lat, lng],
        zoom: 15,
        scrollWheelZoom: false,
        attributionControl: true,
        zoomControl: true,
      });

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: "tw-map-pin-wrapper",
        html: '<span class="tw-map-pin" aria-hidden="true"></span>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      L.marker([lat, lng], { icon: pinIcon })
        .addTo(map)
        .bindPopup(
          `<strong>${venueName}</strong><br/><span style="font-size:12px">${venueAddress}</span>`
        );

      mapInstance = map;

      // Invalidate map tiles when hidden TabsPanel reveals this tab
      observer = new ResizeObserver(() => {
        if (el.offsetWidth > 0 && el.offsetHeight > 0) {
          map.invalidateSize({ animate: false });
        }
      });
      observer.observe(el);
    })();

    return () => {
      disposed = true;
      observer?.disconnect();
      mapInstance?.remove();
    };
  }, [lat, lng, venueName, venueAddress]);

  return (
    <div className="tw-venue-map">
      <div
        ref={containerRef}
        className="tw-venue-map-canvas"
        role="region"
        aria-label={`Interactive map for ${venueName}`}
      />
      <div className="tw-venue-map-bar">
        <span className="tw-venue-map-caption">
          <MapPin className="tw-icon-xs" aria-hidden="true" />
          <span>{venueName}</span>
        </span>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noreferrer"
          className="tw-venue-map-ext"
        >
          <span>Directions</span>
          <ExternalLink className="tw-icon-xs" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

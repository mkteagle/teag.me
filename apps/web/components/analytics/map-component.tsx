"use client";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Location } from "@/types/analytics";

export default function MapComponent({ locations }: { locations: Location[] }) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const mapped = locations.filter(p => p.lat != null && p.lng != null).length;

  useEffect(() => {
    if (!container.current) return;
    const request = new AbortController();
    setFailed(false);
    const map = L.map(container.current, {
      minZoom: 1, maxZoom: 8, zoomSnap: 0.25, scrollWheelZoom: false,
      maxBounds: [[-86, -180], [86, 180]],
    });
    map.fitBounds([[-56, -180], [75, 180]]);
    map.attributionControl.addAttribution(
      '<a href="https://www.naturalearthdata.com/">Natural Earth</a> · City data adapted from <a href="https://www.geonames.org/">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)'
    );
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container.current);
    const land = map.createPane("countries");
    land.style.zIndex = "350";
    fetch("/countries-50m.json", { signal: request.signal })
      .then(response => {
        if (!response.ok) throw new Error("Map unavailable");
        return response.json();
      })
      .then(data => {
        if (request.signal.aborted) return;
        L.geoJSON(data, {
          pane: "countries",
          style: { color: "#fffdf6", weight: 1, fillColor: "#bed0be", fillOpacity: 1 },
          onEachFeature: (feature, layer) => {
            if (feature.properties.name) layer.bindTooltip(feature.properties.name);
            else (layer as L.Path).setStyle({ color: "#90ab99", weight: 0.7, fill: false });
          },
        }).addTo(map);
      })
      .catch(() => { if (!request.signal.aborted) setFailed(true); });

    const bounds = L.latLngBounds([]);
    for (const place of locations) {
      if (place.lat == null || place.lng == null) continue;
      const point = L.latLng(place.lat, place.lng);
      bounds.extend(point);
      const label = document.createElement("span");
      label.textContent = [place.city, place.region, place.country].filter(Boolean).join(", ")
        + " · " + place.count + (place.count === 1 ? " scan" : " scans");
      L.circleMarker(point, {
        radius: Math.min(20, 6 + Math.log2(place.count) * 2),
        color: "#fff", weight: 2, fillColor: "#1858bf", fillOpacity: 0.85,
      }).addTo(map).bindPopup(label);
    }
    if (bounds.isValid()) map.fitBounds(bounds, { maxZoom: 5, padding: [40, 40] });
    return () => {
      request.abort();
      observer.disconnect();
      map.remove();
    };
  }, [locations]);

  return (
    <>
      <div ref={container} role="region" aria-label="Approximate scan locations"
        className="isolate h-[500px] w-full rounded-lg" style={{ background: "#e4eff5" }} />
      <p className="mt-2 text-sm text-muted-foreground" role="status">
        {failed ? "Map boundaries couldn’t load. Refresh to retry." :
          !locations.length ? "No scan locations recorded yet." :
          `Showing ${mapped} of ${locations.length} approximate locations. Only cities with a unique match are plotted.`}
      </p>
    </>
  );
}

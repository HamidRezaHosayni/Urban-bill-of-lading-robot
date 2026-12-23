'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet-draw';
import 'leaflet/dist/leaflet.css';
import 'leaflet-draw/dist/leaflet.draw.css';
import { MapPin, Trash2, Info } from 'lucide-react';

export interface Coordinate {
  lat: number;
  lng: number;
}

interface LocationPickerProps {
  value: Coordinate[];
  onChange: (coords: Coordinate[]) => void;
  label: string;
  center?: [number, number];
  zoom?: number;
  error?: string;
  hint?: string;
}

export default function LocationPicker({
  value,
  onChange,
  label,
  center = [35.6892, 51.389],
  zoom = 13,
  error,
  hint = 'روی نقشه کلیک کنید تا یک نقطه ثبت شود. برای انتخاب محدوده، از ابزارهای سمت چپ نقشه (مربع یا چندضلعی) استفاده کنید.',
}: LocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const drawnItemsRef = useRef<L.FeatureGroup | null>(null);
  const tempMarkerRef = useRef<L.Marker | null>(null); // ← marker موقت
  const [pointCount, setPointCount] = useState(value.length);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // ساخت نقشه
    const map = L.map(mapContainerRef.current).setView(center, zoom);
    mapInstanceRef.current = map;

    // لایه OpenStreetMap
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // گروه لایه‌های رسم‌شده
    const drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);
    drawnItemsRef.current = drawnItems;

    // کنترل رسم
    const drawControl = new (L as any).Control.Draw({
      position: 'topleft',
      draw: {
        polygon: {
          allowIntersection: false,
          shapeOptions: { color: '#3b82f6', weight: 3 },
          showArea: true,
        },
        rectangle: {
          shapeOptions: { color: '#06b6d4', weight: 3 },
        },
        circle: false,
        marker: true,
        polyline: false,
        circlemarker: false,
      },
      edit: {
        featureGroup: drawnItems,
        remove: true,
      },
    });
    map.addControl(drawControl);

    // استخراج مختصات از لایه رسم‌شده
    const extractCoords = (layer: L.Layer) => {
      let coords: Coordinate[] = [];

      if (layer instanceof L.Marker) {
        const ll = layer.getLatLng();
        coords = [{ lat: ll.lat, lng: ll.lng }];
      } else if ((layer as any) instanceof (L as any).Rectangle) {
        const bounds = (layer as L.Rectangle).getBounds();
        coords = [
          { lat: bounds.getNorth(), lng: bounds.getWest() },
          { lat: bounds.getNorth(), lng: bounds.getEast() },
          { lat: bounds.getSouth(), lng: bounds.getEast() },
          { lat: bounds.getSouth(), lng: bounds.getWest() },
        ];
      } else if (layer instanceof L.Polygon) {
        const latlngs = (layer.getLatLngs()[0] as L.LatLng[]) || [];
        coords = latlngs.map((ll) => ({ lat: ll.lat, lng: ll.lng }));
      }

      setPointCount(coords.length);
      onChange(coords);
    };

    // رویداد رسم جدید
    map.on((L as any).Draw.Event.CREATED, (e: any) => {
      // پاک کردن marker موقت
      if (tempMarkerRef.current) {
        tempMarkerRef.current.remove();
        tempMarkerRef.current = null;
      }

      drawnItems.clearLayers();
      drawnItems.addLayer(e.layer);
      extractCoords(e.layer);
    });

    // رویداد ویرایش
    map.on((L as any).Draw.Event.EDITED, (e: any) => {
      e.layers.eachLayer((layer: L.Layer) => extractCoords(layer));
    });

    // رویداد حذف
    map.on((L as any).Draw.Event.DELETED, () => {
      setPointCount(0);
      onChange([]);
    });

    // ترسیم اولیه اگر مقدار از قبل وجود داشت
    if (value.length > 0 && !drawnItems.getLayers().length) {
      const bounds = L.latLngBounds(value.map((c) => L.latLng(c.lat, c.lng)));
      if (value.length === 1) {
        L.marker(value[0]).addTo(drawnItems);
      } else {
        L.polygon(value.map((c) => [c.lat, c.lng]), {
          color: '#3b82f6',
          weight: 3,
        }).addTo(drawnItems);
      }
      map.fitBounds(bounds, { padding: [40, 40] });
    }

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ← useEffect جدید برای حرکت نقشه و marker موقت
  useEffect(() => {
    if (!value || value.length === 0 || !mapInstanceRef.current) return;

    const lastPoint = value[value.length - 1];
    if (!lastPoint.lat || !lastPoint.lng) return;

    // پاک کردن marker موقت قبلی
    if (tempMarkerRef.current) {
      tempMarkerRef.current.remove();
      tempMarkerRef.current = null;
    }

    // فقط اگر لایه‌ای وجود ندارد، marker موقت اضافه کن
    if (drawnItemsRef.current && drawnItemsRef.current.getLayers().length === 0) {
      tempMarkerRef.current = L.marker([lastPoint.lat, lastPoint.lng]).addTo(mapInstanceRef.current);
      tempMarkerRef.current
        .bindPopup(`📍 ${lastPoint.lat.toFixed(4)}, ${lastPoint.lng.toFixed(4)}`)
        .openPopup();
    }

    // حرکت نقشه
    mapInstanceRef.current.setView([lastPoint.lat, lastPoint.lng], 14);

    setPointCount(value.length);
  }, [value]);

  const handleClear = () => {
    if (drawnItemsRef.current) {
      drawnItemsRef.current.clearLayers();
    }
    if (tempMarkerRef.current) {
      tempMarkerRef.current.remove();
      tempMarkerRef.current = null;
    }
    setPointCount(0);
    onChange([]);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          {label}
        </label>
        {pointCount > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            پاک کردن
          </button>
        )}
      </div>

      <div
        ref={mapContainerRef}
        className={`h-72 w-full rounded-xl border shadow-inner overflow-hidden ${
          error ? 'border-rose-500' : 'border-slate-200 dark:border-white/10'
        }`}
      />

      <div className="flex items-start gap-2 rounded-lg bg-blue-50 dark:bg-blue-950/30 p-2.5 border border-blue-200 dark:border-blue-500/30">
        <Info className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <p className="text-[11px] leading-5 text-blue-800 dark:text-blue-200">{hint}</p>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {pointCount > 0 ? (
          <>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              ✓ {pointCount} نقطه
            </span>{' '}
            ثبت شده است
          </>
        ) : (
          'هنوز نقطه‌ای انتخاب نشده'
        )}
      </p>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}
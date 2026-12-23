'use client';

import { useState, useEffect, useRef } from 'react';
import { Search, MapPin, Loader2 } from 'lucide-react';
import { api } from '@/services/api';
import { toast } from 'sonner';

interface CityResult {
  province: string;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
}

interface CityAutocompleteProps {
  label: string;
  value: string;
  onChange: (data: { cityName: string; address: string; coordinates: Array<{lat: number; lng: number}> }) => void;
  placeholder?: string;
}

export default function CityAutocomplete({ label, value, onChange, placeholder }: CityAutocompleteProps) {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<CityResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // بستن dropdown با کلیک بیرون
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  // همگام‌سازی input با مقدار فرم (مثلاً وقتی از سامانه استخراج می‌شود)
    useEffect(() => {
      setQuery(value || '');
    }, [value]);

  // جستجو با debounce
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (query.length < 2) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.post('/city/search', { query });
        if (res.data?.success) {
          setResults(res.data.data || []);
          setIsOpen(true);
          setSelectedIndex(-1);
        } else {
          setResults([]);
        }
      } catch (error) {
        console.error('City search error:', error);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  const handleSelect = (item: CityResult) => {
    const cityName = item.city;
    const address = item.address;
    const coordinates = item.lat && item.lng ? [{ lat: item.lat, lng: item.lng }] : [];

 // ← این خط را اضافه کنید
  if (coordinates.length === 0) {
    toast.error(`مختصات شهر ${cityName} یافت نشد!`);
  } else {
    toast.success(`مختصات: ${coordinates[0].lat}, ${coordinates[0].lng}`);
  }


    setQuery(cityName);
    setIsOpen(false);
    setResults([]);

    onChange({ cityName, address, coordinates });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && results[selectedIndex]) {
        handleSelect(results[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
        {label}
      </label>
      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setIsOpen(true)}
          placeholder={placeholder || 'نام شهر یا محله را تایپ کنید...'}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-10 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-slate-900 dark:text-white"
          dir="rtl"
        />
        {loading && (
          <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-slate-400" />
        )}
      </div>

      {isOpen && results.length > 0 && (
          <div className="absolute z-[9999] mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg dark:border-white/10 dark:bg-slate-900">          <div className="max-h-60 overflow-y-auto">
            {results.map((item, index) => (
              <button
                key={index}
                type="button"
                onClick={() => handleSelect(item)}
                className={`w-full px-3 py-2 text-right transition-colors ${
                  index === selectedIndex
                    ? 'bg-blue-50 dark:bg-blue-500/10'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-900 dark:text-white">
                      {item.city}
                      {item.province && item.province !== item.city && (
                        <span className="mr-1 text-xs text-slate-500">({item.province})</span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {item.address}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {isOpen && results.length === 0 && !loading && query.length >= 2 && (
      <div className="absolute z-[9999] mt-1 w-full rounded-lg border border-slate-200 bg-white p-3 text-center text-sm text-slate-500 shadow-lg dark:border-white/10 dark:bg-slate-900">          نتیجه‌ای یافت نشد
        </div>
      )}
    </div>
  );
}
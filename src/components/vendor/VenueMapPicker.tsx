import { useCallback, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Loader2, MapPin, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/** Default map center — Beirut (most events on the platform). */
const DEFAULT_CENTER: L.LatLngExpression = [33.8938, 35.5018];
const DEFAULT_ZOOM = 13;

const pinIcon = L.divIcon({
  className: "",
  html: `<span style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;margin-left:-16px;margin-top:-32px;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.45))"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="#AA2C1F" stroke="#F6F6D6" stroke-width="1.5"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3" fill="#F6F6D6"/></svg></span>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

export interface PlacePick {
  lat: string;
  lng: string;
  name?: string;
  address?: string;
}

interface PlaceResult {
  id: string;
  label: string;
  subtitle: string;
  lat: number;
  lng: number;
  name?: string;
  address?: string;
  rank?: number;
}

function parseCoord(raw: string): number | null {
  const n = Number(raw);
  return raw.trim() !== "" && Number.isFinite(n) ? n : null;
}

function countryLabel(code: string): string {
  const map: Record<string, string> = {
    LB: "Lebanon",
    AE: "United Arab Emirates",
    SA: "Saudi Arabia",
    QA: "Qatar",
    KW: "Kuwait",
    BH: "Bahrain",
    OM: "Oman",
    JO: "Jordan",
    EG: "Egypt",
  };
  return map[code.toUpperCase()] || code;
}

function formatNominatimAddress(addr?: Record<string, string>): string | undefined {
  if (!addr) return undefined;
  const city = addr.city || addr.town || addr.village || addr.suburb;
  const parts = [addr.road, addr.house_number, addr.neighbourhood, city, addr.state].filter(Boolean);
  return parts.length ? parts.join(", ") : undefined;
}

function poiNameFromAddress(addr?: Record<string, string>): string | undefined {
  if (!addr) return undefined;
  return (
    addr.amenity ||
    addr.shop ||
    addr.leisure ||
    addr.tourism ||
    addr.historic ||
    addr.office ||
    addr.building ||
    addr.public_transport
  );
}

function placeFromNominatim(row: {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
  class?: string;
  name?: string;
  address?: Record<string, string>;
}): PlaceResult | null {
  const lat = Number(row.lat);
  const lng = Number(row.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const name = row.name || poiNameFromAddress(row.address);
  const address = formatNominatimAddress(row.address);
  const subtitle = address || row.display_name.split(",").slice(1).join(",").trim();
  const adminish =
    row.class === "boundary" ||
    ["administrative", "city", "town", "village", "country", "state", "county"].includes(row.type ?? "");
  return {
    id: `n-${row.place_id}`,
    label: name || row.display_name.split(",")[0].trim(),
    subtitle,
    lat,
    lng,
    name,
    address,
    rank: adminish ? 8 : name ? 1 : 4,
  };
}

function placeFromPhoton(feature: {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | number | undefined>;
}): PlaceResult | null {
  const [lng, lat] = feature.geometry.coordinates;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const props = feature.properties;
  const name = props.name ? String(props.name) : undefined;
  const city = props.city || props.locality || props.district;
  const street = props.street
    ? [props.housenumber, props.street].filter(Boolean).join(" ")
    : undefined;
  const addressParts = [street, city, props.state, props.country].filter(Boolean).map(String);
  const address = addressParts.length ? addressParts.join(", ") : undefined;
  const osmKey = props.osm_key ? String(props.osm_key) : "";
  const osmValue = props.osm_value ? String(props.osm_value) : "";
  const poiish = ["amenity", "shop", "leisure", "tourism", "building", "office", "historic"].includes(osmKey);
  const typeHint = poiish && osmValue ? osmValue.replace(/_/g, " ") : undefined;
  const subtitle = address || typeHint;
  const osmId = props.osm_id ?? props.osm_type ?? Math.round(lat * 1e6);
  return {
    id: `p-${osmId}-${lat.toFixed(5)}`,
    label: name || street || String(city ?? "Place"),
    subtitle,
    lat,
    lng,
    name,
    address,
    rank: name && poiish ? 0 : name ? 2 : poiish ? 3 : 6,
  };
}

function mergePlaceResults(rows: PlaceResult[], limit = 8): PlaceResult[] {
  const seen = new Set<string>();
  const out: PlaceResult[] = [];
  for (const row of [...rows].sort((a, b) => (a.rank ?? 5) - (b.rank ?? 5))) {
    const key = `${row.lat.toFixed(4)}:${row.lng.toFixed(4)}:${row.label.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
    if (out.length >= limit) break;
  }
  return out;
}

async function searchPhoton(query: string, countryCode?: string): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const params = new URLSearchParams({
      q,
      limit: "10",
      lang: "en",
      lat: String(DEFAULT_CENTER[0]),
      lon: String(DEFAULT_CENTER[1]),
    });
    const res = await fetch(`https://photon.komoot.io/api/?${params}`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { features?: Parameters<typeof placeFromPhoton>[0][] };
    const cc = countryCode?.trim().toUpperCase();
    return (body.features ?? [])
      .filter((f) => !cc || String(f.properties.countrycode ?? "").toUpperCase() === cc)
      .map(placeFromPhoton)
      .filter((p): p is PlaceResult => p != null);
  } catch {
    return [];
  }
}

async function searchNominatim(query: string, countryCode?: string): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const params = new URLSearchParams({
      format: "json",
      limit: "8",
      q,
      addressdetails: "1",
      dedupe: "1",
    });
    if (countryCode?.trim()) params.set("countrycodes", countryCode.trim().toLowerCase());
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "TazakerOrgPanel/1.0 (venue map picker)",
      },
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Parameters<typeof placeFromNominatim>[0][];
    return rows.map(placeFromNominatim).filter((p): p is PlaceResult => p != null);
  } catch {
    return [];
  }
}

async function searchPlaces(query: string, countryCode?: string): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const [photon, nominatim] = await Promise.all([searchPhoton(q, countryCode), searchNominatim(q, countryCode)]);
  return mergePlaceResults([...photon, ...nominatim], 8);
}

async function geocodeAddress(query: string, countryCode?: string): Promise<{ lat: number; lng: number } | null> {
  const hits = await searchPlaces(query, countryCode);
  if (!hits.length) return null;
  return { lat: hits[0].lat, lng: hits[0].lng };
}

export function VenueMapPicker({
  lat,
  lng,
  venue,
  address,
  country,
  onChange,
  onPlaceSelect,
  className,
}: {
  lat: string;
  lng: string;
  venue: string;
  address: string;
  country: string;
  onChange: (coords: { lat: string; lng: string }) => void;
  onPlaceSelect?: (place: PlacePick) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const userMovedRef = useRef(false);
  const geocodeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [activeResult, setActiveResult] = useState(0);

  const prevVenueRef = useRef(venue);
  useEffect(() => {
    if (prevVenueRef.current !== venue) {
      userMovedRef.current = false;
      prevVenueRef.current = venue;
    }
  }, [venue]);

  const applyPlace = useCallback(
    (place: PlaceResult, fromUser = true) => {
      if (fromUser) userMovedRef.current = true;
      const map = mapRef.current;
      if (!map) return;
      const pos: L.LatLngExpression = [place.lat, place.lng];
      if (markerRef.current) {
        markerRef.current.setLatLng(pos);
      } else {
        markerRef.current = L.marker(pos, { icon: pinIcon, draggable: true }).addTo(map);
        markerRef.current.on("dragend", () => {
          const ll = markerRef.current?.getLatLng();
          if (!ll) return;
          userMovedRef.current = true;
          onChange({ lat: ll.lat.toFixed(6), lng: ll.lng.toFixed(6) });
        });
      }
      const coords = { lat: place.lat.toFixed(6), lng: place.lng.toFixed(6) };
      onChange(coords);
      onPlaceSelect?.({
        ...coords,
        name: place.name || place.label,
        address: place.address,
      });
      map.setView([place.lat, place.lng], 16, { animate: true });
    },
    [onChange, onPlaceSelect],
  );

  const setMarkerAt = useCallback(
    (latitude: number, longitude: number, fromUser = false) => {
      if (fromUser) userMovedRef.current = true;
      const map = mapRef.current;
      if (!map) return;
      const pos: L.LatLngExpression = [latitude, longitude];
      if (markerRef.current) {
        markerRef.current.setLatLng(pos);
      } else {
        markerRef.current = L.marker(pos, { icon: pinIcon, draggable: true }).addTo(map);
        markerRef.current.on("dragend", () => {
          const ll = markerRef.current?.getLatLng();
          if (!ll) return;
          userMovedRef.current = true;
          onChange({ lat: ll.lat.toFixed(6), lng: ll.lng.toFixed(6) });
        });
      }
      onChange({ lat: latitude.toFixed(6), lng: longitude.toFixed(6) });
    },
    [onChange],
  );

  const clearPin = useCallback(() => {
    userMovedRef.current = false;
    if (markerRef.current && mapRef.current) {
      mapRef.current.removeLayer(markerRef.current);
      markerRef.current = null;
    }
    onChange({ lat: "", lng: "" });
  }, [onChange]);

  const locateFromFields = useCallback(() => {
    const parts = [address, venue, country ? countryLabel(country) : ""].filter(Boolean);
    if (!parts.length) return;
    setGeocoding(true);
    void geocodeAddress(parts.join(", "), country)
      .then((hit) => {
        if (!hit) return;
        userMovedRef.current = false;
        setMarkerAt(hit.lat, hit.lng);
        mapRef.current?.setView([hit.lat, hit.lng], 16, { animate: true });
      })
      .finally(() => setGeocoding(false));
  }, [address, venue, country, setMarkerAt]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      scrollWheelZoom: true,
      attributionControl: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    map.on("click", (e) => {
      setMarkerAt(e.latlng.lat, e.latlng.lng, true);
    });

    mapRef.current = map;
    const parsedLat = parseCoord(lat);
    const parsedLng = parseCoord(lng);
    if (parsedLat != null && parsedLng != null) {
      setMarkerAt(parsedLat, parsedLng);
      map.setView([parsedLat, parsedLng], 15);
    }

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- init once
  }, []);

  useEffect(() => {
    const parsedLat = parseCoord(lat);
    const parsedLng = parseCoord(lng);
    const map = mapRef.current;
    if (!map || parsedLat == null || parsedLng == null) return;
    if (userMovedRef.current && markerRef.current) return;
    setMarkerAt(parsedLat, parsedLng);
    map.setView([parsedLat, parsedLng], Math.max(map.getZoom(), 14));
  }, [lat, lng, setMarkerAt]);

  useEffect(() => {
    if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
    if (userMovedRef.current) return;
    const parts = [address, venue, country ? countryLabel(country) : ""].filter(Boolean);
    if (parts.length === 0) return;

    geocodeTimerRef.current = setTimeout(() => {
      setGeocoding(true);
      void geocodeAddress(parts.join(", "), country)
        .then((hit) => {
          if (!hit || userMovedRef.current) return;
          const map = mapRef.current;
          if (!map) return;
          setMarkerAt(hit.lat, hit.lng);
          map.setView([hit.lat, hit.lng], 15);
        })
        .finally(() => setGeocoding(false));
    }, 700);

    return () => {
      if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
    };
  }, [address, venue, country, setMarkerAt]);

  useEffect(() => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    setSearchLoading(true);
    searchTimerRef.current = setTimeout(() => {
      void searchPlaces(q, country)
        .then((rows) => {
          setSearchResults(rows);
          setActiveResult(0);
        })
        .finally(() => setSearchLoading(false));
    }, 350);
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [searchQuery, country]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!searchWrapRef.current?.contains(e.target as Node)) setSearchOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const pickSearchResult = (place: PlaceResult) => {
    setSearchQuery(place.label);
    setSearchOpen(false);
    applyPlace(place, true);
  };

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchOpen || !searchResults.length) {
      if (e.key === "Enter") {
        e.preventDefault();
        locateFromFields();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveResult((i) => Math.min(i + 1, searchResults.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveResult((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pickSearchResult(searchResults[activeResult]);
    } else if (e.key === "Escape") {
      setSearchOpen(false);
    }
  };

  const hasPin = parseCoord(lat) != null && parseCoord(lng) != null;

  return (
    <div className={cn("space-y-3", className)}>
      <div ref={searchWrapRef} className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setSearchOpen(true);
          }}
          onFocus={() => setSearchOpen(true)}
          onKeyDown={onSearchKeyDown}
          placeholder="Search for a place — e.g. Marina Music Hall, Beirut"
          className="h-11 pl-9 pr-9"
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
            onClick={() => {
              setSearchQuery("");
              setSearchResults([]);
              setSearchOpen(false);
            }}
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {searchOpen && searchQuery.trim().length >= 2 && (
          <div className="absolute z-[600] mt-1 max-h-56 w-full overflow-auto rounded-lg border border-border bg-popover shadow-lg">
            {searchLoading ? (
              <p className="flex items-center gap-2 px-3 py-2.5 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Searching…
              </p>
            ) : searchResults.length ? (
              searchResults.map((place, i) => (
                <button
                  key={place.id}
                  type="button"
                  className={cn(
                    "flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm hover:bg-accent",
                    i === activeResult && "bg-accent",
                  )}
                  onMouseEnter={() => setActiveResult(i)}
                  onClick={() => pickSearchResult(place)}
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>
                    <span className="block font-medium leading-tight">{place.label}</span>
                    {place.subtitle && (
                      <span className="block text-xs text-muted-foreground leading-snug mt-0.5">{place.subtitle}</span>
                    )}
                  </span>
                </button>
              ))
            ) : (
              <p className="px-3 py-2.5 text-sm text-muted-foreground">No places found — try a venue name, mall, or street address.</p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" className="h-8" onClick={locateFromFields} disabled={geocoding}>
          {geocoding ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Crosshair className="h-3.5 w-3.5 mr-1.5" />}
          Find from address
        </Button>
        {hasPin && (
          <Button type="button" variant="ghost" size="sm" className="h-8 text-muted-foreground" onClick={clearPin}>
            Clear pin
          </Button>
        )}
      </div>

      <div className="relative h-64 sm:h-72 rounded-lg overflow-hidden border border-border ring-1 ring-black/5 [&_.leaflet-container]:cursor-crosshair">
        <div ref={containerRef} className="absolute inset-0 z-0" />
        {!hasPin && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-[400] -translate-x-1/2">
            <p className="max-w-[90%] whitespace-nowrap rounded-full bg-black/75 px-3 py-1.5 text-xs text-tzc-f6f6d6 flex items-center gap-1.5 shadow-md">
              <Crosshair className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">Tap anywhere on the map to drop a pin</span>
            </p>
          </div>
        )}
        {geocoding && (
          <div className="pointer-events-none absolute top-2 right-2 z-[500] rounded-md bg-black/70 px-2 py-1 text-[10px] text-tzc-f6f6d6 flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin" /> Locating…
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Search a known place above, or click the map to pin. Drag the pin to fine-tune.
        {hasPin ? ` (${lat}, ${lng})` : ""}
      </p>
    </div>
  );
}

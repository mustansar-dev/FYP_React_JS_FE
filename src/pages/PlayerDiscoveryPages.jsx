import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import WorkspaceFrame from '../components/WorkspaceFrame';
import Icon, {
  FacilityLabel,
  SportLabel,
  addOnIcon,
  facilityIcon,
  sportIcon,
} from '../components/Icon';
import { Button, Card, Field } from '../components/ui';
import { apiRequest } from '../services/apiClient';
import { uploadPaymentReceipt } from '../services/uploads';

const blankFilters = {
  q: '',
  city: '',
  sport: '',
  indoorOutdoor: '',
  amenities: [],
  minPricePKR: '',
  maxPricePKR: '',
  minRating: '',
  sort: 'rating',
};
const money = value => `PKR ${Number(value || 0).toLocaleString()}`;
const dateToday = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const DEFAULT_MAP_CENTER = {
  label: 'Lahore',
  latitude: 31.5204,
  longitude: 74.3587,
};
const MAP_AREAS = [
  DEFAULT_MAP_CENTER,
  { label: 'Gulberg', latitude: 31.5112, longitude: 74.3431 },
  { label: 'DHA', latitude: 31.4697, longitude: 74.4082 },
  { label: 'Johar Town', latitude: 31.4691, longitude: 74.2728 },
];
/** Venue browsing works signed out too: guests see the same pages at /venues and are asked to log in to book. */
function useDiscoveryMode() {
  const { user, role } = useAuth();
  const publicMode = role !== 'player';
  return {
    publicMode,
    base: publicMode ? '' : '/player',
    frameRole: user ? role : 'public',
  };
}

const courtCount = count => `${count} ${count === 1 ? 'court' : 'courts'}`;

function PublicCourtCard({ court, venueId }) {
  return (
    <Card className="court-card public-court-card">
      <div>
        <h3>{court.name}</h3>
        <p>
          <SportLabel sport={court.sport} /> · {court.indoorOutdoor} ·{' '}
          {court.openingTime}–{court.closingTime} ·{' '}
          {money(court.hourlyPricePKR)}/hour
        </p>
        <small>{(court.availableDays || []).join(', ')}</small>
      </div>
      <Button
        as={Link}
        to="/login"
        state={{ from: `/player/venues/${venueId}` }}
      >
        <Icon name="login" size={18} />
        Log in to see times and book
      </Button>
    </Card>
  );
}

function queryString(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value) ? value.length : value !== '' && value != null)
      params.set(key, Array.isArray(value) ? value.join(',') : value);
  }
  return params.toString();
}
function ErrorNotice({ message, retry }) {
  return (
    <div className="form-message form-message-error" role="alert">
      {message}{' '}
      {retry && (
        <button className="text-button" type="button" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}
function Rating({ average, count }) {
  return (
    <span
      className="venue-rating"
      aria-label={`${Number(average || 0).toFixed(1)} out of 5 from ${
        count || 0
      } reviews`}
    >
      ★ {Number(average || 0).toFixed(1)} <span>({count || 0})</span>
    </span>
  );
}

function MapTilePreview({
  latitude,
  longitude,
  markerLabel = 'Selected location',
}) {
  const [configured, setConfigured] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let active = true;
    apiRequest('/map/status', { auth: false })
      .then(data => {
        if (active) setConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (active) setConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const zoom = 14;
  const scale = 2 ** zoom;
  const xValue = ((longitude + 180) / 360) * scale;
  const latitudeRadians = (latitude * Math.PI) / 180;
  const yValue =
    ((1 - Math.asinh(Math.tan(latitudeRadians)) / Math.PI) / 2) * scale;
  const centerX = Math.floor(xValue);
  const centerY = Math.floor(yValue);
  const fractionX = xValue - centerX;
  const fractionY = yValue - centerY;
  const tiles = [];
  for (let y = -1; y <= 1; y += 1)
    for (let x = -1; x <= 1; x += 1) {
      const tileX = (((centerX + x) % scale) + scale) % scale;
      const tileY = Math.max(0, Math.min(scale - 1, centerY + y));
      tiles.push({
        key: `${tileX}-${tileY}`,
        x: x + 1,
        y: y + 1,
        tileX,
        tileY,
      });
    }
  const apiBase = (process.env.PLAYSPOT_API_BASE_URL || '/api/v1').replace(
    /\/$/,
    '',
  );
  if (configured === null)
    return <p className="map-note">Loading the venue map…</p>;
  if (!configured || unavailable)
    return (
      <p className="map-note">
        The live map is unavailable on the server. Coordinates are saved; open
        directions in the map app instead.
      </p>
    );
  return (
    <figure className="map-preview">
      <div className="map-preview-canvas">
        <div className="map-preview-tiles">
          {tiles.map(tile => (
            <img
              key={tile.key}
              style={{ gridColumn: tile.x, gridRow: tile.y }}
              src={`${apiBase}/map/tiles/${zoom}/${tile.tileX}/${tile.tileY}`}
              alt=""
              onError={() => setUnavailable(true)}
            />
          ))}
        </div>
        <span
          className="map-preview-marker"
          style={{
            left: `${((1 + fractionX) / 3) * 100}%`,
            top: `${((1 + fractionY) / 3) * 100}%`,
          }}
          aria-label={markerLabel}
        />
      </div>
      <figcaption>
        Venue coordinates · © OpenStreetMap contributors · Map tiles by Geoapify
      </figcaption>
    </figure>
  );
}

function mapWorldPoint(latitude, longitude, zoom) {
  const scale = 2 ** zoom;
  const radians = (latitude * Math.PI) / 180;
  return {
    x: ((longitude + 180) / 360) * scale,
    y: ((1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2) * scale,
  };
}
function mapWorldLocation(x, y, zoom, label = 'Map center') {
  const scale = 2 ** zoom;
  const safeY = Math.max(0, Math.min(scale, y));
  return {
    label,
    longitude: (x / scale) * 360 - 180,
    latitude:
      (Math.atan(Math.sinh(Math.PI * (1 - (2 * safeY) / scale))) * 180) /
      Math.PI,
  };
}

function InteractiveVenueMap({
  center,
  venues,
  selectedId,
  onSelect,
  onMove,
  zoom,
  onZoom,
  mapError,
  mapConfigured,
  setMapError,
}) {
  const frameRef = useRef(null);
  const dragRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (!frameRef.current || !window.ResizeObserver) return undefined;
    const observer = new ResizeObserver(entries => {
      const box = entries[0]?.contentRect;
      if (box) setSize({ width: box.width, height: box.height });
    });
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, []);
  const point = mapWorldPoint(
    Number(center.latitude),
    Number(center.longitude),
    zoom,
  );
  const topTileX = Math.floor(point.x);
  const topTileY = Math.floor(point.y);
  const fractionX = point.x - topTileX;
  const fractionY = point.y - topTileY;
  const scale = 2 ** zoom;
  const tiles = [];
  for (let y = -2; y <= 2; y += 1)
    for (let x = -2; x <= 2; x += 1) {
      const unwrappedX = topTileX + x;
      const tileX = ((unwrappedX % scale) + scale) % scale;
      const tileY = Math.max(0, Math.min(scale - 1, topTileY + y));
      tiles.push({
        key: `${zoom}/${tileX}/${tileY}`,
        tileX,
        tileY,
        left: size.width / 2 + (x - fractionX) * 256,
        top: size.height / 2 + (y - fractionY) * 256,
      });
    }
  const startDrag = event => {
    if (event.button !== 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = event => {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId)
      return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    dragRef.current.moved ||= Math.abs(dx) + Math.abs(dy) > 3;
    setDrag({ x: dx, y: dy });
  };
  const endDrag = event => {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId)
      return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    if (dragRef.current.moved)
      onMove(mapWorldLocation(point.x - dx / 256, point.y - dy / 256, zoom));
    dragRef.current = null;
    setDrag({ x: 0, y: 0 });
  };
  const changeZoom = amount =>
    onZoom(value => Math.max(3, Math.min(18, value + amount)));
  const baseUrl = (process.env.PLAYSPOT_API_BASE_URL || '/api/v1').replace(
    /\/$/,
    '',
  );
  return (
    <div
      className="interactive-map"
      ref={frameRef}
      role="application"
      aria-label="Interactive venue map"
      style={{ '--map-dx': `${drag.x}px`, '--map-dy': `${drag.y}px` }}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onWheel={event => {
        event.preventDefault();
        changeZoom(event.deltaY < 0 ? 1 : -1);
      }}
    >
      {mapConfigured && (
        <div
          className="interactive-map-tiles"
          style={{ transform: `translate(${drag.x}px,${drag.y}px)` }}
        >
          {tiles.map(tile => (
            <img
              key={tile.key}
              src={`${baseUrl}/map/tiles/${zoom}/${tile.tileX}/${tile.tileY}`}
              alt=""
              draggable="false"
              style={{ left: tile.left, top: tile.top }}
              onError={() =>
                setMapError(
                  'Map tiles could not load. Check the backend map configuration.',
                )
              }
            />
          ))}
        </div>
      )}
      <span
        className="map-center-pin"
        aria-label={`Search center: ${center.label}`}
      />
      {venues
        .filter(
          venue =>
            Number.isFinite(Number(venue.latitude)) &&
            Number.isFinite(Number(venue.longitude)),
        )
        .map((venue, index) => {
          const venuePoint = mapWorldPoint(
            Number(venue.latitude),
            Number(venue.longitude),
            zoom,
          );
          const x = size.width / 2 + (venuePoint.x - point.x) * 256;
          const y = size.height / 2 + (venuePoint.y - point.y) * 256;
          if (x < -24 || x > size.width + 24 || y < -24 || y > size.height + 24)
            return null;
          return (
            <button
              type="button"
              key={venue.id}
              className={`map-venue-marker${
                selectedId === venue.id ? ' selected' : ''
              }`}
              style={{ left: x, top: y }}
              aria-label={`Select ${venue.name}`}
              aria-pressed={selectedId === venue.id}
              onPointerDown={event => event.stopPropagation()}
              onClick={() => onSelect(venue.id)}
            >
              {index + 1}
            </button>
          );
        })}
      <div className="map-zoom-controls">
        <button
          type="button"
          aria-label="Zoom in"
          onPointerDown={event => event.stopPropagation()}
          onClick={() => changeZoom(1)}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onPointerDown={event => event.stopPropagation()}
          onClick={() => changeZoom(-1)}
        >
          −
        </button>
      </div>
      <span className="map-center-label">{center.label}</span>
      {mapError && (
        <div className="interactive-map-error" role="alert">
          {mapError}
        </div>
      )}
    </div>
  );
}

export function VenueMapPage() {
  const { base, frameRole } = useDiscoveryMode();
  const [searchParams] = useSearchParams();
  const paramLat = Number(searchParams.get('lat'));
  const paramLng = Number(searchParams.get('lng'));
  const initialCenter =
    Number.isFinite(paramLat) &&
    Math.abs(paramLat) <= 90 &&
    Number.isFinite(paramLng) &&
    Math.abs(paramLng) <= 180
      ? {
          label: searchParams.get('label') || 'Map center',
          latitude: paramLat,
          longitude: paramLng,
        }
      : DEFAULT_MAP_CENTER;
  const [center, setCenter] = useState(initialCenter);
  const [zoom, setZoom] = useState(12);
  const [radiusKm, setRadiusKm] = useState(
    searchParams.get('radiusKm') || '25',
  );
  const [venues, setVenues] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mapError, setMapError] = useState('');
  const [mapConfigured, setMapConfigured] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState([]);
  const [placeBusy, setPlaceBusy] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const [locationBusy, setLocationBusy] = useState(false);
  const selected = venues.find(item => item.id === selectedId) || null;
  const loadNearby = useCallback(
    async nextCenter => {
      setLoading(true);
      setError('');
      try {
        const result = await apiRequest(
          `/venues/nearby?${queryString({
            lat: nextCenter.latitude,
            lng: nextCenter.longitude,
            radiusKm,
            limit: 50,
          })}`,
          { auth: false },
        );
        const rows = Array.isArray(result) ? result : [];
        setVenues(rows);
        setSelectedId(current =>
          rows.some(item => item.id === current) ? current : '',
        );
      } catch (requestError) {
        setError(requestError.message);
        setVenues([]);
      } finally {
        setLoading(false);
      }
    },
    [radiusKm],
  );
  useEffect(() => {
    loadNearby(center);
  }, [center, loadNearby]);
  useEffect(() => {
    let active = true;
    apiRequest('/map/status', { auth: false })
      .then(result => {
        if (active) {
          setMapConfigured(Boolean(result.configured));
          if (!result.configured)
            setMapError(
              'Interactive map tiles need GEOAPIFY_API_KEY configured on the backend. Venue search by list remains available.',
            );
        }
      })
      .catch(() => {
        if (active)
          setMapError(
            'Map service status could not be reached. Venue search by list remains available.',
          );
      });
    return () => {
      active = false;
    };
  }, []);
  function moveCenter(next) {
    setCenter(next);
    setSelectedId('');
    apiRequest(
      `/map/reverse?lat=${encodeURIComponent(
        next.latitude,
      )}&lon=${encodeURIComponent(next.longitude)}`,
      { auth: false },
    )
      .then(place => {
        if (place?.label)
          setCenter(current =>
            current.latitude === next.latitude &&
            current.longitude === next.longitude
              ? { ...current, label: place.label }
              : current,
          );
      })
      .catch(() => {});
  }
  function useDeviceLocation() {
    if (!navigator.geolocation) {
      setPlaceError(
        'This browser does not provide device location. Search for an area instead.',
      );
      return;
    }
    setLocationBusy(true);
    setPlaceError('');
    navigator.geolocation.getCurrentPosition(
      position => {
        moveCenter({
          label: 'My location',
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationBusy(false);
      },
      failure => {
        setPlaceError(
          failure.code === 1
            ? 'Location permission was denied. Allow location in browser settings or search for an area.'
            : 'Could not read your location. Search for an area instead.',
        );
        setLocationBusy(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }
  async function searchPlaces(event) {
    event.preventDefault();
    if (placeQuery.trim().length < 2) {
      setPlaceError('Enter at least two characters to search for a place.');
      return;
    }
    setPlaceBusy(true);
    setPlaceError('');
    setPlaceResults([]);
    try {
      const result = await apiRequest(
        `/map/geocode?q=${encodeURIComponent(placeQuery.trim())}`,
        { auth: false },
      );
      const places = Array.isArray(result) ? result : [];
      setPlaceResults(places);
      if (!places.length)
        setPlaceError(
          'No matching places were found. Try a nearby area or city.',
        );
    } catch (requestError) {
      setPlaceError(requestError.message);
    } finally {
      setPlaceBusy(false);
    }
  }
  return (
    <WorkspaceFrame role={frameRole}>
      <section className="feature-page venue-map-page">
        <div className="feature-heading">
          <div>
            <p className="account-kicker">Explore nearby</p>
            <h1>Venue map</h1>
            <p className="account-subtitle">
              Search a place, move the map, or choose a nearby area to find
              venues around it.
            </p>
          </div>
          <Button as={Link} to={`${base}/venues`} variant="secondary">
            Back to venue list
          </Button>
        </div>
        <div className="venue-map-tools">
          <form className="map-place-search" onSubmit={searchPlaces}>
            <label className="feature-filter" htmlFor="map-place-query">
              Search for a place
              <input
                id="map-place-query"
                value={placeQuery}
                onChange={event => setPlaceQuery(event.target.value)}
                placeholder="Try Gulberg, DHA, or a city"
              />
            </label>
            <Button type="submit" disabled={placeBusy}>
              {placeBusy ? 'Searching…' : 'Search places'}
            </Button>
          </form>
          <Button
            type="button"
            variant="secondary"
            onClick={useDeviceLocation}
            disabled={locationBusy}
          >
            <Icon name="mapPin" size={18} />
            {locationBusy ? 'Finding location…' : 'Use my location'}
          </Button>
          <label className="feature-filter map-radius-filter">
            Nearby radius
            <select
              value={radiusKm}
              onChange={event => setRadiusKm(event.target.value)}
            >
              <option value="5">5 km</option>
              <option value="10">10 km</option>
              <option value="25">25 km</option>
              <option value="50">50 km</option>
              <option value="100">100 km</option>
            </select>
          </label>
        </div>
        {(placeError || error) && (
          <div className="form-message form-message-error" role="alert">
            {placeError || error}
          </div>
        )}
        {!!placeResults.length && (
          <div className="map-place-results" aria-label="Place search results">
            {placeResults.map((place, index) => (
              <button
                type="button"
                key={`${place.latitude}:${place.longitude}:${index}`}
                onClick={() => {
                  setCenter({
                    label: place.label,
                    latitude: Number(place.latitude),
                    longitude: Number(place.longitude),
                  });
                  setPlaceResults([]);
                }}
              >
                {place.label}
                <small>
                  {Number(place.latitude).toFixed(4)},{' '}
                  {Number(place.longitude).toFixed(4)}
                </small>
              </button>
            ))}
          </div>
        )}
        <div className="map-quick-areas">
          <span>Quick Lahore areas</span>
          {MAP_AREAS.map(area => (
            <button
              type="button"
              key={area.label}
              className={center.label === area.label ? 'selected' : ''}
              onClick={() => {
                setCenter(area);
                setSelectedId('');
              }}
            >
              {area.label}
            </button>
          ))}
        </div>
        <InteractiveVenueMap
          center={center}
          venues={venues}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onMove={moveCenter}
          zoom={zoom}
          onZoom={setZoom}
          mapError={mapError}
          mapConfigured={mapConfigured}
          setMapError={setMapError}
        />
        <p className="map-attribution">
          Map tiles © Geoapify · Map data © OpenStreetMap contributors. Drag to
          pan and scroll to zoom.
          {loading
            ? ' Updating venues…'
            : ` ${venues.length} venues within ${radiusKm} km.`}
        </p>
        {error && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => loadNearby(center)}
          >
            Retry nearby search
          </Button>
        )}
        {selected ? (
          <Card className="map-selected-venue">
            <div>
              <p className="account-kicker">Selected venue</p>
              <h2>{selected.name}</h2>
              <p>
                {selected.locationNote || selected.address || selected.city} ·{' '}
                {selected.sports?.join(' · ') || 'Sports venue'}
              </p>
              <strong>
                ★ {Number(selected.ratingAverage || 0).toFixed(1)} ·{' '}
                {Number.isFinite(Number(selected.distanceKm))
                  ? `${Number(selected.distanceKm).toFixed(1)} km away`
                  : 'Distance unavailable'}
              </strong>
            </div>
            <Button as={Link} to={`/player/venues/${selected.id}`}>
              View venue
            </Button>
          </Card>
        ) : (
          !loading && (
            <Card className="map-selected-venue">
              <div>
                <h2>
                  {venues.length
                    ? 'Select a venue marker'
                    : 'No mapped venues in this area'}
                </h2>
                <p>
                  {venues.length
                    ? 'Choose a marker to see venue details and open the venue page.'
                    : 'Move the map, search another area, or increase the nearby radius.'}
                </p>
              </div>
              <Button
                as={Link}
                to={`/player/venues?lat=${encodeURIComponent(
                  center.latitude,
                )}&lng=${encodeURIComponent(
                  center.longitude,
                )}&label=${encodeURIComponent(
                  center.label,
                )}&radiusKm=${radiusKm}`}
                variant="secondary"
              >
                See venue list
              </Button>
            </Card>
          )
        )}
      </section>
    </WorkspaceFrame>
  );
}

export function PlayerDiscoveryPage() {
  const { base, frameRole } = useDiscoveryMode();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFilters = {
    ...blankFilters,
    sport: searchParams.get('sport') || '',
  };
  const [filters, setFilters] = useState(initialFilters);
  const [draft, setDraft] = useState(initialFilters);
  const [venues, setVenues] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [sports, setSports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [location, setLocation] = useState(() => {
    const latitude = Number(searchParams.get('lat'));
    const longitude = Number(searchParams.get('lng'));
    return Number.isFinite(latitude) &&
      Math.abs(latitude) <= 90 &&
      Number.isFinite(longitude) &&
      Math.abs(longitude) <= 180
      ? {
          latitude,
          longitude,
          label: searchParams.get('label') || 'Map center',
        }
      : null;
  });
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [radiusKm, setRadiusKm] = useState(
    searchParams.get('radiusKm') || '25',
  );
  const search = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = location
        ? {
            ...filters,
            lat: location.latitude,
            lng: location.longitude,
            radiusKm,
            limit: 50,
          }
        : { ...filters, limit: 50 };
      const endpoint = location ? '/venues/nearby' : '/venues';
      const items = await apiRequest(`${endpoint}?${queryString(query)}`, {
        auth: false,
      });
      setVenues(Array.isArray(items) ? items : []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [filters, location, radiusKm]);
  useEffect(() => {
    search();
    const onFocus = () => {
      if (document.visibilityState === 'visible') search();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [search]);
  useEffect(() => {
    let alive = true;
    Promise.all([
      apiRequest('/amenities', { auth: false }),
      apiRequest('/sports', { auth: false }),
    ])
      .then(([a, s]) => {
        if (alive) {
          setAmenities(Array.isArray(a) ? a : []);
          setSports(Array.isArray(s) ? s : []);
        }
      })
      .catch(() => {
        /* Catalogs are optional for reading results; filters remain usable. */
      });
    return () => {
      alive = false;
    };
  }, []);
  function change(key, value) {
    setDraft(current => ({ ...current, [key]: value }));
  }
  function submit(event) {
    event.preventDefault();
    setFilters({ ...draft });
  }
  function reset() {
    setDraft(blankFilters);
    setFilters(blankFilters);
    setLocation(null);
    setRadiusKm('25');
    setLocationError('');
    setSearchParams({});
  }
  const activeAdvancedCount = [
    draft.sport,
    draft.indoorOutdoor,
    draft.minPricePKR,
    draft.maxPricePKR,
    draft.minRating,
    ...draft.amenities,
  ].filter(Boolean).length;
  function useDeviceLocation() {
    if (!navigator.geolocation) {
      setLocationError(
        'This browser does not provide device location. Search by venue, area or city instead.',
      );
      return;
    }
    setLocationBusy(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      position => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          label: 'Your current location',
        });
        setLocationBusy(false);
      },
      locationFailure => {
        setLocationError(
          locationFailure.code === 1
            ? 'Location permission was denied. Allow location in browser settings or search for a city.'
            : 'Your device location could not be read. Search by area or city instead.',
        );
        setLocationBusy(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }
  async function useSearchArea() {
    const searchText = [draft.q, draft.city]
      .map(value => value.trim())
      .filter(Boolean)
      .join(', ');
    if (searchText.length < 2) {
      setLocationError('Enter an area or city before searching nearby.');
      return;
    }
    setLocationBusy(true);
    setLocationError('');
    try {
      const places = await apiRequest(
        `/map/geocode?q=${encodeURIComponent(searchText)}`,
        { auth: false },
      );
      if (
        !Array.isArray(places) ||
        !places[0] ||
        places[0].latitude == null ||
        places[0].longitude == null
      )
        throw new Error(
          'No mapped location was found. Try a nearby area or city name.',
        );
      setLocation({
        latitude: places[0].latitude,
        longitude: places[0].longitude,
        label: places[0].label,
      });
      setFilters(current => ({ ...current, ...draft, q: '', city: '' }));
      setDraft(current => ({ ...current, q: '', city: '' }));
    } catch (failure) {
      setLocationError(failure.message);
    } finally {
      setLocationBusy(false);
    }
  }

  return (
    <WorkspaceFrame role={frameRole}>
      <section className="discovery-page">
        <header className="discovery-heading">
          <div>
            <p className="account-kicker">Player discovery</p>
            <h1>Find a place to play</h1>
            <p className="account-subtitle">
              Search published venues and compare their facilities, courts and
              prices. Nearby venues are ordered by server-calculated distance.
            </p>
          </div>
          <Button
            as={Link}
            to={
              location
                ? `${base}/map?lat=${encodeURIComponent(
                    location.latitude,
                  )}&lng=${encodeURIComponent(
                    location.longitude,
                  )}&label=${encodeURIComponent(
                    location.label,
                  )}&radiusKm=${radiusKm}`
                : `${base}/map`
            }
            variant="secondary"
          >
            <Icon name="map" size={18} />
            Open venue map
          </Button>
        </header>
        <div className="discovery-layout">
          <Card
            as="form"
            className="filter-panel discovery-search-panel"
            onSubmit={submit}
          >
            <div className="filter-title">
              <div>
                <span className="search-panel-kicker">Find your next game</span>
                <h2>Where do you want to play?</h2>
              </div>
              <button type="button" className="text-button" onClick={reset}>
                Clear all
              </button>
            </div>
            <div className="discovery-query-grid">
              <Field
                id="venue-search"
                label="Venue or area"
                placeholder="Search by venue name or area"
                value={draft.q}
                onChange={e => change('q', e.target.value)}
              />
              <Field
                id="venue-city"
                label="City"
                placeholder="e.g. Lahore"
                value={draft.city}
                onChange={e => change('city', e.target.value)}
              />
              <Button type="submit" disabled={loading}>
                <Icon name="search" size={18} />
                {loading ? 'Searching…' : 'Find venues'}
              </Button>
            </div>
            {sports.length > 0 && (
              <div
                className="sport-chip-row"
                role="group"
                aria-label="Filter by sport"
              >
                <button
                  type="button"
                  className={`sport-chip${!filters.sport ? ' active' : ''}`}
                  aria-pressed={!filters.sport}
                  onClick={() => {
                    setDraft(current => ({ ...current, sport: '' }));
                    setFilters(current => ({
                      ...current,
                      ...draft,
                      sport: '',
                    }));
                  }}
                >
                  <Icon name="ball" size={18} />
                  All sports
                </button>
                {sports.map(item => (
                  <button
                    type="button"
                    key={item.id}
                    className={`sport-chip${
                      filters.sport === item.code ? ' active' : ''
                    }`}
                    aria-pressed={filters.sport === item.code}
                    onClick={() => {
                      setDraft(current => ({ ...current, sport: item.code }));
                      setFilters(current => ({
                        ...current,
                        ...draft,
                        sport: item.code,
                      }));
                    }}
                  >
                    <SportLabel sport={item} size={18} />
                  </button>
                ))}
              </div>
            )}
            <div className="discovery-location-row">
              <div className="nearby-controls">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={useDeviceLocation}
                  disabled={locationBusy}
                >
                  <Icon name="mapPin" size={18} />
                  {locationBusy ? 'Finding location…' : 'Use my location'}
                </Button>
                <Button
                  type="button"
                  variant="quiet"
                  onClick={useSearchArea}
                  disabled={locationBusy}
                >
                  <Icon name="map" size={18} />
                  Search this area
                </Button>
              </div>
              <label className="discovery-field" htmlFor="nearby-radius">
                Within
                <select
                  id="nearby-radius"
                  value={radiusKm}
                  onChange={event => setRadiusKm(event.target.value)}
                >
                  <option value="5">5 km</option>
                  <option value="10">10 km</option>
                  <option value="25">25 km</option>
                  <option value="50">50 km</option>
                  <option value="100">100 km</option>
                </select>
              </label>
              {location && (
                <div className="nearby-location">
                  <span>Showing venues near</span>
                  <strong>{location.label}</strong>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setLocation(null)}
                  >
                    Clear location
                  </button>
                </div>
              )}
            </div>
            {locationError && (
              <div className="form-message form-message-error" role="alert">
                {locationError}
              </div>
            )}
            <details className="discovery-advanced">
              <summary>
                <span>More filters</span>
                {activeAdvancedCount > 0 && (
                  <span className="filter-count">
                    {activeAdvancedCount} selected
                  </span>
                )}
                <span className="advanced-chevron" aria-hidden="true">
                  ⌄
                </span>
              </summary>
              <div className="discovery-advanced-grid">
                <label className="discovery-field" htmlFor="venue-sport">
                  Sport
                  <select
                    id="venue-sport"
                    value={draft.sport}
                    onChange={e => change('sport', e.target.value)}
                  >
                    <option value="">All sports</option>
                    {sports.map(item => (
                      <option key={item.id} value={item.code}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="discovery-field" htmlFor="venue-type">
                  Court setting
                  <select
                    id="venue-type"
                    value={draft.indoorOutdoor}
                    onChange={e => change('indoorOutdoor', e.target.value)}
                  >
                    <option value="">Indoor or outdoor</option>
                    <option value="INDOOR">Indoor</option>
                    <option value="OUTDOOR">Outdoor</option>
                  </select>
                </label>
                <div className="filter-two">
                  <Field
                    id="min-price"
                    label="Min PKR / hour"
                    type="number"
                    min="0"
                    value={draft.minPricePKR}
                    onChange={e => change('minPricePKR', e.target.value)}
                  />
                  <Field
                    id="max-price"
                    label="Max PKR / hour"
                    type="number"
                    min="0"
                    value={draft.maxPricePKR}
                    onChange={e => change('maxPricePKR', e.target.value)}
                  />
                </div>
                <Field
                  id="min-rating"
                  label="Minimum rating"
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  value={draft.minRating}
                  onChange={e => change('minRating', e.target.value)}
                />
                <label className="discovery-field" htmlFor="venue-sort">
                  Sort by
                  <select
                    id="venue-sort"
                    value={location ? 'distance' : draft.sort}
                    disabled={Boolean(location)}
                    onChange={e => change('sort', e.target.value)}
                  >
                    {location ? (
                      <option value="distance">Nearest first</option>
                    ) : (
                      <>
                        <option value="rating">Top rated</option>
                        <option value="price">Lowest price</option>
                        <option value="name">Venue name</option>
                        <option value="newest">Recently added</option>
                      </>
                    )}
                  </select>
                </label>
                <fieldset className="amenity-filters">
                  <legend>
                    Facilities <small>Choose any that matter</small>
                  </legend>
                  {amenities.length ? (
                    amenities.map(item => (
                      <label key={item.id}>
                        <input
                          type="checkbox"
                          checked={draft.amenities.includes(item.name)}
                          onChange={e =>
                            change(
                              'amenities',
                              e.target.checked
                                ? [...draft.amenities, item.name]
                                : draft.amenities.filter(
                                    name => name !== item.name,
                                  ),
                            )
                          }
                        />
                        <FacilityLabel name={item.name} />
                      </label>
                    ))
                  ) : (
                    <span className="field-hint">
                      Facility filters are loading.
                    </span>
                  )}
                </fieldset>
                <div className="discovery-advanced-actions">
                  <Button type="submit" disabled={loading}>
                    {loading ? 'Updating…' : 'Apply filters'}
                  </Button>
                  <span>
                    Filters are combined with your venue and city search.
                  </span>
                </div>
              </div>
            </details>
          </Card>
          <section className="venue-results" aria-labelledby="results-heading">
            <div className="results-heading">
              <h2 id="results-heading">
                {location ? 'Nearby venues' : 'Venues'}
              </h2>
              <span>{loading ? 'Loading…' : `${venues.length} found`}</span>
            </div>
            {location && (
              <Card className="nearby-map-card">
                <div>
                  <p className="account-kicker">Search center</p>
                  <h3>{location.label}</h3>
                  <p>Results are distance-ordered within {radiusKm} km.</p>
                  <Button
                    as={Link}
                    to={`${base}/map?lat=${encodeURIComponent(
                      location.latitude,
                    )}&lng=${encodeURIComponent(
                      location.longitude,
                    )}&label=${encodeURIComponent(
                      location.label,
                    )}&radiusKm=${radiusKm}`}
                    variant="secondary"
                  >
                    <Icon name="map" size={18} />
                    Explore this area on the map
                  </Button>
                </div>
                <MapTilePreview
                  latitude={Number(location.latitude)}
                  longitude={Number(location.longitude)}
                  markerLabel="Nearby search center"
                />
              </Card>
            )}
            {error && <ErrorNotice message={error} retry={search} />}
            {loading && (
              <p className="loading-inline" aria-live="polite">
                Loading venues…
              </p>
            )}
            {!loading && !error && venues.length === 0 && (
              <Card className="empty-card">
                <h3>No venues match those filters</h3>
                <p>Try a different search or clear some filters.</p>
                <Button variant="secondary" onClick={reset}>
                  Clear filters
                </Button>
              </Card>
            )}
            <div className="venue-grid">
              {venues.map(venue => (
                <VenueCard key={venue.id} venue={venue} />
              ))}
            </div>
          </section>
        </div>
      </section>
    </WorkspaceFrame>
  );
}

function VenueCard({ venue }) {
  const { base } = useDiscoveryMode();
  const photo = venue.media?.find(
    item => item.kind === 'PHOTO' && item.url,
  )?.url;
  const prices = (venue.grounds || [])
    .filter(item => item.isActive)
    .map(item => Number(item.hourlyPricePKR));
  return (
    <Card className="venue-card">
      <Link to={`${base}/venues/${venue.id}`} className="venue-card-link">
        {photo ? (
          <img
            className="venue-card-image"
            src={photo}
            alt={`${venue.name} venue`}
          />
        ) : (
          <div
            className="venue-card-image venue-card-placeholder"
            aria-label="No venue photo"
          >
            <Icon
              name={sportIcon(venue.sports?.[0])}
              size={58}
              strokeWidth={1.3}
            />
          </div>
        )}
        <div className="venue-card-copy">
          <div className="venue-card-title">
            <h3>{venue.name}</h3>
            <Rating average={venue.ratingAverage} count={venue.ratingCount} />
          </div>
          <p className="venue-place">
            <Icon name="mapPin" size={15} />
            {venue.city} · {venue.address}
          </p>
          <p className="venue-sports">
            {venue.sports?.length
              ? venue.sports.map(sport => (
                  <SportLabel key={sport} sport={sport} />
                ))
              : 'Sports venue'}
          </p>
          {Number.isFinite(Number(venue.distanceKm)) && (
            <p className="venue-distance">
              <Icon name="compass" size={15} />
              {Number(venue.distanceKm).toFixed(1)} km away
            </p>
          )}
          <div className="venue-card-bottom">
            <span>
              <Icon name="cash" size={15} />
              {prices.length
                ? `From ${money(Math.min(...prices))} / hr`
                : 'Ask venue for pricing'}
            </span>
            <span>
              <Icon name="court" size={15} />
              {courtCount(
                venue.grounds?.filter(ground => ground.isActive).length || 0,
              )}
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
}

export function VenueDetailPage() {
  const { publicMode, base, frameRole } = useDiscoveryMode();
  const { venueId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [venue, setVenue] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [completedBookings, setCompletedBookings] = useState([]);
  const [bookingLoading, setBookingLoading] = useState(true);
  const [bookingLoadError, setBookingLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState('');
  const loadCompletedBookings = useCallback(async () => {
    if (publicMode) {
      setBookingLoading(false);
      setCompletedBookings([]);
      return;
    }
    setBookingLoading(true);
    try {
      const data = await apiRequest('/bookings/me?status=COMPLETED&limit=50');
      const items = Array.isArray(data)
        ? data
        : data?.items || data?.bookings || [];
      setCompletedBookings(
        items.filter(
          item =>
            String(item.status || '').toUpperCase() === 'COMPLETED' &&
            (item.venueId || item.venue?.id) === venueId &&
            (item.customerUserId || item.playerUserId) === user?.id,
        ),
      );
      setBookingLoadError('');
    } catch (requestError) {
      setCompletedBookings([]);
      setBookingLoadError(requestError.message);
    } finally {
      setBookingLoading(false);
    }
  }, [venueId, user?.id, publicMode]);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [detail, reviewData] = await Promise.all([
        apiRequest(`/venues/${venueId}`, { auth: false }),
        apiRequest(`/venues/${venueId}/reviews`, { auth: false }),
      ]);
      setVenue(detail);
      setReviews(reviewData);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [venueId]);
  useEffect(() => {
    load();
    const onFocus = () => {
      if (document.visibilityState === 'visible') load();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);
  useEffect(() => {
    loadCompletedBookings();
    const onFocus = () => {
      if (document.visibilityState === 'visible') loadCompletedBookings();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadCompletedBookings]);
  if (loading)
    return (
      <WorkspaceFrame role={frameRole}>
        <p className="loading-inline">Loading venue…</p>
      </WorkspaceFrame>
    );
  if (error || !venue)
    return (
      <WorkspaceFrame role={frameRole}>
        <section className="discovery-page">
          <ErrorNotice message={error || 'Venue not found.'} retry={load} />
          <Button as={Link} to={`${base}/venues`} variant="secondary">
            Back to venues
          </Button>
        </section>
      </WorkspaceFrame>
    );
  const photos = (venue.media || []).filter(
    item => item.kind === 'PHOTO' && item.url,
  );
  const activeCourts = (venue.grounds || []).filter(court => court.isActive);
  async function chatWithVendor() {
    setChatBusy(true);
    setChatError('');
    try {
      const conversations = await apiRequest('/conversations');
      const existing = conversations.find(
        item =>
          item.venueId === venue.id &&
          String(item.kind).toUpperCase() === 'VENUE_VENDOR',
      );
      const conversation =
        existing ||
        (await apiRequest(`/venues/${venue.id}/conversations`, {
          method: 'POST',
          body: {},
        }));
      navigate(`/player/chat/${conversation.id}`);
    } catch (requestError) {
      setChatError(requestError.message);
    } finally {
      setChatBusy(false);
    }
  }
  return (
    <WorkspaceFrame role={frameRole}>
      <section className="discovery-page venue-detail">
        <Link className="back-link" to={`${base}/venues`}>
          ← All venues
        </Link>
        <header className="detail-heading">
          <div>
            <p className="account-kicker">
              {venue.city} · {venue.sports?.join(' / ')}
            </p>
            <h1>{venue.name}</h1>
            <p className="account-subtitle icon-line">
              <Icon name="mapPin" size={17} />
              {venue.address}
              {venue.locationNote ? ` · ${venue.locationNote}` : ''}
            </p>
            <Rating average={venue.ratingAverage} count={venue.ratingCount} />
          </div>
          <div className="venue-detail-actions">
            {publicMode ? (
              <Button
                as={Link}
                to="/login"
                state={{ from: `/player/venues/${venue.id}` }}
              >
                <Icon name="login" size={18} />
                Log in to book or chat
              </Button>
            ) : (
              <Button
                type="button"
                onClick={chatWithVendor}
                disabled={chatBusy}
              >
                <Icon name="chat" size={18} />
                {chatBusy ? 'Opening chat…' : 'Chat with venue'}
              </Button>
            )}
            <Button
              as="a"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                `${venue.name} ${venue.address} ${venue.city}`,
              )}`}
              target="_blank"
              rel="noreferrer"
              variant="secondary"
            >
              <Icon name="mapPin" size={18} />
              Open location
            </Button>
          </div>
        </header>
        {chatError && (
          <div role="alert" className="form-message form-message-error">
            {chatError}
          </div>
        )}
        <div className="detail-photo-grid">
          {photos.length ? (
            photos
              .slice(0, 4)
              .map(photo => (
                <img
                  key={photo.id}
                  src={photo.url}
                  alt={`${venue.name} photo`}
                />
              ))
          ) : (
            <div className="detail-no-photo">
              Venue photos have not been added.
            </div>
          )}
        </div>
        <div className="detail-columns">
          <div className="detail-main">
            <Card className="detail-section">
              <h2>About this venue</h2>
              <p>
                {venue.description || 'No venue description has been provided.'}
              </p>
              {venue.sports?.length > 0 && (
                <div className="detail-tags detail-sports">
                  {venue.sports.map(sport => (
                    <span key={sport}>
                      <Icon name={sportIcon(sport)} size={17} />
                      {sport}
                    </span>
                  ))}
                </div>
              )}
              <div className="detail-tags">
                {venue.facilities?.map(facility => (
                  <span key={facility}>
                    <Icon name={facilityIcon(facility)} size={17} />
                    {facility}
                  </span>
                ))}
                {venue.parkingAvailable && (
                  <span>
                    <Icon name="parking" size={17} />
                    Parking available
                    {venue.parkingSpaces
                      ? ` · ${venue.parkingSpaces} spaces`
                      : ''}
                  </span>
                )}
              </div>
            </Card>
            <section className="detail-section courts-section">
              <div className="section-heading">
                <div>
                  <p className="account-kicker">Choose a court to book</p>
                  <h2>Courts &amp; availability</h2>
                </div>
              </div>
              {activeCourts.length ? (
                activeCourts.map(court =>
                  publicMode ? (
                    <PublicCourtCard
                      key={court.id}
                      court={court}
                      venueId={venue.id}
                    />
                  ) : (
                    <CourtBooking
                      key={court.id}
                      court={court}
                      venueId={venue.id}
                      equipment={venue.equipment || []}
                    />
                  ),
                )
              ) : (
                <Card className="empty-card">
                  <p>No active courts are listed at this venue.</p>
                </Card>
              )}
            </section>
            <ReviewsSection
              publicMode={publicMode}
              venueId={venue.id}
              reviews={reviews}
              completedBookings={completedBookings}
              bookingLoading={bookingLoading}
              bookingLoadError={bookingLoadError}
              refreshBookings={loadCompletedBookings}
              onReviewAdded={load}
            />
          </div>
          <aside className="detail-aside">
            <Card className="detail-section">
              <h2>Venue details</h2>
              <p>
                <strong>Location</strong>
                <br />
                {venue.address}, {venue.city}
              </p>
              <p>
                <strong>Typical court hours</strong>
                <br />
                See each court for its schedule
              </p>
              {Number.isFinite(Number(venue.latitude)) &&
              Number.isFinite(Number(venue.longitude)) ? (
                <MapTilePreview
                  latitude={Number(venue.latitude)}
                  longitude={Number(venue.longitude)}
                />
              ) : (
                <p className="map-note">
                  The venue has not added map coordinates yet.
                </p>
              )}
            </Card>
            <Card className="detail-section">
              <h2>Equipment</h2>
              {venue.equipment?.length ? (
                <ul className="equipment-list">
                  {venue.equipment.map(item => (
                    <li key={item.id}>
                      <span className="equipment-name">
                        <span className="addon-icon" aria-hidden="true">
                          <Icon
                            name={addOnIcon(item.name, item.sport)}
                            size={18}
                          />
                        </span>
                        {item.name}
                        {item.sport ? ` · ${item.sport}` : ''}
                      </span>
                      <span>
                        {item.priceMode === 'rental'
                          ? `${money(item.unitPricePKR)} / item`
                          : `${money(item.unitPricePKR)} · sale`}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No equipment is currently listed.</p>
              )}
            </Card>
          </aside>
        </div>
      </section>
    </WorkspaceFrame>
  );
}

function CourtBooking({ court, venueId, equipment }) {
  const navigate = useNavigate();
  const [date, setDate] = useState(dateToday);
  const [availability, setAvailability] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [slot, setSlot] = useState(null);
  const [bookingStep, setBookingStep] = useState('addons');
  const [addOns, setAddOns] = useState({});
  const [paymentMode, setPaymentMode] = useState('ONLINE');
  const [bankInstructions, setBankInstructions] = useState(null);
  const [bankInstructionsLoading, setBankInstructionsLoading] = useState(false);
  const [bankInstructionsError, setBankInstructionsError] = useState('');
  const [reservedBooking, setReservedBooking] = useState(null);
  const [bankPayment, setBankPayment] = useState(null);
  const [receiptUploaded, setReceiptUploaded] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const bookingIdempotencyKey = useRef('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const rentable = useMemo(
    () =>
      equipment.filter(
        item =>
          item.active &&
          item.priceMode === 'rental' &&
          item.quantityAvailable > 0 &&
          (!item.sport ||
            item.sport.toLowerCase() === court.sport.toLowerCase()),
      ),
    [equipment, court.sport],
  );
  useEffect(() => {
    if (paymentMode !== 'BANK_TRANSFER') {
      setBankInstructions(null);
      setBankInstructionsError('');
      return undefined;
    }
    let active = true;
    setBankInstructionsLoading(true);
    setBankInstructionsError('');
    apiRequest(`/venues/${venueId}/payment-instructions`)
      .then(result => {
        if (active) setBankInstructions(result);
      })
      .catch(requestError => {
        if (active) setBankInstructionsError(requestError.message);
      })
      .finally(() => {
        if (active) setBankInstructionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [paymentMode, venueId]);
  const loadAvailability = useCallback(
    async (preserveError = false) => {
      setLoading(true);
      if (!preserveError) setError('');
      setSlot(null);
      setBookingStep('addons');
      setAvailability(null);
      try {
        setAvailability(
          await apiRequest(
            `/courts/${court.id}/availability?date=${encodeURIComponent(date)}`,
          ),
        );
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    },
    [court.id, date],
  );
  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);
  const selected = availability?.slots?.find(item => item.startTime === slot);
  const duration = selected
    ? Number(selected.endTime.slice(0, 2)) * 60 +
      Number(selected.endTime.slice(3)) -
      (Number(selected.startTime.slice(0, 2)) * 60 +
        Number(selected.startTime.slice(3)))
    : court.slotDurationMinutes;
  const groundFee = Math.round((Number(court.hourlyPricePKR) * duration) / 60);
  const selectedAddOns = rentable
    .map(item => ({ item, quantity: Number(addOns[item.id] || 0) }))
    .filter(entry => entry.quantity > 0);
  const addOnsTotal = selectedAddOns.reduce(
    (sum, entry) =>
      sum + Math.round(Number(entry.item.unitPricePKR)) * entry.quantity,
    0,
  );
  const estimate = groundFee + addOnsTotal;
  function submitBooking(event) {
    if (bookingStep === 'addons') {
      event.preventDefault();
      setBookingStep('checkout');
      return;
    }
    book(event);
  }
  async function book(event) {
    event.preventDefault();
    if (
      !selected?.available ||
      (paymentMode === 'BANK_TRANSFER' && !bankInstructions)
    )
      return;
    setSubmitting(true);
    setError('');
    setNotice('');
    const body = {
      courtId: court.id,
      date,
      startTime: selected.startTime,
      endTime: selected.endTime,
      addOns: Object.entries(addOns)
        .filter(([, quantity]) => Number(quantity) > 0)
        .map(([equipmentId, quantity]) => ({
          equipmentId,
          quantity: Number(quantity),
        })),
      paymentMode,
    };
    try {
      if (!bookingIdempotencyKey.current)
        bookingIdempotencyKey.current =
          globalThis.crypto?.randomUUID?.() ||
          `web-booking-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const result = await apiRequest('/bookings', {
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': bookingIdempotencyKey.current },
      });
      const booking = result?.booking;
      if (!booking?.id)
        throw new Error(
          'The server response did not include a booking confirmation. Refresh your bookings before retrying.',
        );
      bookingIdempotencyKey.current = '';
      if (
        paymentMode === 'BANK_TRANSFER' &&
        Number(booking.totalPaisa || 0) > 0
      ) {
        const transfer =
          result.payment ||
          (booking.payments || []).find(
            item => item.method === 'BANK_TRANSFER',
          );
        if (!transfer?.id)
          throw new Error(
            'The booking was created, but the bank transfer payment was not returned. Open My bookings before retrying.',
          );
        setReservedBooking(booking);
        setBankPayment(transfer);
        setReceiptUploaded(false);
        setNotice(
          'The slot is held while you upload the transfer receipt. After submission, confirm to open the booking details.',
        );
        await loadAvailability();
        return;
      }
      setNotice(
        `Booking ${booking.id} created · ${booking.status.replaceAll(
          '_',
          ' ',
        )} · ${money(booking.totalPKR)} total. Payment: ${booking.paymentStatus
          .replaceAll('_', ' ')
          .toLowerCase()}.`,
      );
      setSlot(null);
      await loadAvailability();
    } catch (e) {
      setError(e.message);
      await loadAvailability(true);
    } finally {
      setSubmitting(false);
    }
  }
  async function submitReceipt(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.receipt.files?.[0];
    if (!file || !bankPayment?.id) return;
    setReceiptBusy(true);
    setError('');
    try {
      await uploadPaymentReceipt(bankPayment.id, file);
      setReceiptUploaded(true);
      setNotice(
        'Receipt submitted for vendor review. This does not mark the payment as paid.',
      );
      form.reset();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setReceiptBusy(false);
    }
  }
  return (
    <Card className="court-booking">
      <div className="court-title">
        <div>
          <h3>{court.name}</h3>
          <p>
            <SportLabel sport={court.sport} /> · {court.indoorOutdoor} ·{' '}
            {court.surface} · {court.conditionRating}/5 condition
          </p>
        </div>
        <strong>
          {money(court.hourlyPricePKR)}
          <small> / hour</small>
        </strong>
      </div>
      <div className="court-meta">
        <span>
          <Icon name="clock" size={15} />
          {court.openingTime}–{court.closingTime}
        </span>
        <span>
          <Icon name="calendar" size={15} />
          {court.slotDurationMinutes} min slots
        </span>
        <span>
          <Icon name="calendarCheck" size={15} />
          {court.availableDays?.join(', ')}
        </span>
      </div>
      <div className="booking-controls">
        <Field
          id={`date-${court.id}`}
          label="Date"
          type="date"
          min={dateToday()}
          value={date}
          onChange={e => {
            bookingIdempotencyKey.current = '';
            setDate(e.target.value);
          }}
        />
        <Button
          variant="secondary"
          type="button"
          disabled={loading}
          onClick={loadAvailability}
        >
          {loading ? 'Checking…' : 'Check availability'}
        </Button>
      </div>
      {error && <ErrorNotice message={error} retry={loadAvailability} />}
      {availability && (
        <>
          <p className="slot-caption">
            {availability.isOpen
              ? `Available times for ${date} · venue time ${availability.timeZone}`
              : 'This court is closed on the selected day.'}
          </p>
          {availability.isOpen && (
            <div className="slot-list">
              {availability.slots?.map(item => (
                <button
                  type="button"
                  key={item.startTime}
                  disabled={!item.available}
                  aria-pressed={slot === item.startTime}
                  className={`slot-option${
                    slot === item.startTime ? ' selected' : ''
                  }${!item.available ? ' unavailable' : ''}`}
                  title={item.reason || item.status}
                  onClick={() => {
                    bookingIdempotencyKey.current = '';
                    setSlot(item.startTime);
                    setBookingStep('addons');
                  }}
                >
                  {item.startTime}–{item.endTime}
                  {!item.available && <small> · Unavailable</small>}
                </button>
              ))}
            </div>
          )}
          {availability.isOpen && availability.slots?.length === 0 && (
            <p>No future slots for this date.</p>
          )}
        </>
      )}
      {slot && selected && !reservedBooking && (
        <form
          className={`booking-form booking-step-${bookingStep}`}
          onSubmit={submitBooking}
        >
          <div className="booking-step-heading">
            <span className="booking-step-mark">
              {bookingStep === 'addons' ? '1' : '2'}
            </span>
            <div>
              <span className="account-kicker">
                {bookingStep === 'addons' ? 'Step 1 of 2' : 'Step 2 of 2'}
              </span>
              <h4>
                {bookingStep === 'addons'
                  ? 'Add equipment'
                  : 'Review your booking'}
              </h4>
              <p>
                {date} · {selected.startTime}–{selected.endTime} · {court.name}
              </p>
            </div>
          </div>
          {bookingStep === 'addons' ? (
            <>
              {rentable.length > 0 ? (
                <div className="addon-list">
                  <div className="addon-list-heading">
                    <div>
                      <strong>Equipment rental</strong>
                      <small>
                        Add any extras for your session. You can leave
                        everything at zero.
                      </small>
                    </div>
                    <span>{rentable.length} available</span>
                  </div>
                  {rentable.map(item => (
                    <label key={item.id}>
                      <span className="addon-icon" aria-hidden="true">
                        <Icon
                          name={addOnIcon(item.name, item.sport || court.sport)}
                          size={20}
                        />
                      </span>
                      <span>
                        <strong>{item.name}</strong>
                        <small>
                          {money(item.unitPricePKR)} each ·{' '}
                          {item.quantityAvailable} available
                        </small>
                      </span>
                      <input
                        type="number"
                        min="0"
                        max={Math.min(100, item.quantityAvailable)}
                        value={addOns[item.id] || 0}
                        onChange={e => {
                          bookingIdempotencyKey.current = '';
                          setAddOns(current => ({
                            ...current,
                            [item.id]: e.target.value,
                          }));
                        }}
                        aria-label={`${item.name} quantity`}
                      />
                    </label>
                  ))}
                </div>
              ) : (
                <div className="addon-empty">
                  <strong>No equipment rentals available</strong>
                  <span>You can continue to review your court booking.</span>
                </div>
              )}
              <div className="booking-step-total">
                <span>Extras subtotal</span>
                <strong>{money(addOnsTotal)}</strong>
              </div>
              <div className="booking-step-actions">
                <span>
                  Selected slot: {selected.startTime}–{selected.endTime}
                </span>
                <Button
                  type="button"
                  onClick={() => setBookingStep('checkout')}
                >
                  Continue to checkout
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="booking-price-summary">
                <div>
                  <span>Court fee · {duration} minutes</span>
                  <strong>{money(groundFee)}</strong>
                </div>
                {selectedAddOns.map(({ item, quantity }) => (
                  <div key={item.id}>
                    <span>
                      {item.name} × {quantity}
                    </span>
                    <strong>
                      {money(Math.round(Number(item.unitPricePKR)) * quantity)}
                    </strong>
                  </div>
                ))}
                <div className="booking-price-total">
                  <span>Estimated total</span>
                  <strong>{money(estimate)}</strong>
                </div>
              </div>
              <p className="estimate-note">
                The server confirms availability and calculates the final price
                when you book.
              </p>
              <label
                className="discovery-field"
                htmlFor={`payment-${court.id}`}
              >
                Payment option
                <select
                  id={`payment-${court.id}`}
                  value={paymentMode}
                  onChange={e => {
                    bookingIdempotencyKey.current = '';
                    setPaymentMode(e.target.value);
                  }}
                >
                  <option value="ONLINE">
                    Online payment (pending until paid)
                  </option>
                  <option value="PAY_AT_VENUE">
                    Pay at venue (amount due there)
                  </option>
                  <option value="BANK_TRANSFER">
                    Bank transfer (receipt and vendor review required)
                  </option>
                </select>
              </label>
              {paymentMode === 'BANK_TRANSFER' && (
                <div className="feature-note">
                  {bankInstructionsLoading ? (
                    <p>Loading the vendor’s bank details…</p>
                  ) : bankInstructionsError ? (
                    <p role="alert">
                      {bankInstructionsError}. Ask the vendor to configure
                      active bank details before selecting bank transfer.
                    </p>
                  ) : (
                    bankInstructions && (
                      <>
                        <strong>{bankInstructions.bankName}</strong>
                        <p>Account title · {bankInstructions.accountTitle}</p>
                        {bankInstructions.iban && (
                          <p>IBAN · {bankInstructions.iban}</p>
                        )}
                        {bankInstructions.accountNumber && (
                          <p>
                            Account number · {bankInstructions.accountNumber}
                          </p>
                        )}
                        {bankInstructions.instructions && (
                          <p>{bankInstructions.instructions}</p>
                        )}
                      </>
                    )
                  )}
                </div>
              )}
              <div className="booking-step-actions">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setBookingStep('addons')}
                >
                  Back to equipment
                </Button>
                <Button
                  type="submit"
                  disabled={
                    submitting ||
                    (paymentMode === 'BANK_TRANSFER' &&
                      (!bankInstructions || bankInstructionsLoading))
                  }
                >
                  {submitting
                    ? 'Sending booking…'
                    : paymentMode === 'BANK_TRANSFER'
                    ? 'Reserve slot & continue to receipt'
                    : `Confirm booking · ${money(estimate)}`}
                </Button>
              </div>
            </>
          )}
        </form>
      )}
      {reservedBooking && (
        <div className="bank-receipt-panel">
          <h4>Transfer receipt</h4>
          <p>
            Booking {reservedBooking.id.slice(0, 8)} is holding this slot.
            Upload proof for{' '}
            {money(Number(bankPayment?.amountPaisa || 0) / 100)}.
          </p>
          <form onSubmit={submitReceipt}>
            <label>
              Receipt file (PDF, JPG or PNG, max 5 MB)
              <input
                type="file"
                name="receipt"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                required
              />
            </label>
            <Button type="submit" variant="secondary" disabled={receiptBusy}>
              {receiptBusy ? 'Uploading receipt…' : 'Upload receipt'}
            </Button>
          </form>
          <Button
            type="button"
            disabled={!receiptUploaded}
            onClick={() => navigate(`/player/bookings/${reservedBooking.id}`)}
          >
            {receiptUploaded ? 'Confirm booking' : 'Upload receipt to continue'}
          </Button>
        </div>
      )}
      {notice && (
        <div className="form-message form-message-success" role="status">
          {notice} <Link to="/player/bookings">View bookings</Link>
        </div>
      )}
    </Card>
  );
}

function ReviewsSection({
  publicMode,
  venueId,
  reviews,
  completedBookings,
  bookingLoading,
  bookingLoadError,
  refreshBookings,
  onReviewAdded,
}) {
  const [bookingId, setBookingId] = useState('');
  const [stars, setStars] = useState('5');
  const [comment, setComment] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  async function submit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await apiRequest(`/venues/${venueId}/reviews`, {
        method: 'POST',
        body: { bookingId, stars: Number(stars), comment: comment.trim() },
      });
      setSuccess('Your review was submitted.');
      setBookingId('');
      setComment('');
      setReviewOpen(false);
      await onReviewAdded();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const reviewedBookingIds = new Set(
    (reviews?.items || []).map(item => item.bookingId).filter(Boolean),
  );
  const reviewableBookings = completedBookings.filter(
    item => !reviewedBookingIds.has(item.id),
  );
  return (
    <section className="detail-section reviews-section">
      <div className="section-heading">
        <div>
          <p className="account-kicker">Player feedback</p>
          <h2>
            Reviews{' '}
            <Rating
              average={reviews?.ratingAverage}
              count={reviews?.ratingCount}
            />
          </h2>
        </div>
        {!publicMode && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => setReviewOpen(open => !open)}
          >
            {reviewOpen ? 'Close review form' : 'Write a review'}
          </Button>
        )}
      </div>
      {reviews?.items?.length ? (
        <div className="review-list">
          {reviews.items.map(review => (
            <Card className="review-card" key={review.id}>
              <div className="review-heading">
                <strong>{review.playerName}</strong>
                <span>
                  {'★'.repeat(review.stars)}
                  {'☆'.repeat(5 - review.stars)}
                </span>
                <time dateTime={review.createdAt}>
                  {new Date(review.createdAt).toLocaleDateString()}
                </time>
              </div>
              <p>{review.comment}</p>
              {review.vendorReply && (
                <div className="review-reply">
                  <strong>Reply from the venue</strong>
                  {review.vendorRepliedAt && (
                    <time dateTime={review.vendorRepliedAt}>
                      {new Date(review.vendorRepliedAt).toLocaleDateString()}
                    </time>
                  )}
                  <p>{review.vendorReply}</p>
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <p>
          {reviews
            ? 'No reviews yet. Completed PlaySpot bookings can leave the first one.'
            : 'Reviews could not be loaded.'}
        </p>
      )}
      {reviewOpen && (
        <Card className="review-form-card">
          <div className="review-form-heading">
            <div>
              <h3>Write a review</h3>
              <p>
                Choose a completed booking at this venue. Reviews must be at
                least 8 characters.
              </p>
            </div>
            <Button
              type="button"
              variant="quiet"
              disabled={bookingLoading}
              onClick={refreshBookings}
            >
              {bookingLoading ? 'Checking…' : 'Refresh visits'}
            </Button>
          </div>
          {bookingLoadError ? (
            <>
              <ErrorNotice
                message={`Could not check your completed bookings: ${bookingLoadError}`}
              />
              <Button
                type="button"
                variant="secondary"
                disabled={bookingLoading}
                onClick={refreshBookings}
              >
                Retry completed bookings
              </Button>
            </>
          ) : bookingLoading ? (
            <p className="field-hint">Checking completed bookings…</p>
          ) : reviewableBookings.length ? (
            <form className="review-form" onSubmit={submit}>
              <label
                className="discovery-field"
                htmlFor={`review-booking-${venueId}`}
              >
                Completed booking
                <select
                  id={`review-booking-${venueId}`}
                  required
                  value={bookingId}
                  onChange={e => setBookingId(e.target.value)}
                >
                  <option value="">Select a booking</option>
                  {reviewableBookings.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.date ||
                        (item.startsAt
                          ? new Date(item.startsAt).toLocaleDateString()
                          : 'Completed visit')}{' '}
                      ·{' '}
                      {item.groundName ||
                        item.courtName ||
                        item.court?.name ||
                        'Court'}{' '}
                      · {item.id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
              <label
                className="discovery-field"
                htmlFor={`review-stars-${venueId}`}
              >
                Rating
                <select
                  id={`review-stars-${venueId}`}
                  value={stars}
                  onChange={e => setStars(e.target.value)}
                >
                  {[5, 4, 3, 2, 1].map(value => (
                    <option key={value} value={value}>
                      {value} stars
                    </option>
                  ))}
                </select>
              </label>
              <label
                className="discovery-field"
                htmlFor={`review-comment-${venueId}`}
              >
                Your review
                <textarea
                  id={`review-comment-${venueId}`}
                  minLength={8}
                  maxLength={2000}
                  rows={4}
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  required
                />
              </label>
              <Button
                type="submit"
                disabled={busy || comment.trim().length < 8 || !bookingId}
              >
                {busy ? 'Submitting…' : 'Submit review'}
              </Button>
            </form>
          ) : completedBookings.length ? (
            <p className="field-hint">
              You’ve already reviewed every completed booking at this venue.
            </p>
          ) : (
            <div className="review-eligibility">
              <p className="field-hint">
                A completed booking at this venue is required before a review
                can be submitted.
              </p>
              <div className="button-row">
                <Button as={Link} to="/player/bookings" variant="secondary">
                  View my bookings
                </Button>
                <Button
                  type="button"
                  variant="quiet"
                  disabled={bookingLoading}
                  onClick={refreshBookings}
                >
                  Check again
                </Button>
              </div>
            </div>
          )}
          {error && <ErrorNotice message={error} />}
          {success && (
            <div role="status" className="form-message form-message-success">
              {success}
            </div>
          )}
        </Card>
      )}
    </section>
  );
}

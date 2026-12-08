import { useEffect, useState } from "react";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
  ZoomControl,
} from "react-leaflet";
import { divIcon } from "leaflet";
import { useLanguage } from "../../i18n";
import "leaflet/dist/leaflet.css";

const CHIMBOTE_CENTER = [-9.075, -78.594];
const LOCAL_CATEGORIES = [
  { label: "Restaurante", color: "#e56b32", icon: "🍽️", matches: /restaurante|gastronom|comida|cevich|bar|caf[eé]/ },
  { label: "Hotel", color: "#7657c7", icon: "🛏️", matches: /hotel|hostal|hospedaje|alojamiento/ },
  { label: "Tour", color: "#008f9c", icon: "🧭", matches: /tour|playa|excursi[oó]n|gu[ií]a|turismo/ },
  { label: "Tienda", color: "#25864d", icon: "🛍️", matches: /tienda|comercio|bodega|mercado/ },
  { label: "Mirador", color: "#d99b18", icon: "🏞️", matches: /mirador|atractivo|cultural|museo|plaza|parque/ },
  { label: "Servicio", color: "#2875c7", icon: "🧰", matches: /servicio|transporte|taxi|colectivo/ },
];

function getCategory(location) {
  const category = `${location.type ?? ""} ${location.categoria ?? ""} ${location.tipo_local ?? ""}`.toLowerCase();
  return LOCAL_CATEGORIES.find(({ matches }) => matches.test(category))
    ?? { label: "Otro local", color: "#087eaa", icon: "📍" };
}

function createCategoryIcon(category, isActive) {
  return divIcon({
    className: "local-map-div-icon",
    html: `<span class="local-map-marker${isActive ? " is-active" : ""}" style="--marker-color:${category.color}"><span>${category.icon}</span></span>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -22],
  });
}

function MapPositionController({ position, fitPositions, zoomToPosition = false }) {
  const map = useMap();
  const fitKey = fitPositions?.map(([latitude, longitude]) => `${latitude},${longitude}`).join("|") ?? "";

  useEffect(() => {
    if (zoomToPosition && position) {
      map.flyTo(position, 17, { duration: 1.1 });
    } else if (fitPositions?.length > 1) {
      map.fitBounds(fitPositions, { padding: [48, 48], maxZoom: 14 });
    } else if (fitPositions?.length === 1) {
      map.setView(fitPositions[0], 14);
    } else if (position) {
      map.flyTo(position, 14, { duration: 1.2 });
    }
  }, [map, position?.[0], position?.[1], fitKey, zoomToPosition]);

  return null;
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click: ({ latlng }) => onMapClick?.(latlng.lat, latlng.lng),
  });

  return null;
}

function getLocationPosition(location) {
  if (Number.isFinite(location?.latitude) && Number.isFinite(location?.longitude)) {
    return [location.latitude, location.longitude];
  }

  return null;
}

export default function RealMap({
  locations = [],
  activeLocation,
  onSelectLocation = () => {},
  showToolbar = true,
  locationEnabled = true,
  onToggleLocation = () => {},
  focusActiveLocation = false,
  fitLocations = false,
  zoomToActiveLocation = false,
  showUserMarker = true,
  requestUserLocation = true,
  showCategoryLegend = false,
  routeLine = [],
  onMapClick,
}) {
  const { t } = useLanguage();
  const [userPosition, setUserPosition] = useState(null);
  const [locationError, setLocationError] = useState("");

  useEffect(() => {
    if (!locationEnabled || !requestUserLocation) {
      setUserPosition(null);
      setLocationError("");
      return undefined;
    }

    if (!navigator.geolocation) {
      setLocationError("Tu navegador no permite obtener la ubicación.");
      return undefined;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUserPosition([coords.latitude, coords.longitude]);
        setLocationError("");
      },
      () => setLocationError("Activa el permiso de ubicación para mostrarte en el mapa."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, [locationEnabled, requestUserLocation]);

  const center = userPosition ?? CHIMBOTE_CENTER;
  const mapFocus = (focusActiveLocation || zoomToActiveLocation)
    ? getLocationPosition(activeLocation)
    : userPosition;
  const fitPositions = fitLocations
    ? locations.map(getLocationPosition).filter(Boolean)
    : null;

  return (
    <div className="real-map-wrapper">
      {locationEnabled ? (
        <MapContainer
          center={center}
          zoom={13}
          maxZoom={19}
          zoomControl={false}
          className="real-map"
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxNativeZoom={19}
            maxZoom={19}
          />
          <ZoomControl position="topright" />
          <MapPositionController
            position={mapFocus}
            fitPositions={fitPositions}
            zoomToPosition={zoomToActiveLocation}
          />
          {onMapClick && <MapClickHandler onMapClick={onMapClick} />}

          {showUserMarker && userPosition && (
            <CircleMarker
              center={userPosition}
              radius={9}
              pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#087eaa", fillOpacity: 1 }}
            >
              <Popup>{t("Tu ubicación actual")}</Popup>
            </CircleMarker>
          )}

          {routeLine.length > 1 && (
            <Polyline
              positions={routeLine}
              pathOptions={{ color: "#0d7ca8", weight: 5, opacity: 0.9, lineCap: "round" }}
            />
          )}

          {locations.map((location) => {
            const position = getLocationPosition(location);
            if (!position) return null;
            const isActive = activeLocation?.name === location.name;
            const categoryInfo = location.kind === "start"
              ? { label: "Inicio", color: "#16836f", icon: "🚩" }
              : getCategory(location);
            const category = location.type ?? location.categoria ?? location.tipo_local;

            return (
              <Marker
                key={location.name}
                position={position}
                icon={createCategoryIcon(categoryInfo, isActive)}
                eventHandlers={{ click: () => onSelectLocation(location) }}
              >
                <Popup>
                  <strong>{location.name}</strong>
                  <br />
                  {category && <>{t(category)}<br /></>}
                  {location.address}
                </Popup>
              </Marker>
            );
          })}
          {showCategoryLegend && (
            <div className="real-map-category-legend" aria-label={t("Leyenda de categorías")} role="list">
              {LOCAL_CATEGORIES.map(({ label, color, icon }) => (
                <span key={label} role="listitem">
                  <i style={{ backgroundColor: color }}>{icon}</i>
                  {t(label)}
                </span>
              ))}
            </div>
          )}
        </MapContainer>
      ) : (
        <div className="location-paused">
          <div className="location-paused-icon">⌁</div>
          <div>
            <strong>{t("Ubicación en Pausa")}</strong>
            <p>{t("Explora la información de la bahía y activa tu GPS para navegar en vivo con tus rutas a pie o en combi.")}</p>
          </div>
          <button onClick={onToggleLocation}>{t("◉ Reactivar Navegación GPS")}</button>
        </div>
      )}
      {showToolbar && (
        <div className="real-map-toolbar">
          <span className="real-map-destination">
            ● {t("Destino:")} {activeLocation?.name ?? t("Selecciona un lugar")}
          </span>
          {locationError && <small>{t(locationError)}</small>}
          {!userPosition && !locationError && <small>{t("Solicitando tu ubicación...")}</small>}
        </div>
      )}
    </div>
  );
}

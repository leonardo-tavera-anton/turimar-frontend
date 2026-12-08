import { useEffect, useMemo, useState } from "react";
import "./Dashboard.css";
import ResultadosBusqueda from "./ResultadosBusqueda";
import RouteCreator from "./RouteCreator";
import RealMap from "../components/dashboard/RealMap";
import { supabase } from "../supabaseClient";
import PerfilCuenta from "./PerfilCuenta";
import { getLocalMenu, getPublicLocals } from "../services/localService";
import { getPublicRoutes } from "../services/routeService";
import { getDrivingRoute } from "../services/directionsService";
import { useLanguage } from "../i18n";
import turimarLogo from "../assets/Turi.Mar.Logo.png";
import routeMapIcon from "../assets/route-map-icon.svg";
import exploreGlobeIcon from "../assets/explore-globe-icon.svg";
import locationPin from "../assets/location-pin.png";
import pelicanoImage from "../assets/Gemini_Generated_Pelicano.jpg";
import cevicheriasImage from "../assets/Cevicherias_Cangrejo.jpg";
import atractivosImage from "../assets/Atractivos_Lobo_Marino.jpg";
import pasajesImage from "../assets/Pasajes_Gaviota.jpg";
import playasImage from "../assets/Ruta_Playas_Delfin.jpg";
import eventosImage from "../assets/Eventos_Pato.jpg";
import hostalesImage from "../assets/Hostales_Tortuga.jpg";
import puntosComidaImage from "../assets/Puntos_Comida_Nutria.jpg";
import communityPelicansImage from "../assets/Gemini_Generate_4_Pelicanos.jpg";
import BeachFooter from "../components/BeachFooter";

// Datos de las tarjetas que se muestran en la pantalla principal.
// Cada tarjeta abre la lista de lugares de su propia categoría.
const guides = [
  {
    image: pelicanoImage,
    imageAlt: "Pelícano en una playa costera",
    tag: "Pelícano de Bahía",
    color: "blue",
    title: "Plan de Ruta",
    text: "Arma tu recorrido entre Caleta Colorada, Vesique y la bahía costera.",
    details: ["Vesique & Colorada", "Vivero Forestal"],
    action: "Ver Rutas",
  },
  {
    image: cevicheriasImage,
    imageAlt: "Cangrejo chef en una cocina preparando ceviche",
    icon: "🦑",
    tag: "Cangrejo & Anchoveta",
    color: "orange",
    title: "Cevicherías",
    text: "El pescado más fresco: cebiche de cabrilla y conchitas a la chalaca.",
    note: "Top recomendado:",
    action: "Explorar",
  },
  {
    image: atractivosImage,
    imageAlt: "Lobo marino en la plaza de Chimbote",
    icon: "🏛️",
    tag: "Lobo Marino Costero",
    color: "indigo",
    title: "Atractivos Turísticos",
    text: "Cerro de la Paz, Museo Huaca San Pedro, Vivero Forestal y Malecón.",
    details: ["Huaca San Pedro", "Mirador de la Paz"],
    extra: ["Cultura Mochica", "Vista 360°"],
    action: "Explorar",
  },
  {
    image: pasajesImage,
    imageAlt: "Gaviota en una terminal de buses",
    icon: "🚌",
    tag: "Gaviota Gris Costera",
    color: "slate",
    title: "Pasajes & Colectivos",
    text: "Combis y colectivos: Línea 50, Línea 31. Al Nuevo Chimbote y Vesique.",
    details: ["Chimbote ⇄ N. Chimbote", "Colectivo Vesique"],
    extra: ["S/ 2.50", "S/ 5.00"],
    action: "Calcular Rutas",
  },
  {
    image: playasImage,
    imageAlt: "Delfín en una playa de la costa",
    icon: "🏖️",
    tag: "Delfín Nariz Botella",
    color: "cyan",
    title: "Ruta de Playas",
    text: "Kayak tranquilo en Samanco, paseos en bote y olas en El Dorado.",
    details: ["Botes y kayak disponibles"],
    action: "Tours Costeros",
  },
  {
    image: eventosImage,
    imageClass: "guide-banner-eventos",
    imageAlt: "Pato en una feria local",
    icon: "🎪",
    tag: "Piquero Camanay",
    color: "purple",
    title: "Eventos Locales",
    text: "Patronales en San Pedrito en Junio, peñas y bulla veras gastronómicos.",
    note: "Próximo:",
    noteText: "Feria San Pedrito · Festivales y ferias vivas",
    action: "Calendario Local",
  },
  {
    image: hostalesImage,
    imageClass: "guide-banner-hostales",
    imageAlt: "Tortuga descansando en una habitación de hotel",
    icon: "🏨",
    tag: "Tortuga Marina",
    color: "green",
    title: "Hostales",
    text: "Hospedajes frente al mar y alojamientos en Chimbote y Nuevo Chimbote.",
    details: ["Frente al Malecón", "Habitaciones con WiFi"],
    extra: ["Desde S/ 60", "24 hrs"],
    action: "Hostales",
  },
  {
    image: puntosComidaImage,
    imageClass: "guide-banner-puntos-comida",
    imageAlt: "Nutria disfrutando comida marina en un restaurante",
    icon: "🍲",
    tag: "Nutria Marina",
    color: "red",
    title: "Puntos de Comida",
    text: "Huaríques de comida criolla, caldos de mariscos, chicharronerías y café.",
    details: ["Caldos y Chifas", "Chicharrones Caleta"],
    extra: ["Mañana y noche", "Tradición"],
    action: "Descubrir",
  },
  {
    image: communityPelicansImage,
    imageClass: "guide-banner-community-locals",
    imageAlt: "Cuatro pelícanos viajeros en el malecón de Chimbote",
    icon: "⌖",
    tag: "Negocios de la comunidad",
    color: "cyan",
    title: "Locales de la comunidad",
    text: "Explora restaurantes, hospedajes, tours y servicios publicados por sus propietarios.",
    action: "Ver locales",
  },
];

function toPublicLocation(local, t = (value) => value) {
  return {
    ...local,
    name: local.nombre,
    type: local.categoria ?? local.tipo_local ?? t("Local"),
    address: local.direccion ?? t("Dirección no indicada"),
    latitude: Number(local.latitud),
    longitude: Number(local.longitud),
    image_url: local.imagen_url ?? null,
    ownerName: local.propietario_nombre ?? local.nombre_propietario ?? local.usuario?.nombre ?? local.owner?.nombre ?? "",
    price: t("Consultar"),
    rating: Number(local.promedio_estrellas ?? local.promedio_calificacion ?? 0) > 0
      ? Number(local.promedio_estrellas ?? local.promedio_calificacion).toFixed(1)
      : t("Sin reseñas"),
    ratingCount: Number(local.cantidad_calificaciones ?? 0),
    icon: "⌂",
    isCommunityLocal: true,
  };
}

function localMatchesGuide(local, guideTitle) {
  const category = `${local.categoria ?? ""} ${local.tipo_local ?? ""}`.toLowerCase();
  if (guideTitle === "Locales de la comunidad") return true;
  if (guideTitle === "Cevicherías" || guideTitle === "Puntos de Comida") {
    return /restaurante|gastronom|comida|cevich|bar|cafe/.test(category);
  }
  if (guideTitle === "Hostales") return /hotel|hostal|hospedaje|alojamiento/.test(category);
  if (guideTitle === "Ruta de Playas") return /tour|playa|marina|servicio/.test(category);
  if (guideTitle === "Atractivos Turísticos") return /mirador|atractivo|cultural|museo|tour/.test(category);
  return false;
}

// Lugares mostrados en cada guía. 
const locationsByGuide = {
  "Plan de Ruta": [
    {
      name: "Caleta Colorada",
      type: "Punto de partida",
      address: "Costa de Chimbote",
      price: "Acceso libre",
      rating: "4.8",
      icon: "🏖️",
    },
    {
      name: "Vesique",
      type: "Ruta costera",
      address: "Bahía El Ferrol",
      price: "A 15 min",
      rating: "4.7",
      icon: "🛶",
    },
    {
      name: "Vivero Forestal",
      type: "Atractivo natural",
      address: "Nuevo Chimbote",
      price: "Acceso libre",
      rating: "4.6",
      icon: "🌿",
    },
  ],
  Cevicherías: [
    {
      name: "Cevicheria Mil Sabores",
      // Coordenadas obtenidas del Plus Code WCGJ+HFX compartido por el usuario.
      latitude: -9.0731375,
      longitude: -78.568859375,
      type: "Cevichería",
      address: "Av. Precursores, Chimbote",
      price: "Desde S/ 30",
      rating: "4.8",
      icon: "🦑",
    },
    {
      name: "Cevicheria Rico Chimbote",
      type: "Mariscos",
      // Coordenadas decodificadas del Plus Code WCH4+MQ compartido por el usuario.
      latitude: -9.070875,
      longitude: -78.593125,
      address: "Jr. Enrique Palacios 701",
      price: "Desde S/ 25",
      rating: "4.2",
      icon: "🐟",
    },
    {
      name: "Cevichería Taypa",
      type: "Cocina marina",
      // Coordenadas decodificadas del Plus Code WCFH+RP compartido por el usuario.
      latitude: -9.0755,
      longitude: -78.57075,
      address: "Caleta Chimbote",
      price: "Desde S/ 22",
      rating: "4.5",
      icon: "⚓",
    },
    {
      name: "Cevicheria El Picantito",
      // Centro aproximado del Plus Code VFJG+4W en Nuevo Chimbote.
      latitude: -9.1196875,
      longitude: -78.5226875,
      type: "Cevichería",
      address: "Av. Brasil, Mz C prima, Lote 7, Nuevo Chimbote",
      price: "Consultar precio",
      rating: "3.9",
      icon: "🌶️",
    },
    {
      name: "Cevichela",
      // Coordenadas decodificadas del Plus Code VFH9+C9V en Nuevo Chimbote.
      latitude: -9.1210625,
      longitude: -78.531609375,
      type: "Cebichería",
      address: "Frente a la Plaza Mayor, Urb. Mariscal Luzuriaga Mz C Lt. 12, Nuevo Chimbote",
      price: "Consultar precio",
      rating: "4.1",
      icon: "🐟",
    },
    {
      name: "Cevicheria El Pescadito",
      // Centro aproximado del Plus Code VFJG+3X en Chimbote.
      latitude: -9.1198125,
      longitude: -78.5225625,
      type: "Cebichería",
      address: "Nuevo Chimbote 02711",
      price: "Consultar precio",
      rating: "4.4",
      icon: "🐠",
    },
  ],
  "Atractivos Turísticos": [
    {
      name: "Plaza Almirante Miguel Grau",
      latitude: -9.078296669990191,
      longitude: -78.59004909091561,
      type: "Plaza hist�rica",
      address: "Chimbote",
      price: "Acceso libre",
      rating: "4.7",
      icon: "🏛️",
    },
    {
      name: "Plaza de Armas de Chimbote",
      latitude: -9.074461920264289,
      longitude: -78.59360195987978,
      type: "Plaza principal",
      address: "Chimbote",
      price: "Acceso libre",
      rating: "4.6",
      icon: "🏛️",
    },
    {
      name: "Vivero Forestal Chimbote",
      latitude: -9.057117661594846,
      longitude: -78.59228740382939,
      type: "�rea recreativa",
      address: "Chimbote",
      price: "Acceso libre",
      rating: "4.6",
      icon: "🌿",
    },
  ],
  "Pasajes & Colectivos": [
    {
      name: "Paradero Línea 50",
      type: "Combi",
      address: "Av. Pardo, Chimbote",
      price: "S/ 2.50",
      rating: "4.4",
      icon: "🚌",
    },
    {
      name: "Colectivo Vesique",
      type: "Transporte local",
      address: "Malecón Grau",
      price: "S/ 5.00",
      rating: "4.6",
      icon: "🚐",
    },
    {
      name: "Terminal Nuevo Chimbote",
      type: "Paradero",
      address: "Panamericana Norte",
      price: "S/ 3.00",
      rating: "4.3",
      icon: "🚏",
    },
  ],
  "Ruta de Playas": [
    {
      name: "Playa Caleta Colorada",
      type: "Playa",
      address: "Litoral de Chimbote",
      price: "Acceso libre",
      rating: "4.8",
      icon: "🏖️",
    },
    {
      name: "Playa Vesique",
      type: "Balneario",
      address: "Bahía El Ferrol",
      price: "Acceso libre",
      rating: "4.7",
      icon: "🌊",
    },
    {
      name: "El Dorado",
      type: "Playa",
      address: "Costa de Áncash",
      price: "Acceso libre",
      rating: "4.5",
      icon: "🏄",
    },
  ],
  "Eventos Locales": [
    {
      name: "Plaza de Armas",
      type: "Evento cultural",
      address: "Centro de Chimbote",
      price: "Entrada libre",
      rating: "4.6",
      icon: "🎪",
    },
    {
      name: "Malecón Grau",
      type: "Festival costero",
      address: "Frente a la bahía",
      price: "Próximamente",
      rating: "4.5",
      icon: "🎶",
    },
    {
      name: "Parroquia San Pedrito",
      type: "Festividad",
      address: "Chimbote",
      price: "Entrada libre",
      rating: "4.7",
      icon: "⛪",
    },
  ],
  Hostales: [
    {
      name: "Hostal Dos Flamingos",
      type: "Hostal",
      address: "Jr. Jorge Martin Guisse 475",
      price: "S/ 65 / noche",
      rating: "4.8",
      icon: "🏨",
    },
    {
      name: "Hostal Victoria",
      type: "Albergue",
      address: "Av. Víctor Raúl Haya de la Torre",
      price: "S/ 55 / noche",
      rating: "4.5",
      icon: "🛏️",
    },
    {
      name: "Hostal Okinawa",
      type: "Hotel centro",
      address: "Jr. Leoncio Prado, Chimbote",
      price: "S/ 75 / noche",
      rating: "4.6",
      icon: "🏩",
    },
    {
      name: "Bahía Grand Pacific",
      type: "Hotel bahía",
      address: "Malecón Miguel Grau 112",
      price: "S/ 110 / noche",
      rating: "4.7",
      icon: "🌊",
    },
  ],
  "Puntos de Comida": [
    {
      name: "Caldos Don Lucho",
      type: "Caldo de mariscos",
      address: "Caleta Chimbote",
      price: "Desde S/ 15",
      rating: "4.7",
      icon: "🍲",
    },
    {
      name: "Chifas del Puerto",
      type: "Chifa",
      address: "Av. Bolognesi",
      price: "Desde S/ 18",
      rating: "4.5",
      icon: "🥡",
    },
    {
      name: "Chicharrones La Caleta",
      type: "Comida criolla",
      address: "Malecón Grau",
      price: "Desde S/ 20",
      rating: "4.6",
      icon: "🐟",
    },
  ],
};

// Imágenes de ejemplo para las tarjetas de resultados.
const resultImages = {
  "Plan de Ruta": [
    "/images/mil_sabores.jpeg",
    "/images/rico_chimbote.jpeg",
    "/images/taypa_chimbote.jpeg",
  ],
  "Cevicherías": [
    "/images/mil_sabores.jpeg",
    "/images/rico_chimbote.jpeg",
    "/images/taypa_chimbote.jpeg",
  ],
  "Atractivos Turísticos": [
    "/images/Plaza-Grau-Chimbote.jpg",
    "/images/plaza_de_armas.jpg",
    "/images/vivero_forestal.jpeg",
  ],
  "Pasajes & Colectivos": [
    "/images/rico_chimbote.jpeg",
    "/images/taypa_chimbote.jpeg",
    "/images/mil_sabores.jpeg",
  ],
  "Ruta de Playas": [
    "/images/taypa_chimbote.jpeg",
    "/images/rico_chimbote.jpeg",
    "/images/mil_sabores.jpeg",
  ],
  "Eventos Locales": [
    "/images/rico_chimbote.jpeg",
    "/images/mil_sabores.jpeg",
    "/images/taypa_chimbote.jpeg",
  ],
  Hostales: [
    "/images/mil_sabores.jpeg",
    "/images/rico_chimbote.jpeg",
    "/images/taypa_chimbote.jpeg",
    "/images/mil_sabores.jpeg",
  ],
  "Puntos de Comida": [
    "/images/mil_sabores.jpeg",
    "/images/rico_chimbote.jpeg",
    "/images/taypa_chimbote.jpeg",
  ],
};

// Descripciones que aparecen debajo del título de algunas categorías.
const resultDescriptions = {
  Cevicherías: "Sabores del mar, restaurantes verificados y cocina marina local.",
  Hostales: "Hospedajes verificados para descansar cerca de la bahía.",
  "Atractivos Turísticos": "Lugares imperdibles para conocer la historia y paisaje local.",
};

// Filtros secundarios disponibles para cada guía.
// Las pestañas de ciudad se manejan por separado dentro de ResultadosBusqueda.
const resultFilters = {
  Hostales: ["Más recomendados", "Más cercanos", "Wi-Fi", "Cochera"],
  Cevicherías: ["Más recomendados", "Más cercanos", "Vista al mar"],
  "Atractivos Turísticos": ["Más recomendados", "Más cercanos", "Acceso libre"],
};

// Renderiza una tarjeta de la pantalla principal y notifica al componente
// Dashboard qué guía seleccionó el usuario.
function GuideCard({ guide, onSelect }) {
  const { t } = useLanguage();
  return (
    <article className={`guide-card ${guide.image ? "guide-card-featured" : ""}`}>
      {guide.image && (
        <div className="guide-banner-frame">
          <img className={`guide-banner ${guide.imageClass ?? ""}`} src={guide.image} alt={t(guide.imageAlt)} />
        </div>
      )}
      {!guide.image && (
        <div className="guide-head">
          <span className="guide-icon">{guide.icon}</span>
          <span className={`guide-tag ${guide.color}`}>{t(guide.tag)}</span>
        </div>
      )}
      <h3>{t(guide.title)}</h3>
      <p>{t(guide.text)}</p>
      {guide.note && !guide.image && (
        <div className="guide-note">
          <strong>{t(guide.note)}</strong>
          <span>{t(guide.noteText)}</span>
        </div>
      )}
      {guide.details && !guide.image && (
        <div className="guide-details">
          {guide.details.map((detail, index) => (
            <div key={detail}>
              <span>•</span>
              {t(detail)}
              {guide.extra?.[index] && <b>{t(guide.extra[index])}</b>}
            </div>
          ))}
        </div>
      )}
      <button className="card-action" onClick={() => onSelect(guide)}>
        {t(guide.action)}
      </button>
    </article>
  );
}

// Muestra el radar costero, sus puntos de referencia y acciones rápidas.
function Radar({ onAction, locations, localsLoadError }) {
  const { t } = useLanguage();
  const [locationEnabled, setLocationEnabled] = useState(true);
  const [selectedLocal, setSelectedLocal] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState("");

  const toggleLocation = () => {
    const nextValue = !locationEnabled;
    setLocationEnabled(nextValue);
    onAction(nextValue ? "Ubicación activada" : "Ubicación desactivada");
  };

  const openLocal = async (local) => {
    setSelectedLocal(local);
    setMenuItems([]);
    setMenuError("");
    setMenuLoading(true);
    try {
      setMenuItems(await getLocalMenu(local.id));
    } catch (error) {
      setMenuError(`No se pudo cargar la carta: ${error.message}`);
    } finally {
      setMenuLoading(false);
    }
  };

  return (
    <section className="radar-card">
      <div className="radar-header">
        <div className="radar-title">
          <img className="radar-icon" src={locationPin} alt={t("Ubicación en el mapa")} />
          <div>
            <h2>
              {t("Mapa en Vivo de Turi-Mar")}
            </h2>
          </div>
        </div>
        <div className="radar-controls">
          <span className="radar-local-count">{localsLoadError ? t("Locales no disponibles") : t("{count} locales publicados", { count: locations.length })}</span>
          <button
            className={`gps ${locationEnabled ? "location-on" : "location-off"}`}
            onClick={toggleLocation}
          >
            {t(locationEnabled ? "Ubicación activa" : "Ubicación apagada")}
          </button>
        </div>
      </div>
      <div className={`radar-map ${selectedLocal ? "radar-map-with-sidebar" : ""}`}>
        <div className="radar-map-canvas">
          <RealMap
            locations={locations}
            activeLocation={selectedLocal}
            onSelectLocation={(location) => location.isCommunityLocal && openLocal(location)}
            showToolbar={false}
            showCategoryLegend
            locationEnabled={locationEnabled}
            onToggleLocation={toggleLocation}
          />
        </div>
        {selectedLocal && (
          <aside className="radar-local-sidebar">
            <div className="radar-local-sidebar-heading">
              <span>{t("LOCAL DEL PROPIETARIO")}</span>
              <button type="button" aria-label={t("Cerrar ficha del local")} onClick={() => setSelectedLocal(null)}>×</button>
            </div>
            <h3>{selectedLocal.name}</h3>
            <p className={`radar-local-owner ${selectedLocal.ownerName ? "" : "unavailable"}`}>
              {selectedLocal.ownerName ? t("Propietario: {owner}", { owner: selectedLocal.ownerName }) : t("Nombre del propietario no disponible")}
            </p>
            <span className="radar-local-category">{t(selectedLocal.type)}</span>
            <p>{selectedLocal.address}</p>
            {selectedLocal.descripcion && <p>{selectedLocal.descripcion}</p>}
            {selectedLocal.telefono &&             <p><b>{t("Teléfono:")}</b> {selectedLocal.telefono}</p>}
            {selectedLocal.horario && <p><b>{t("Horario:")}</b> {selectedLocal.horario}</p>}
            <div className="radar-local-menu">
              <strong>{t("Carta")}</strong>
              {menuLoading && <small>{t("Cargando platos…")}</small>}
              {menuError && <small className="radar-local-error" role="alert">{menuError}</small>}
              {!menuLoading && !menuError && menuItems.length === 0 && <small>{t("Aún no hay platos publicados.")}</small>}
              {menuItems.map((dish) => (
                <div key={dish.id ?? `${dish.nombre}-${dish.precio}`}>
                  <span><b>{dish.nombre ?? dish.name ?? t("Plato")}</b>{dish.descripcion && <small>{dish.descripcion}</small>}</span>
                  <strong>S/ {Number(dish.precio ?? 0).toFixed(2)}</strong>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}

const FULL_PALM_FRONDS = [
  [-170, 130, 0.12], [-140, 150, 0.18], [-110, 120, 0.1], [-75, 110, 0.08],
  [-40, 140, 0.15], [-10, 150, 0.25], [20, 140, 0.3], [50, 120, 0.35],
  [165, 130, 0.25], [195, 120, 0.3],
];

const HANGING_PALM_FRONDS = [
  [10, 170, 0.35], [25, 190, 0.3], [40, 175, 0.28],
  [55, 150, 0.25], [70, 130, 0.22], [90, 110, 0.2],
];

function quadraticPoint(start, control, end, t) {
  const inverse = 1 - t;
  return {
    x: inverse * inverse * start.x + 2 * inverse * t * control.x + t * t * end.x,
    y: inverse * inverse * start.y + 2 * inverse * t * control.y + t * t * end.y,
  };
}

function quadraticTangent(start, control, end, t) {
  const x = 2 * (1 - t) * (control.x - start.x) + 2 * t * (end.x - control.x);
  const y = 2 * (1 - t) * (control.y - start.y) + 2 * t * (end.y - control.y);
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

function PalmFrond({ center, angle, length, droop, dark }) {
  const radians = angle * Math.PI / 180;
  const direction = { x: Math.cos(radians), y: Math.sin(radians) };
  const end = {
    x: center.x + direction.x * length,
    y: center.y + direction.y * length + droop * length,
  };
  const control = {
    x: center.x + direction.x * length * 0.55,
    y: center.y + direction.y * length * 0.55 - droop * length * 0.15,
  };
  const colors = dark ? ["#1f6b3b", "#2a7d45"] : ["#2f8a4f", "#3a9a5a"];
  const leaflets = [[], []];

  for (let index = 1; index <= 16; index += 1) {
    const t = index / 17;
    const point = quadraticPoint(center, control, end, t);
    const tangent = quadraticTangent(center, control, end, t);
    const normal = { x: -tangent.y, y: tangent.x };
    const leafletLength = length * 0.2 * (1 - t * 0.55) + 5;

    [1, -1].forEach((side) => {
      const x = point.x + normal.x * side * leafletLength + tangent.x * leafletLength * 0.6;
      const y = point.y + normal.y * side * leafletLength + tangent.y * leafletLength * 0.6;
      leaflets[index % 2].push(`M${point.x} ${point.y}L${x} ${y}`);
    });
  }

  return (
    <g>
      <path
        d={`M${center.x} ${center.y} Q${control.x} ${control.y} ${end.x} ${end.y}`}
        fill="none"
        stroke="#3d6b2a"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {leaflets.map((segments, index) => (
        <path key={index} d={segments.join("")} fill="none" stroke={colors[index]} strokeWidth="2.2" strokeLinecap="round" />
      ))}
    </g>
  );
}

function PalmTrunk() {
  const base = { x: 170, y: 420 };
  const control = { x: 200, y: 300 };
  const crown = { x: 150, y: 150 };
  const rings = [];

  for (let index = 1; index <= 14; index += 1) {
    const point = quadraticPoint(base, control, crown, index / 15);
    const tangent = quadraticTangent(base, control, crown, index / 15);
    const normal = { x: -tangent.y, y: tangent.x };
    rings.push(
      `M${point.x - normal.x * 8} ${point.y - normal.y * 8}L${point.x + normal.x * 8} ${point.y + normal.y * 8}`,
    );
  }

  return (
    <g>
      <path
        d={`M${base.x} ${base.y} Q${control.x} ${control.y} ${crown.x} ${crown.y}`}
        fill="none"
        stroke="#8a5a2b"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <path d={rings.join("")} fill="none" stroke="#6b4423" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}

function CornerPalm({ corner }) {
  const isHanging = corner.startsWith("t");
  const isRight = corner.endsWith("r");
  const viewWidth = isHanging ? 240 : 300;
  const center = isHanging ? { x: 20, y: 20 } : { x: 150, y: 150 };
  const fronds = isHanging ? HANGING_PALM_FRONDS : FULL_PALM_FRONDS;
  const transform = isRight ? `translate(${viewWidth} 0) scale(-1 1)` : undefined;

  return (
    <svg
      className={`palm-fixed palm-${corner}`}
      viewBox={isHanging ? "0 0 240 220" : "0 0 300 420"}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <g transform={transform} style={{ filter: "drop-shadow(6px 10px 6px rgba(11, 42, 74, 0.22))" }}>
        {!isHanging && <PalmTrunk />}
        {fronds.map(([angle, length, droop], index) => (
          <PalmFrond
            key={`${corner}-${index}`}
            center={center}
            angle={angle}
            length={length}
            droop={droop}
            dark={index % (isHanging ? 2 : 3) === 0}
          />
        ))}
        {!isHanging && (
          <>
            <circle cx="143" cy="162" r="6" fill="#5a3a1e" />
            <circle cx="156" cy="166" r="6" fill="#5a3a1e" />
          </>
        )}
      </g>
    </svg>
  );
}

function CornerPalms() {
  return (
    <>
      <CornerPalm corner="tl" />
      <CornerPalm corner="tr" />
      <CornerPalm corner="bl" />
      <CornerPalm corner="br" />
    </>
  );
}

function AiRoutePreview({ rutaData, routeError, onOpen }) {
  const { t } = useLanguage();
  if (routeError && !rutaData) {
    return (
      <section className="ai-route-preview ai-route-error">
        <div>
          <span className="ai-route-kicker">{t("ASISTENTE DE RUTAS")}</span>
          <h2>{t("No pudimos preparar tu ruta personalizada")}</h2>
          <p>{routeError}</p>
        </div>
        <button onClick={onOpen}>{t("Ver rutas disponibles")}</button>
      </section>
    );
  }

  if (!rutaData) return null;

  return (
    <section className="ai-route-preview">
      <div className="ai-route-main">
        <div className="ai-route-heading">
          <span className="ai-route-icon">✦</span>
          <div>
            <span className="ai-route-kicker">{t("TU RUTA PERSONALIZADA")}</span>
            <h2>{rutaData.titulo_ruta}</h2>
          </div>
          <span className="ai-route-badge">{t("Generada por IA")}</span>
        </div>
        <p className="ai-route-description">{rutaData.descripcion}</p>
        <div className="ai-route-stats">
          <span><b>{rutaData.duracion_total_horas} h</b> {t("duración")}</span>
          <span><b>S/ {Number(rutaData.presupuesto_total_estimado).toFixed(2)}</b> {t("presupuesto estimado")}</span>
          <span><b>{rutaData.paradas?.length ?? 0}</b> {t("paradas")}</span>
        </div>
      </div>
      <div className="ai-route-stops">
        <span className="ai-route-stops-label">{t("PRIMERAS PARADAS")}</span>
        {(rutaData.paradas ?? []).slice(0, 3).map((parada) => (
          <div className="ai-route-stop" key={`${parada.orden}-${parada.nombre}`}>
            <span>{parada.orden}</span>
            <strong>{parada.nombre}</strong>
          </div>
        ))}
        <button className="ai-route-open" onClick={onOpen}>{t("Abrir ruta completa")} <span>→</span></button>
      </div>
    </section>
  );
}

// Dashboard principal. Decide si muestra las guías o los resultados
// y mantiene los avisos temporales de los botones superiores.
const communityRouteImages = {
  gastronomia: "/images/mil_sabores.jpeg",
  naturaleza: "/images/mil_sabores.jpeg",
  playa: "/images/mil_sabores.jpeg",
  cultural: "/images/mil_sabores.jpeg",
  default: "/images/mil_sabores.jpeg",
};
const EMPTY_ROUTE_POINTS = [];

function getRouteImage(category = "") {
  const normalized = (category ?? "").toLowerCase();
  if (/gastro|comida|restaurante/.test(normalized)) return communityRouteImages.gastronomia;
  if (/natur|forest|ecotur/.test(normalized)) return communityRouteImages.naturaleza;
  if (/playa|marina|caleta|costa/.test(normalized)) return communityRouteImages.playa;
  if (/cultur|historia|mirador/.test(normalized)) return communityRouteImages.cultural;
  return communityRouteImages.default;
}

function CommunityRouteDetail({ route, onBack }) {
  const { t } = useLanguage();
  const rawPoints = route.puntos ?? route.ruta_puntos ?? route.points ?? EMPTY_ROUTE_POINTS;
  const points = useMemo(() => [...rawPoints]
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
    .map((point, index) => ({
      name: point.nombre ?? point.name ?? t("Parada {index}", { index: index + 1 }),
      address: point.comentario_tramo ?? point.address ?? t("Parada {index}", { index: index + 1 }),
      latitude: Number(point.latitud ?? point.latitude),
      longitude: Number(point.longitud ?? point.longitude),
      kind: index === 0 ? "start" : "stop",
    })), [rawPoints, t]);
  const owner = route.propietario_nombre ?? route.nombre_propietario ?? route.usuario?.nombre ?? route.owner?.nombre;
  const mapPoints = useMemo(() => points.filter((point) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude)), [points]);
  const [routeLine, setRouteLine] = useState([]);
  const [routeLineError, setRouteLineError] = useState(false);

  useEffect(() => {
    if (mapPoints.length < 2) {
      setRouteLine([]);
      return undefined;
    }
    const controller = new AbortController();
    Promise.all(mapPoints.slice(0, -1).map((point, index) => getDrivingRoute(point, mapPoints[index + 1], controller.signal)))
      .then((segments) => {
        if (!controller.signal.aborted) {
          setRouteLine(segments.flatMap((segment, index) => index === 0 ? segment.coordinates : segment.coordinates.slice(1)));
          setRouteLineError(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setRouteLineError(true);
      });
    return () => controller.abort();
  }, [mapPoints]);

  return (
    <main className="public-route-detail-page">
      <header className="public-route-detail-header">
        <button type="button" onClick={onBack}>{t("← Volver a explorar")}</button>
        <span>{t("RUTA DE LA COMUNIDAD")}</span>
      </header>
      <div className="public-route-detail-heading">
        <div>
          <span>{t(route.categoria || "Ruta general")}</span>
          <h1>{route.titulo ?? route.titulo_ruta ?? route.title ?? t("Ruta de la comunidad")}</h1>
          {route.mostrar_propietario !== false && owner && <p>{t("Compartida por {owner}", { owner })}</p>}
          {route.descripcion && <p>{route.descripcion}</p>}
        </div>
        <strong>{t("{count} paradas", { count: points.length })}</strong>
      </div>
      <div className="public-route-detail-layout">
        <section className="public-route-detail-map" aria-label={t("Mapa de la ruta")}>
          {mapPoints.length ? <><RealMap locations={mapPoints} routeLine={routeLine} fitLocations showUserMarker={false} requestUserLocation={false} showToolbar={false} />{routeLineError && <small className="public-route-map-status">{t("Se muestran las paradas; no se pudo trazar el camino.")}</small>}</> : <p>{t("Esta ruta no tiene coordenadas disponibles para mostrar el mapa.")}</p>}
        </section>
        <section className="public-route-stops-panel">
          <h2>{t("Recorrido")}</h2>
          {points.length ? <ol>{points.map((point, index) => (
            <li key={`${point.name}-${index}`}><span>{index + 1}</span><div><strong>{point.name}</strong>{point.address && <small>{point.address}</small>}</div></li>
          ))}</ol> : <p>{t("Esta ruta aún no tiene paradas publicadas.")}</p>}
        </section>
      </div>
    </main>
  );
}

function CommunityRouteList({ routes, onBack, onSelect }) {
  const { t } = useLanguage();
  return (
    <main className="community-route-list-page">
      <header className="public-route-detail-header">
        <button type="button" onClick={onBack}>{t("← Volver al inicio")}</button>
        <span>{t("EXPLORA TURI-MAR")}</span>
      </header>
      <div className="community-route-list-heading">
        <div><span>{t("RECORRIDOS COMPARTIDOS")}</span><h1>{t("Rutas de la comunidad")}</h1><p>{t("Elige un recorrido para ver sus paradas y el mapa.")}</p></div>
        <strong>{t("{count} rutas", { count: routes.length })}</strong>
      </div>
      {routes.length ? <div className="community-route-list-grid">
        {routes.map((route) => {
          const stops = route.puntos ?? route.ruta_puntos ?? route.points ?? [];
          const owner = route.propietario_nombre ?? route.nombre_propietario ?? route.usuario?.nombre ?? route.owner?.nombre;
          return <button className="community-route-list-card" key={route.id ?? route.ruta_id} onClick={() => onSelect(route)}>
            <span className="community-route-list-image" style={{ backgroundImage: `url("${getRouteImage(route.categoria)}")` }} />
            <span className="community-route-list-copy"><small>{t(route.categoria || "Ruta general")}</small><strong>{route.titulo ?? route.titulo_ruta ?? route.title ?? t("Ruta de la comunidad")}</strong>{route.mostrar_propietario !== false && owner && <span>{t("Por {owner}", { owner })}</span>}<span>{t(stops.length === 1 ? "parada" : "paradas")}</span></span>
            <span className="community-route-list-open">{t("Ver recorrido →")}</span>
          </button>;
        })}
      </div> : <p className="community-section-status">{t("Todavía no hay rutas públicas para mostrar.")}</p>}
    </main>
  );
}

export default function Dashboard({ onLogout, rutaData, routeError }) {
  const { t } = useLanguage();
  const [selectedGuide, setSelectedGuide] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [communityLocals, setCommunityLocals] = useState([]);
  const [localsLoadError, setLocalsLoadError] = useState("");
  const [publicRoutes, setPublicRoutes] = useState([]);
  const [routesLoadError, setRoutesLoadError] = useState("");
  const [selectedPublicRoute, setSelectedPublicRoute] = useState(null);
  const [showCommunityRouteList, setShowCommunityRouteList] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (active) setProfile(user);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getPublicRoutes()
      .then((routes) => { if (active) setPublicRoutes(routes); })
      .catch((error) => { if (active) setRoutesLoadError(error.message); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getPublicLocals()
      .then((locals) => {
        if (active) setCommunityLocals(locals);
      })
      .catch((error) => {
        if (active) setLocalsLoadError(error.message);
      });
    return () => { active = false; };
  }, []);

  if (profileOpen) {
    return <PerfilCuenta profile={profile} onProfileUpdated={setProfile} onBack={() => setProfileOpen(false)} />;
  }
  if (selectedPublicRoute) {
    return <CommunityRouteDetail route={selectedPublicRoute} onBack={() => setSelectedPublicRoute(null)} />;
  }
  if (showCommunityRouteList) {
    return <CommunityRouteList routes={publicRoutes} onBack={() => setShowCommunityRouteList(false)} onSelect={setSelectedPublicRoute} />;
  }
  if (selectedGuide)
    if (selectedGuide.title === "Plan de Ruta") {
      return (
        <RouteCreator
          onBack={() => setSelectedGuide(null)}
          rutaData={rutaData}
          routeError={routeError}
        />
      );
    }

  if (selectedGuide)
    return (
      <ResultadosBusqueda
        guide={selectedGuide}
        locationsByGuide={locationsByGuide}
        communityLocations={communityLocals
          .filter((local) => localMatchesGuide(local, selectedGuide.title))
          .map((local) => toPublicLocation(local, t))}
        resultImages={resultImages}
        resultDescriptions={resultDescriptions}
        resultFilters={resultFilters}
        onBack={() => setSelectedGuide(null)}
      />
    );
  return (
    <div className="turimar-page">
      <CornerPalms />
      <header className="topbar">
        <button className="brand">
          <img className="topbar-brand-logo" src={turimarLogo} alt="Turi-Mar" />
        </button>
        <nav>
          <button className="logout" onClick={onLogout}>
            {t("Salir")}
          </button>
          <button
            className="routes"
            onClick={() => setSelectedGuide({ title: "Plan de Ruta" })}
          >
            ⌯ {t("Mis Rutas")}
          </button>
          <button
            className="avatar profile-trigger"
            aria-label={t("Abrir perfil")}
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen((open) => !open)}
          >
            {profile?.user_metadata?.avatar_url
              ? <img className="profile-trigger-image" src={profile.user_metadata.avatar_url} alt="" />
              : (profile?.user_metadata?.full_name || profile?.email || "JR").slice(0, 2).toUpperCase()}
          </button>
          {profileOpen && (
            <div className="profile-menu">
              <strong>{profile?.user_metadata?.full_name || t("Tu perfil")}</strong>
              <span>{profile?.email || t("Sesión de Turi-Mar")}</span>
              <button onClick={onLogout}>{t("Cerrar sesión")}</button>
            </div>
          )}
        </nav>
      </header>
      <main className="content">
        <section className="dashboard-welcome" aria-labelledby="dashboard-welcome-title">
          <div className="dashboard-welcome-copy">
            <span className="dashboard-welcome-kicker">{t("TU PRÓXIMA AVENTURA EMPIEZA AQUÍ")}</span>
            <h1 id="dashboard-welcome-title">
              {t("Hola")}{profile?.user_metadata?.full_name ? `, ${profile.user_metadata.full_name.split(" ")[0]}` : ""}.<br />
              {t("La bahía te espera.")}
            </h1>
            <p>{t("Encuentra sabores locales, rincones con historia y rutas hechas para disfrutar a tu ritmo.")}</p>
            <div className="dashboard-welcome-actions">
              <button type="button" onClick={() => setSelectedGuide({ title: "Plan de Ruta" })}>{t("Crear mi ruta")} <img src={routeMapIcon} alt="" /></button>
              <a href="#guides">{t("Explorar guías")} <img src={exploreGlobeIcon} alt="" /></a>
            </div>
          </div>
          <div className="dashboard-welcome-art" aria-hidden="true">
            <span className="welcome-sun" />
            <span className="welcome-bird">⌁</span>
            <span className="welcome-coastline" />
            <span className="welcome-art-label">{t("BAHÍA DE FERROL")} <i>·</i> ÁNCASH</span>
          </div>
        </section>
        <section className="community-locals-section">
          <div className="section-title">
            <div><h2>{t("Locales de la comunidad")}</h2><p>{t("Descubre lugares publicados por sus dueños.")}</p></div>
          </div>
          {localsLoadError && <p className="community-section-status">{t("No se pudieron cargar los locales publicados.")}</p>}
          {!localsLoadError && communityLocals.length === 0 && <p className="community-section-status">{t("Aún no hay locales publicados.")}</p>}
          <div className="community-locals-grid">
            {communityLocals.slice(0, 4).map((local) => {
              const publicLocal = toPublicLocation(local, t);
              return <button className="community-local-card" type="button" key={local.id} onClick={() => setSelectedGuide({ title: "Locales de la comunidad" })}>
                {publicLocal.image_url ? <img src={publicLocal.image_url} alt="" /> : <span className="community-local-card-placeholder">⌂</span>}
                <span className="community-local-card-copy"><small>{t(publicLocal.type)}</small><strong>{publicLocal.name}</strong><span>{publicLocal.ownerName ? t("Por {owner}", { owner: publicLocal.ownerName }) : publicLocal.address}</span><span>★ {publicLocal.rating}{publicLocal.ratingCount ? ` · ${publicLocal.ratingCount}` : ""}</span></span>
                <span className="community-local-card-arrow">→</span>
              </button>;
            })}
          </div>
          <button className="community-locals-view-all" type="button" onClick={() => setSelectedGuide({ title: "Locales de la comunidad" })}>{t("Ver todos")}</button>
        </section>
        <section className="public-routes-section">
          <div className="section-title"><div><h2>{t("Rutas de la comunidad")}</h2><p>{t("Recorridos compartidos por quienes conocen la bahía.")}</p></div></div>
          {routesLoadError && <p className="public-routes-status">{t("No se pudieron cargar las rutas públicas.")}</p>}
          {!routesLoadError && publicRoutes.length === 0 && <p className="public-routes-status">{t("Aún no hay rutas públicas para mostrar.")}</p>}
          <button type="button" className="community-route-entry" onClick={() => setShowCommunityRouteList(true)}>
            <span className="community-route-entry-image" style={{ backgroundImage: `url("${communityRouteImages.playa}")` }} />
            <span><small>{t("RECORRIDOS DE LA COMUNIDAD")}</small><strong>{t("Explora todas las rutas")}</strong><em>{t("{count} rutas con mapa y paradas", { count: publicRoutes.length })}</em></span>
            <b>{t("Ver rutas")} <i>→</i></b>
          </button>
          <div className="public-routes-grid">
            {publicRoutes.map((route) => {
              const stops = route.puntos ?? route.ruta_puntos ?? route.points ?? [];
              const owner = route.usuario?.nombre ?? route.usuario?.full_name ?? route.owner?.nombre ?? route.propietario_nombre ?? route.nombre_propietario ?? route.author_name;
              return <article className="public-route-card" role="button" tabIndex={0} key={route.id ?? route.ruta_id} onClick={() => setSelectedPublicRoute(route)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedPublicRoute(route); } }}>
                <span className="public-route-card-image" style={{ backgroundImage: `url("${getRouteImage(route.categoria)}")` }} />
                <span className="public-route-category">{t(route.categoria || "Ruta general")}</span>
                <h3>{route.titulo ?? route.titulo_ruta ?? route.title ?? t("Ruta de la comunidad")}</h3>
                {route.mostrar_propietario !== false && owner && <p className="public-route-owner">{t("Dueño: {owner}", { owner })}</p>}
                {route.descripcion && <p>{route.descripcion}</p>}
                {stops.length > 0 && <ol>{stops.sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)).map((stop, index) => <li key={stop.id ?? `${stop.nombre ?? stop.name}-${index}`}>{stop.nombre ?? stop.name}</li>)}</ol>}
                <span className="public-route-card-action">{t("Ver ruta")} <b>→</b></span>
              </article>;
            })}
          </div>
        </section>
        <Radar
          onAction={() => {}}
          locations={communityLocals.map((local) => toPublicLocation(local, t))}
          localsLoadError={localsLoadError}
        />
        <AiRoutePreview
          rutaData={rutaData}
          routeError={routeError}
          onOpen={() => setSelectedGuide({ title: "Plan de Ruta" })}
        />
        <section className="guides-section" id="guides">
          <div className="section-title">
            <div>
              <h1>{t("Guías Temáticas Turi-Mar")}</h1>
            </div>
          </div>
          <div className="guides-grid">
            {guides.map((guide) => (
              <GuideCard
                key={guide.title}
                guide={guide}
                onSelect={setSelectedGuide}
              />
            ))}
          </div>
        </section>
      </main>
      <BeachFooter />
    </div>
  );
}

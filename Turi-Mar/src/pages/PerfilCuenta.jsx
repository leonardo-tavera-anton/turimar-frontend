import { useEffect, useMemo, useRef, useState } from "react";
import {
  getCountries,
  getCountryCallingCode,
  isValidPhoneNumber,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
} from "libphonenumber-js/max";
import { supabase } from "../supabaseClient";
import RealMap from "../components/dashboard/RealMap";
import { createLocal, createLocalDish, deleteLocal, getLocalMenu, getOwnerLocals, updateLocal, uploadLocalImage, uploadProfileImage } from "../services/localService";
import { reverseGeocode } from "../services/placeLookup";
import { deleteUserRoute, getCachedUserRoutes, getRoutePoints, getUserRoutes } from "../services/routeService";
import { getDrivingRoute } from "../services/directionsService";
import { languageOptions, normalizeLanguage, useLanguage } from "../i18n";
import BeachFooter from "../components/BeachFooter";
import turimarLogo from "../assets/Turi.Mar.Logo.png";
import backArrowIcon from "../assets/back-arrow.svg";
import myRoutesIcon from "../assets/profile-my-routes.png";
import myLocalsIcon from "../assets/profile-my-locals.png";
import addLocalIcon from "../assets/profile-add-local.png";
import settingsIcon from "../assets/profile-settings.png";
import languageIcon from "../assets/profile-language.png";
import currencyIcon from "../assets/profile-currency.png";
import notificationIcon from "../assets/profile-notifications.png";
import gpsIcon from "../assets/profile-gps.png";
import clientRoleIcon from "../assets/profile-role-client.png";
import ownerRoleIcon from "../assets/profile-role-owner.png";
import routesStatIcon from "../assets/profile-stat-routes.png";
import localsStatIcon from "../assets/profile-stat-locals.png";

const clientTabs = [
  { id: "my-routes", icon: myRoutesIcon, label: "Mis rutas" },
  { id: "settings", icon: settingsIcon, label: "Configuración" },
];
const ownerTabs = [
  { id: "my-routes", icon: myRoutesIcon, label: "Mis rutas" },
  { id: "my-locals", icon: myLocalsIcon, label: "Mis locales" },
  { id: "add-local", icon: addLocalIcon, label: "Agregar local" },
  { id: "settings", icon: settingsIcon, label: "Configuración" },
];
const roleOptions = [
  {
    id: "cliente",
    icon: clientRoleIcon,
    label: "Cliente",
    description: "Explora rutas y encuentra nuevos lugares.",
  },
  {
    id: "propietario",
    icon: ownerRoleIcon,
    label: "Propietario",
    description: "Administra tus locales y conecta con visitantes.",
  },
];

const WEEKDAYS = [
  { id: "lun", label: "Lunes", shortLabel: "Lun" },
  { id: "mar", label: "Martes", shortLabel: "Mar" },
  { id: "mie", label: "Miércoles", shortLabel: "Mié" },
  { id: "jue", label: "Jueves", shortLabel: "Jue" },
  { id: "vie", label: "Viernes", shortLabel: "Vie" },
  { id: "sab", label: "Sábado", shortLabel: "Sáb" },
  { id: "dom", label: "Domingo", shortLabel: "Dom" },
];

function createEmptyWeeklySchedule() {
  return Object.fromEntries(WEEKDAYS.map(({ id }) => [id, {
    open: false,
    opensAt: "09:00",
    closesAt: "18:00",
  }]));
}

function parseWeeklySchedule(value = "") {
  const parsed = createEmptyWeeklySchedule();
  const dayIds = { lun: "lun", mar: "mar", mie: "mie", jue: "jue", vie: "vie", sab: "sab", dom: "dom" };
  const matches = value.matchAll(/(Lun|Mar|Mi[eé]|Jue|Vie|S[aá]b|Dom)\s*:\s*(Cerrado|(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2}))/gi);
  let foundSchedule = false;

  for (const match of matches) {
    const shortDay = match[1].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const dayId = dayIds[shortDay];
    if (!dayId) continue;

    foundSchedule = true;
    if (match[2].toLowerCase() !== "cerrado") {
      parsed[dayId] = { open: true, opensAt: match[3], closesAt: match[4] };
    }
  }

  return foundSchedule ? parsed : null;
}

function formatWeeklySchedule(schedule, t = (value) => value) {
  return WEEKDAYS
    .filter(({ id }) => schedule[id].open)
    .map(({ id, shortLabel }) => `${t(shortLabel)}: ${schedule[id].opensAt}–${schedule[id].closesAt}`)
    .join(" · ");
}

function formatCategoryLabel(category) {
  if (!category) return "Sin categoría";
  return String(category)
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => `${word[0].toLocaleUpperCase("es")}${word.slice(1).toLocaleLowerCase("es")}`)
    .join(" ");
}

const phoneCountryNames = new Intl.DisplayNames(["es"], { type: "region" });
const PHONE_COUNTRIES = getCountries()
  .map((country) => ({
    code: country,
    name: phoneCountryNames.of(country) ?? country,
    callingCode: getCountryCallingCode(country),
  }))
  .sort((first, second) => first.name.localeCompare(second.name, "es"));
const PHONE_COUNTRY_CODES = new Set(PHONE_COUNTRIES.map(({ code }) => code));

function createEmptyContactPhone() {
  return { country: "PE", number: "" };
}

function parseSavedContactPhones(value) {
  const savedNumbers = String(value ?? "")
    .split(/[;,\n]+/)
    .map((number) => number.trim())
    .filter(Boolean)
    .slice(0, 3);

  if (!savedNumbers.length) return [createEmptyContactPhone()];

  return savedNumbers.map((number) => {
    const parsedPhone = parsePhoneNumberFromString(number)
      ?? parsePhoneNumberFromString(number, "PE");
    const country = PHONE_COUNTRY_CODES.has(parsedPhone?.country)
      ? parsedPhone.country
      : "PE";

    return {
      country,
      number: (parsedPhone?.nationalNumber ?? number).replace(/\D/g, ""),
    };
  });
}

// Perfil con rutas, locales del propietario y configuración de la cuenta.
export default function PerfilCuenta({ profile, onBack, onProfileUpdated }) {
  const { language, t } = useLanguage();
  const [displayName, setDisplayName] = useState(profile?.user_metadata?.full_name || profile?.email?.split("@")[0] || "Usuario Turi-Mar");
  const name = displayName;
  const initials = name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  const [profileImageUrl, setProfileImageUrl] = useState(profile?.user_metadata?.avatar_url ?? profile?.user_metadata?.picture ?? "");
  const [profileImagePreview, setProfileImagePreview] = useState(profileImageUrl);
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [role, setRole] = useState("propietario");
  const tabs = role === "propietario" ? ownerTabs : clientTabs;
  const [tab, setTab] = useState("my-routes");
  const [localForm, setLocalForm] = useState({
    nombre: "",
    categoria: "restaurante",
    direccion: "",
    horario: "",
    descripcion: "",
    imagen_url: "",
    latitud: "",
    longitud: "",
  });
  const [contactPhones, setContactPhones] = useState([createEmptyContactPhone()]);
  const [phoneErrors, setPhoneErrors] = useState([]);
  const [weeklySchedule, setWeeklySchedule] = useState(createEmptyWeeklySchedule);
  const [weeklyScheduleEdited, setWeeklyScheduleEdited] = useState(false);
  const [legacySchedule, setLegacySchedule] = useState("");
  const [locals, setLocals] = useState([]);
  const [viewingLocal, setViewingLocal] = useState(null);
  const [localDetailTab, setLocalDetailTab] = useState("details");
  const [menuItems, setMenuItems] = useState([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuSaving, setMenuSaving] = useState(false);
  const [menuError, setMenuError] = useState("");
  const [dishForm, setDishForm] = useState({ nombre: "", descripcion: "", precio: "" });
  const [localsLoading, setLocalsLoading] = useState(false);
  const [localSaving, setLocalSaving] = useState(false);
  const [localImageFile, setLocalImageFile] = useState(null);
  const [localImagePreview, setLocalImagePreview] = useState("");
  const [editingLocalId, setEditingLocalId] = useState(null);
  const [deletingLocalId, setDeletingLocalId] = useState(null);
  const [addressLookupStatus, setAddressLookupStatus] = useState("");
  const addressLookupController = useRef(null);
  const [routes, setRoutes] = useState([]);
  const [routesLoading, setRoutesLoading] = useState(false);
  const [routesError, setRoutesError] = useState("");
  const [followingRoute, setFollowingRoute] = useState(null);
  const [followLoadingId, setFollowLoadingId] = useState(null);
  const [followError, setFollowError] = useState(null);
  const [deletingRouteId, setDeletingRouteId] = useState(null);
  const [accountForm, setAccountForm] = useState({
    nombre: profile?.user_metadata?.full_name ?? profile?.email?.split("@")[0] ?? "",
    email: profile?.email ?? "",
    password: "",
  });
  const [settings, setSettings] = useState(() => ({
    push: true,
    gps: true,
    currency: "Soles (PEN)",
    ...profile?.user_metadata?.turimar_settings,
    language: normalizeLanguage(profile?.user_metadata?.turimar_settings?.language),
  }));
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setSettings((current) => ({ ...current, language }));
  }, [language]);
  useEffect(() => {
    if (!profileImagePreview.startsWith("blob:")) return undefined;
    return () => URL.revokeObjectURL(profileImagePreview);
  }, [profileImagePreview]);
  useEffect(() => {
    if (tab !== "my-routes" || !profile?.id) return;

    let active = true;
    setRoutesLoading(true);
    setRoutesError("");
    getUserRoutes(profile.id)
      .then(async (records) => {
        const expandedRoutes = await Promise.all(records.map(async (route) => {
          if (Array.isArray(route.puntos) || Array.isArray(route.points)) return route;
          const routeId = route.id ?? route.ruta_id;
          if (!routeId) return route;
          try {
            const points = await getRoutePoints(routeId);
            return { ...route, puntos: points };
          } catch {
            return route;
          }
        }));
        if (active) setRoutes(expandedRoutes);
      })
      .catch((error) => {
        if (active) {
          const cachedRoutes = getCachedUserRoutes(profile.id);
          setRoutes(cachedRoutes);
          setRoutesError(cachedRoutes.length
            ? `Mostrando las rutas guardadas en este dispositivo. No se pudo sincronizar: ${error.message}`
            : `No se pudieron cargar tus rutas: ${error.message}`);
        }
      })
      .finally(() => {
        if (active) setRoutesLoading(false);
      });

    return () => { active = false; };
  }, [tab, profile?.id]);
  useEffect(() => {
    if (role !== "propietario" || !profile?.id) return;

    let active = true;
    setLocalsLoading(true);
    getOwnerLocals(profile.id)
      .then((data) => {
        if (!active) return;
        setLocals(Array.isArray(data) ? data : data?.locales ?? data?.data ?? []);
        setMessage("");
      })
      .catch((error) => {
        if (active) {
          const detail = error.message.includes("prepared statement")
            ? "La base de datos del servidor está fallando (SQLx). El backend debe corregir su conexión."
            : error.message;
          setMessage(`No se pudieron cargar tus locales: ${detail}`);
        }
      })
      .finally(() => {
        if (active) setLocalsLoading(false);
      });

    return () => { active = false; };
  }, [role, profile?.id]);
  useEffect(() => {
    if (!viewingLocal || localDetailTab !== "menu") return;

    let active = true;
    setMenuLoading(true);
    setMenuError("");
    getLocalMenu(viewingLocal.id)
      .then((items) => {
        if (active) setMenuItems(items);
      })
      .catch((error) => {
        if (active) setMenuError(`No se pudo cargar la carta: ${error.message}`);
      })
      .finally(() => {
        if (active) setMenuLoading(false);
      });

    return () => { active = false; };
  }, [viewingLocal?.id, localDetailTab]);
  const memberSince = useMemo(() => {
    if (!profile?.created_at) return t("Sin fecha registrada");

    const locale = language === "en" ? "en-US" : "es-PE";
    return new Date(profile.created_at).toLocaleDateString(locale, {
      month: "long",
      year: "numeric",
    });
  }, [profile?.created_at, language, t]);

  // Persiste los metadatos del perfil y comunica errores o éxito en la interfaz.
  const persist = async (metadata, success) => {
    setSaving(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.updateUser({ data: metadata });
      if (error) throw error;
      setMessage(success);
    } catch (error) {
      setMessage(`No se pudo guardar la configuración: ${error.message}`);
    } finally {
      setSaving(false);
    }
  };
  const saveAccount = async (event) => {
    event.preventDefault();
    const cleanName = accountForm.nombre.trim().replace(/\s+/g, " ");
    if (cleanName.length < 2) {
      setMessage("Escribe tu nombre completo.");
      return;
    }

    setSaving(true);
    setMessage("");
    try {
      const attributes = { data: { full_name: cleanName, nombre: cleanName } };
      const cleanEmail = accountForm.email.trim();
      if (cleanEmail && cleanEmail !== profile?.email) attributes.email = cleanEmail;
      if (accountForm.password) attributes.password = accountForm.password;

      const { error } = await supabase.auth.updateUser(attributes);
      if (error) throw error;

      setDisplayName(cleanName);
      setAccountForm((current) => ({ ...current, nombre: cleanName, password: "" }));
      const { error: profileError } = await supabase
        .from("usuarios")
        .update({ nombre: cleanName, email: cleanEmail || profile?.email })
        .eq("id", profile.id);

      setMessage(profileError
        ? `Nombre y acceso de Supabase actualizados. La tabla usuarios rechazó sincronizar los datos: ${profileError.message}`
        : attributes.email && attributes.email !== profile?.email
          ? "Cambios guardados. Confirma el correo nuevo desde tu bandeja de entrada."
          : "Datos de cuenta actualizados.");
    } catch (error) {
      setMessage(`No se pudo actualizar la cuenta: ${error.message}`);
    } finally {
      setSaving(false);
    }
  };
  const selectProfileImage = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage("Selecciona una imagen JPG, PNG o WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage("La imagen no puede superar los 5 MB.");
      return;
    }
    setMessage("");
    setProfileImageFile(file);
    setProfileImagePreview(URL.createObjectURL(file));
  };
  const saveProfileImage = async () => {
    if (!profile?.id) {
      setMessage("Inicia sesión nuevamente para actualizar tu foto de perfil.");
      return;
    }
    if (!profileImageFile) return;

    setSaving(true);
    setMessage("");
    try {
      const avatarUrl = await uploadProfileImage(profileImageFile, profile.id);
      const { data, error } = await supabase.auth.updateUser({ data: { avatar_url: avatarUrl } });
      if (error) throw error;

      const updatedProfile = data.user ?? {
        ...profile,
        user_metadata: { ...profile.user_metadata, avatar_url: avatarUrl },
      };
      setProfileImageUrl(avatarUrl);
      setProfileImagePreview(avatarUrl);
      setProfileImageFile(null);
      onProfileUpdated?.(updatedProfile);
      setMessage("Foto de perfil actualizada.");
    } catch (error) {
      setMessage(`No se pudo actualizar la foto: ${error.message}`);
    } finally {
      setSaving(false);
    }
  };
  const cancelProfileImage = () => {
    setProfileImageFile(null);
    setProfileImagePreview(profileImageUrl);
    setMessage("");
  };
  const followSavedRoute = async (route) => {
    const routeId = route.id ?? route.ruta_id;
    const savedStops = (route.puntos ?? route.points ?? []).map((point) => ({
      name: point.nombre ?? point.name ?? "Parada",
      latitude: Number(point.latitud ?? point.latitude),
      longitude: Number(point.longitud ?? point.longitude),
    }));
    if (savedStops.length < 2 || savedStops.some((point) => !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude))) {
      setFollowError({ routeId, message: "Esta ruta no tiene al menos dos paradas con coordenadas válidas." });
      return;
    }
    if (!navigator.geolocation) {
      setFollowError({ routeId, message: "Este navegador no permite obtener tu ubicación." });
      return;
    }

    setFollowLoadingId(routeId);
    setFollowError(null);
    setFollowingRoute(null);
    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 30000,
        });
      });
      const origin = { name: "Tu ubicación", latitude: position.coords.latitude, longitude: position.coords.longitude };
      const stops = [origin, ...savedStops];
      const segments = [];
      for (let index = 0; index < stops.length - 1; index += 1) {
        segments.push(await getDrivingRoute(stops[index], stops[index + 1]));
      }

      const coordinates = segments.flatMap((segment, index) => (
        index === 0 ? segment.coordinates : segment.coordinates.slice(1)
      ));
      setFollowingRoute({
        id: routeId,
        title: route.titulo ?? route.titulo_ruta ?? route.nombre ?? "Ruta guardada",
        stops,
        coordinates,
        distanceMeters: segments.reduce((total, segment) => total + segment.distanceMeters, 0),
        durationSeconds: segments.reduce((total, segment) => total + segment.durationSeconds, 0),
      });
    } catch (error) {
      let message;
      if (error?.code === 1) message = "Permite el acceso a tu ubicación para seguir esta ruta.";
      else if (error?.code === 2 || error?.code === 3) message = "No se pudo obtener tu ubicación. Inténtalo nuevamente.";
      else message = error instanceof Error ? error.message : "No se pudo calcular el recorrido por calles.";
      setFollowError({ routeId, message });
    } finally {
      setFollowLoadingId(null);
    }
  };
  const removeRoute = async (route) => {
    const routeId = route.id ?? route.ruta_id;
    if (!window.confirm(`¿Eliminar la ruta “${route.titulo ?? route.titulo_ruta ?? "Ruta guardada"}” y sus paradas?`)) return;
    setDeletingRouteId(routeId);
    setRoutesError("");
    try {
      await deleteUserRoute(routeId, profile.id);
      setRoutes((current) => current.filter((item) => String(item.id ?? item.ruta_id) !== String(routeId)));
      if (String(followingRoute?.id) === String(routeId)) setFollowingRoute(null);
      if (String(followError?.routeId) === String(routeId)) setFollowError(null);
    } catch (error) {
      setRoutesError(`No se pudo eliminar la ruta: ${error.message}`);
    } finally {
      setDeletingRouteId(null);
    }
  };
  const reloadLocals = async () => {
    const data = await getOwnerLocals(profile.id);
    setLocals(Array.isArray(data) ? data : data?.locales ?? data?.data ?? []);
  };
  const switchRole = (nextRole) => {
    setRole(nextRole);
    setTab("my-routes");
  };

  const resetLocalForm = () => {
    setLocalForm({ nombre: "", categoria: "restaurante", direccion: "", horario: "", descripcion: "", imagen_url: "", latitud: "", longitud: "" });
    setContactPhones([createEmptyContactPhone()]);
    setPhoneErrors([]);
    setWeeklySchedule(createEmptyWeeklySchedule());
    setWeeklyScheduleEdited(false);
    setLegacySchedule("");
    if (localImagePreview.startsWith("blob:")) URL.revokeObjectURL(localImagePreview);
    setLocalImagePreview("");
    setLocalImageFile(null);
    setEditingLocalId(null);
  };

  const saveLocal = async () => {
    const latitude = Number(localForm.latitud);
    const longitude = Number(localForm.longitud);
    if (!profile?.id) {
      setMessage("Inicia sesión nuevamente para asociar el local a tu cuenta.");
      return;
    }
    if (!localForm.nombre.trim() || !localForm.direccion.trim()) {
      setMessage("Completa el nombre y la dirección del local.");
      return;
    }
    if (!localForm.latitud.trim() || !localForm.longitud.trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      setMessage("Selecciona la ubicación en el mapa o ingresa coordenadas válidas.");
      return;
    }
    if (weeklyScheduleEdited && WEEKDAYS.some(({ id }) => (
      weeklySchedule[id].open && weeklySchedule[id].closesAt <= weeklySchedule[id].opensAt
    ))) {
      setMessage("La hora de cierre debe ser posterior a la hora de apertura.");
      return;
    }

    const formattedPhones = [];
    const nextPhoneErrors = contactPhones.map(({ country, number }) => {
      const digits = number.trim();
      if (!digits) return "";

      const lengthError = validatePhoneNumberLength(digits, country);
      if (lengthError === "TOO_LONG") return "El número supera la longitud permitida para este país.";
      if (lengthError === "TOO_SHORT") return "El número está incompleto para este país.";
      if (!isValidPhoneNumber(digits, country)) return "Ingresa un número celular válido para el país seleccionado.";

      const parsedPhone = parsePhoneNumberFromString(digits, country);
      if (!parsedPhone) return "No se pudo interpretar este número.";
      const phoneType = parsedPhone.getType();
      if (phoneType && !["MOBILE", "FIXED_LINE_OR_MOBILE"].includes(phoneType)) {
        return "El número debe corresponder a una línea celular.";
      }
      formattedPhones.push(parsedPhone.number);
      return "";
    });
    setPhoneErrors(nextPhoneErrors);
    if (nextPhoneErrors.some(Boolean)) {
      setMessage("Revisa los números de celular indicados.");
      return;
    }

    const payload = {
      usuario_id: profile.id,
      nombre: localForm.nombre.trim(),
      categoria: localForm.categoria,
      descripcion: localForm.descripcion.trim(),
      direccion: localForm.direccion.trim(),
      horario: weeklyScheduleEdited ? formatWeeklySchedule(weeklySchedule) : localForm.horario.trim(),
      telefono: formattedPhones.join("; "),
      imagen_url: localForm.imagen_url || null,
      latitud: latitude,
      longitud: longitude,
    };

    setLocalSaving(true);
    setMessage("");
    try {
      if (localImageFile) payload.imagen_url = await uploadLocalImage(localImageFile, profile.id);
      if (editingLocalId) await updateLocal(editingLocalId, payload);
      else await createLocal(payload);
      const successMessage = editingLocalId ? "Local actualizado." : "Local publicado correctamente.";
      resetLocalForm();
      setTab("my-locals");
      setMessage(successMessage);
      try {
        await reloadLocals();
      } catch {
        setMessage(`${successMessage} No se pudo actualizar la lista; vuelve a abrir Mis locales.`);
      }
    } catch (error) {
      setMessage(`No se pudo guardar el local: ${error.message}`);
    } finally {
      setLocalSaving(false);
    }
  };

  const editLocal = (local) => {
    if (localImagePreview.startsWith("blob:")) URL.revokeObjectURL(localImagePreview);
    const savedSchedule = local.horario ?? "";
    const parsedSchedule = parseWeeklySchedule(savedSchedule);
    setWeeklySchedule(parsedSchedule ?? createEmptyWeeklySchedule());
    setWeeklyScheduleEdited(false);
    setLegacySchedule(savedSchedule && !parsedSchedule ? savedSchedule : "");
    setLocalForm({
      nombre: local.nombre ?? "",
      categoria: local.categoria ?? "restaurante",
      direccion: local.direccion ?? "",
      horario: local.horario ?? "",
      descripcion: local.descripcion ?? "",
      imagen_url: local.imagen_url ?? "",
      latitud: String(local.latitud ?? local.latitude ?? ""),
      longitud: String(local.longitud ?? local.longitude ?? ""),
    });
    setContactPhones(parseSavedContactPhones(local.telefono));
    setPhoneErrors([]);
    setLocalImageFile(null);
    setLocalImagePreview(local.imagen_url ?? "");
    setEditingLocalId(local.id);
    setMessage("");
    setTab("add-local");
  };

  const updateWeeklySchedule = (dayId, changes) => {
    setWeeklySchedule((current) => ({
      ...current,
      [dayId]: { ...current[dayId], ...changes },
    }));
    setWeeklyScheduleEdited(true);
  };

  const removeLocal = async (local) => {
    if (!window.confirm(`¿Eliminar ${local.nombre ?? "este local"}? Esta acción no se puede deshacer.`)) return;
    setDeletingLocalId(local.id);
    setMessage("");
    try {
      await deleteLocal(local.id, profile.id);
      await reloadLocals();
      setMessage("Local eliminado.");
    } catch (error) {
      setMessage(`No se pudo eliminar el local: ${error.message}`);
    } finally {
      setDeletingLocalId(null);
    }
  };

  const saveDish = async (event) => {
    event.preventDefault();
    if (!viewingLocal || !dishForm.nombre.trim()) {
      setMenuError("Escribe el nombre del plato.");
      return;
    }

    const price = Number(dishForm.precio);
    if (!dishForm.precio.trim() || !Number.isFinite(price) || price < 0) {
      setMenuError("Escribe un precio válido en soles.");
      return;
    }

    setMenuSaving(true);
    setMenuError("");
    try {
      await createLocalDish(viewingLocal.id, {
        nombre: dishForm.nombre.trim(),
        descripcion: dishForm.descripcion.trim(),
        precio: price,
      });
      setMenuItems(await getLocalMenu(viewingLocal.id));
      setDishForm({ nombre: "", descripcion: "", precio: "" });
    } catch (error) {
      setMenuError(`No se pudo guardar el plato: ${error.message}`);
    } finally {
      setMenuSaving(false);
    }
  };

  const selectLocalPosition = async (latitude, longitude) => {
    addressLookupController.current?.abort();
    const controller = new AbortController();
    addressLookupController.current = controller;
    setLocalForm((current) => ({
      ...current,
      latitud: latitude.toFixed(6),
      longitud: longitude.toFixed(6),
    }));
    setAddressLookupStatus("Buscando dirección…");

    try {
      const result = await reverseGeocode(latitude, longitude, controller.signal);
      if (controller.signal.aborted) return;
      const address = result.address || result.name;
      setLocalForm((current) => ({ ...current, direccion: address }));
      setAddressLookupStatus(address ? `Dirección detectada: ${result.name}` : "No se encontró una dirección; puedes escribirla manualmente.");
    } catch {
      if (!controller.signal.aborted) setAddressLookupStatus("No se pudo detectar la dirección. Puedes escribirla manualmente.");
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setMessage("Este navegador no permite obtener la ubicación.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => selectLocalPosition(coords.latitude, coords.longitude),
      () => setMessage("No se pudo obtener tu ubicación. Revisa el permiso de GPS."),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const viewedSchedule = viewingLocal
    ? parseWeeklySchedule(viewingLocal.horario ?? "")
    : null;

  return (
    <main className="fig-profile">
      <header className="fig-profile-bar">
        <div className="fig-brand">
          <img className="fig-profile-brand-logo" src={turimarLogo} alt="Turi-Mar" />
          <i />
          <strong className="fig-profile-title">{t("Mi Perfil")}</strong>
        </div>
        <button onClick={onBack}><img src={backArrowIcon} alt="" />{t("Volver")}</button>
      </header>

      <section className="fig-profile-hero">
        <div className="fig-profile-inner">
<<<<<<< HEAD
          <div className="fig-role-switch">
            <button className={role === "cliente" ? "active" : ""} onClick={() => switchRole("cliente")}>{t("Cliente")}</button>
            <button className={role === "propietario" ? "active" : ""} onClick={() => switchRole("propietario")}>{t("Propietario")}</button>
=======
          <div className="fig-role-switch" role="group" aria-label="Tipo de cuenta">
            {roleOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                className={role === option.id ? "active" : ""}
                onClick={() => switchRole(option.id)}
                aria-pressed={role === option.id}
              >
                <span className="fig-role-option-icon"><img src={option.icon} alt="" /></span>
                <span className="fig-role-option-copy">
                  <strong>{option.label}</strong>
                  <small>{option.description}</small>
                </span>
              </button>
            ))}
>>>>>>> ef2ee07b32cad39a514f642af48bb34c0a6a70e5
          </div>
          <div className="fig-identity">
            <div className="fig-avatar">
              {profileImagePreview
                ? <img className="fig-avatar-image" src={profileImagePreview} alt={t("Foto de perfil de {name}", { name })} />
                : initials}
            </div>
            <div className="fig-identity-copy">
              <h1>{name}</h1>
              {profile?.email && <a>@{profile.email.split("@")[0].toLowerCase()}</a>}
              <p>
                {t("Miembro desde")} {memberSince} ·
                <em>{t(role === "propietario" ? "Dueño de Local" : "Turista Explorador")}</em>
              </p>
            </div>
          </div>

          <div className="fig-stats profile-real-stats">
            {[
<<<<<<< HEAD
              ["⌁", routesLoading ? "…" : String(routes.length), "Mis rutas"],
              ...(role === "propietario" ? [["⌂", localsLoading ? "…" : String(locals.length), "Mis locales"]] : []),
            ].map(([icon, count, label]) => (
              <div key={label}>
                <span>{icon}</span>
                <strong>{count}</strong>
                <small>{t(label)}</small>
=======
              {
                icon: routesStatIcon,
                count: routesLoading ? "…" : String(routes.length),
                label: "Mis rutas",
                description: "Recorridos guardados",
              },
              ...(role === "propietario" ? [{
                icon: localsStatIcon,
                count: localsLoading ? "…" : String(locals.length),
                label: "Mis locales",
                description: "Espacios que has publicado",
              }] : []),
            ].map(({ icon, count, label, description }) => (
              <div className="fig-profile-stat" key={label}>
                <img className="fig-profile-stat-icon" src={icon} alt="" />
                <span className="fig-profile-stat-copy">
                  <strong>{count}</strong>
                  <small>{label}</small>
                  <em>{description}</em>
                </span>
>>>>>>> ef2ee07b32cad39a514f642af48bb34c0a6a70e5
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="fig-profile-content">
        <nav className="fig-tabs" aria-label={t("Secciones del perfil")}>
          {tabs.map((item) => (
            <button
              key={item.id}
              className={tab === item.id ? "active" : ""}
              onClick={() => {
                setTab(item.id);
                setMessage("");
              }}
            >
              <span className="fig-tab-icon"><img src={item.icon} alt="" /></span>
              {t(item.label)}
            </button>
          ))}
        </nav>

        {message && (
          <p className={`fig-feedback ${message.toLowerCase().startsWith("no se pudo") || message.toLowerCase().startsWith("no se pudieron") ? "fig-feedback-error" : ""}`} role="status">{t(message)}</p>
        )}

        {tab === "my-routes" && (
          <section className="fig-box fig-my-routes">
            <div className="fig-section-title">
              <div className="fig-panel-heading-copy">
                <h2>{t("Mis rutas")} <small>({routes.length})</small></h2>
                <p className="fig-panel-intro">{t("Revisa tus recorridos guardados, sus paradas y vuelve a seguirlos cuando quieras.")}</p>
              </div>
              <button className="fig-route-refresh" onClick={async () => {
                setRoutesLoading(true);
                setRoutesError("");
                try {
                  const records = await getUserRoutes(profile.id);
                  const expanded = await Promise.all(records.map(async (route) => {
                    if (Array.isArray(route.puntos) || Array.isArray(route.points)) return route;
                    const id = route.id ?? route.ruta_id;
                    if (!id) return route;
                    try { return { ...route, puntos: await getRoutePoints(id) }; } catch { return route; }
                  }));
                  setRoutes(expanded);
                } catch (error) {
                  const cachedRoutes = getCachedUserRoutes(profile.id);
                  setRoutes(cachedRoutes);
                  setRoutesError(cachedRoutes.length
                    ? `Mostrando las rutas guardadas en este dispositivo. No se pudo sincronizar: ${error.message}`
                    : `No se pudieron cargar tus rutas: ${error.message}`);
                } finally {
                  setRoutesLoading(false);
                }
<<<<<<< HEAD
              }} disabled={routesLoading}>{routesLoading ? t("Actualizando…") : t("Actualizar")}</button>
            </div>
            {routesLoading ? <p className="fig-empty">{t("Cargando tus rutas…")}</p> : null}
=======
              }} disabled={routesLoading} aria-busy={routesLoading}>
                <svg className={routesLoading ? "fig-route-refresh-icon is-spinning" : "fig-route-refresh-icon"} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                  <path d="M20 7v5h-5M4 17v-5h5m10-1a7 7 0 0 0-12-4L4 9m16 6-3 2a7 7 0 0 1-12-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>{routesLoading ? "Actualizando…" : "Actualizar rutas"}</span>
              </button>
            </div>
            {routesLoading && (
              <p className="fig-route-sync-status" role="status" aria-live="polite">
                <span className="fig-route-spinner" aria-hidden="true" />
                {routes.length ? "Sincronizando tus rutas guardadas…" : "Cargando tus rutas guardadas…"}
              </p>
            )}
>>>>>>> ef2ee07b32cad39a514f642af48bb34c0a6a70e5
            {routesError && <p className="fig-feedback fig-feedback-error" role="alert">{routesError}</p>}
            {!routesLoading && !routesError && routes.length === 0 && (
              <div className="fig-empty-state">
                <strong>{t("Aún no aparecen rutas en tu perfil")}</strong>
                <p>{t("Las rutas creadas con esta cuenta se mostrarán aquí cuando el backend las devuelva.")}</p>
              </div>
            )}
            <div className="fig-user-route-list">
              {routes.map((route) => {
                const routeId = route.id ?? route.ruta_id;
                const routeTitle = route.titulo ?? route.titulo_ruta ?? route.nombre ?? "Ruta sin título";
                const categoryLabel = formatCategoryLabel(route.categoria);
                const points = route.puntos ?? route.points ?? [];
                return (
                  <article className="fig-user-route" key={routeId ?? routeTitle} aria-label={`Ruta: ${routeTitle}`}>
                    <div className="fig-user-route-heading">
<<<<<<< HEAD
                      <div><span>{t("RUTA GUARDADA")}</span><h3>{routeTitle}</h3></div>
                      <small>{t(categoryLabel)}</small>
                    </div>
                    {route.descripcion && (route.descripcion.length > 100 ? (
                      <details className="fig-user-route-description">
                        <summary>{t("Ver descripción completa")}</summary>
                        <p>{route.descripcion}</p>
                      </details>
                    ) : <p>{route.descripcion}</p>)}
                    <div className="fig-user-route-meta">
                      {route.duracion_total_horas != null && <span>{route.duracion_total_horas} h</span>}
                      {route.presupuesto_total_estimado != null && <span>S/ {Number(route.presupuesto_total_estimado).toFixed(2)}</span>}
                      <span>{t("{count} paradas", { count: points.length })}</span>
=======
                      <div className="fig-user-route-title">
                        <span className="fig-route-eyebrow">
                          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                            <path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" stroke="currentColor" strokeWidth="1.8" />
                            <circle cx="12" cy="9" r="2.2" stroke="currentColor" strokeWidth="1.8" />
                          </svg>
                          Ruta guardada
                        </span>
                        <h3>{routeTitle}</h3>
                      </div>
                      <small className="fig-route-category">{categoryLabel}</small>
                    </div>
                    {route.descripcion && (
                      <div className="fig-user-route-description">
                        <span className="fig-route-section-label">Sobre este recorrido</span>
                        {route.descripcion.length > 150 ? (
                          <details>
                            <summary>Leer descripción completa</summary>
                            <p>{route.descripcion}</p>
                          </details>
                        ) : <p>{route.descripcion}</p>}
                      </div>
                    )}
                    <div className="fig-user-route-meta">
                      {route.duracion_total_horas != null && (
                        <div className="fig-route-metric">
                          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                            <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
                            <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          <div><small>Duración estimada</small><strong>{route.duracion_total_horas} h</strong></div>
                        </div>
                      )}
                      {route.presupuesto_total_estimado != null && (
                        <div className="fig-route-metric">
                          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                            <rect x="3.5" y="6" width="17" height="12" rx="2" stroke="currentColor" strokeWidth="1.8" />
                            <circle cx="12" cy="12" r="2.2" stroke="currentColor" strokeWidth="1.8" />
                            <path d="M7 9.5h.01M17 14.5h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                          </svg>
                          <div><small>Presupuesto estimado</small><strong>S/ {Number(route.presupuesto_total_estimado).toFixed(2)}</strong></div>
                        </div>
                      )}
                      <div className="fig-route-metric">
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                          <path d="M5 20V5m0 1h11l-2 3 2 3H5m0 0h14l-2 3 2 3H5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <div><small>Puntos de visita</small><strong>{points.length} {points.length === 1 ? "parada" : "paradas"}</strong></div>
                      </div>
>>>>>>> ef2ee07b32cad39a514f642af48bb34c0a6a70e5
                    </div>
                    {points.length > 0 ? (
                      <section className="fig-user-route-stops" aria-label="Paradas del recorrido">
                        <div className="fig-route-stops-heading">
                          <h4>Paradas del recorrido</h4>
                          <span>{points.length} {points.length === 1 ? "lugar" : "lugares"}</span>
                        </div>
                        <ol>{points.map((point, index) => <li key={point.id ?? `${point.nombre}-${index}`}>{point.nombre ?? point.name ?? `Parada ${index + 1}`}</li>)}</ol>
                      </section>
                    ) : (
                      <p className="fig-user-route-no-stops">Esta ruta todavía no tiene paradas registradas.</p>
                    )}
                    <div className="fig-user-route-actions">
<<<<<<< HEAD
                      <button className="fig-primary" onClick={() => followSavedRoute(route)} disabled={followLoadingId === routeId}>
                        {followLoadingId === routeId ? t("Calculando desde tu ubicación…") : t("⌖ Seguir ruta")}
                      </button>
                      <button className="fig-danger" onClick={() => removeRoute(route)} disabled={deletingRouteId === routeId}>
                        {deletingRouteId === routeId ? t("Eliminando…") : t("Eliminar ruta")}
=======
                      <button className="fig-primary" onClick={() => followSavedRoute(route)} disabled={followLoadingId === routeId} aria-busy={followLoadingId === routeId}>
                        {followLoadingId === routeId ? (
                          <span className="fig-route-spinner" aria-hidden="true" />
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                            <path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" stroke="currentColor" strokeWidth="1.8" />
                            <circle cx="12" cy="9" r="2.2" stroke="currentColor" strokeWidth="1.8" />
                          </svg>
                        )}
                        <span>{followLoadingId === routeId ? "Preparando recorrido…" : "Seguir esta ruta"}</span>
                      </button>
                      <button className="fig-danger" onClick={() => removeRoute(route)} disabled={deletingRouteId === routeId} aria-busy={deletingRouteId === routeId}>
                        {deletingRouteId === routeId ? (
                          <span className="fig-route-spinner" aria-hidden="true" />
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                            <path d="M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                        <span>{deletingRouteId === routeId ? "Eliminando…" : "Eliminar ruta"}</span>
>>>>>>> ef2ee07b32cad39a514f642af48bb34c0a6a70e5
                      </button>
                    </div>
                    {followError && String(followError.routeId) === String(routeId) && <p className="fig-feedback fig-feedback-error" role="alert">{followError.message}</p>}
                    {followingRoute && String(followingRoute.id) === String(routeId) && (
                      <div className="fig-follow-route">
                        <div className="fig-follow-route-map">
                          <RealMap
                            locations={followingRoute.stops.map((stop, index) => ({
                              ...stop,
                              address: index === 0 ? t("Punto de partida") : t("Parada {index}", { index }),
                              kind: index === 0 ? "start" : "destination",
                            }))}
                            routeLine={followingRoute.coordinates}
                            fitLocations
                            showToolbar={false}
                            showUserMarker={false}
                            requestUserLocation={false}
                          />
                        </div>
                        <div className="fig-follow-route-summary">
                          <strong>{(followingRoute.distanceMeters / 1000).toFixed(1)} km</strong>
                          <strong>{t("{count} min aprox.", { count: Math.max(1, Math.round(followingRoute.durationSeconds / 60)) })}</strong>
                          <button className="fig-secondary" onClick={() => setFollowingRoute(null)}>{t("Cerrar recorrido")}</button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {role === "propietario" && tab === "my-locals" && (
          <section className="fig-owner-locals fig-box">
            <div className="fig-section-title">
              <div className="fig-panel-heading-copy">
                <h2>{viewingLocal ? viewingLocal.nombre : <>{t("Mis locales")} <small>({locals.length})</small></>}</h2>
                {!viewingLocal && <p className="fig-panel-intro">{t("Administra la información, ubicación y presentación de tus espacios turísticos.")}</p>}
              </div>
              {viewingLocal ? (
                <button onClick={() => { setViewingLocal(null); setLocalDetailTab("details"); }}>{t("← Mis locales")}</button>
              ) : <button onClick={() => { resetLocalForm(); setTab("add-local"); }}>{t("＋ Agregar local")}</button>}
            </div>
            {viewingLocal ? (
              <>
                <nav className="fig-local-tabs" aria-label={t("Secciones del local")}>
                  <button className={localDetailTab === "details" ? "active" : ""} onClick={() => setLocalDetailTab("details")}>{t("Información")}</button>
                  <button className={localDetailTab === "menu" ? "active" : ""} onClick={() => setLocalDetailTab("menu")}>{t("Carta")}</button>
                </nav>
                {localDetailTab === "details" ? (
                  <div className="fig-local-detail">
                    <p>{viewingLocal.descripcion || t("Sin descripción.")}</p>
                    <dl>
                      <div><dt>{t("Categoría")}</dt><dd>{t(viewingLocal.categoria ?? viewingLocal.tipo_local ?? "Local")}</dd></div>
                      <div><dt>{t("Dirección")}</dt><dd>{viewingLocal.direccion || t("Sin dirección")}</dd></div>
                      <div>
                        <dt>{t("Horario")}</dt>
                        <dd>
                          {viewedSchedule ? (
                            <ul className="fig-opening-hours-list">
                              {WEEKDAYS.filter(({ id }) => viewedSchedule[id].open).map(({ id, label }) => (
                                <li key={id}><span>{t(label)}</span><strong>{viewedSchedule[id].opensAt}–{viewedSchedule[id].closesAt}</strong></li>
                              ))}
                            </ul>
                          ) : viewingLocal.horario || t("Sin horario registrado")}
                        </dd>
                      </div>
                      <div><dt>{t("Teléfono")}</dt><dd>{viewingLocal.telefono || t("Sin teléfono registrado")}</dd></div>
                    </dl>
                    <button className="fig-secondary" onClick={() => editLocal(viewingLocal)}>{t("Editar local")}</button>
                  </div>
                ) : (
                  <div className="fig-local-menu">
                    <div className="fig-section-title"><h3>{t("Carta y platos")}</h3><span>{menuItems.length} {t("platos")}</span></div>
                    {menuLoading && <p className="fig-empty">{t("Cargando carta…")}</p>}
                    {menuError && <p className="fig-feedback fig-feedback-error" role="alert">{menuError}</p>}
                    {!menuLoading && !menuError && menuItems.length === 0 && <p className="fig-empty">{t("Todavía no hay platos en la carta.")}</p>}
                    <div className="fig-dish-list">
                      {menuItems.map((dish) => (
                        <article className="fig-dish-item" key={dish.id ?? `${dish.nombre}-${dish.precio}`}>
                          <div><strong>{dish.nombre ?? dish.name ?? t("Plato")}</strong>{dish.descripcion && <small>{dish.descripcion}</small>}</div>
                          <b>S/ {Number(dish.precio ?? 0).toFixed(2)}</b>
                        </article>
                      ))}
                    </div>
                    <form className="fig-dish-form" onSubmit={saveDish}>
                      <h3>{t("Agregar plato")}</h3>
                      <label>{t("Nombre del plato")}<input required maxLength={100} value={dishForm.nombre} onChange={(event) => setDishForm((current) => ({ ...current, nombre: event.target.value }))} placeholder={t("Ej. Ceviche mixto")} /></label>
                      <label>{t("Descripción")}<input maxLength={240} value={dishForm.descripcion} onChange={(event) => setDishForm((current) => ({ ...current, descripcion: event.target.value }))} placeholder={t("Ingredientes o presentación")} /></label>
                      <label>{t("Precio (S/)")}<input required type="number" min="0" step="0.01" value={dishForm.precio} onChange={(event) => setDishForm((current) => ({ ...current, precio: event.target.value }))} placeholder="0.00" /></label>
                      <button className="fig-primary" disabled={menuSaving}>{menuSaving ? t("Guardando…") : t("Guardar plato")}</button>
                    </form>
                  </div>
                )}
              </>
            ) : localsLoading ? <p className="fig-empty">{t("Cargando locales…")}</p> : locals.length ? (
              <div className="fig-local-list">
                {locals.map((local) => (
                  <article className="fig-local-item" key={local.id}>
                    <div className="fig-local-copy">
<<<<<<< HEAD
                      <strong>{local.nombre ?? t("Local sin nombre")}</strong>
                      <span className="fig-local-category">{t(formatCategoryLabel(local.categoria ?? local.tipo_local ?? "Local"))}</span>
                      <small>{local.direccion ?? t("Sin dirección")}</small>
                      {local.descripcion && <small className="fig-local-description">{local.descripcion}</small>}
                      {typeof local.horario === "string" && local.horario.trim() && <small className="fig-local-extra">{t("Horario:")} {local.horario}</small>}
                      {local.telefono && <small className="fig-local-extra">{t("Teléfono:")} {local.telefono}</small>}
                    </div>
                    <div className="fig-local-actions">
                      <button className="fig-secondary" onClick={() => { setViewingLocal(local); setLocalDetailTab("details"); setMenuItems([]); setMenuError(""); }}>{t("Ver local")}</button>
                      <button className="fig-secondary" onClick={() => editLocal(local)}>{t("Editar")}</button>
                      <button className="fig-danger" onClick={() => removeLocal(local)} disabled={deletingLocalId === local.id}>
                        {deletingLocalId === local.id ? t("Eliminando…") : t("Eliminar")}
=======
                      <div className="fig-local-card-heading">
                        <span className="fig-local-card-icon" aria-hidden="true">
                          <svg viewBox="0 0 24 24" fill="none">
                            <path d="M3.5 10 12 4l8.5 6v9.5h-17V10Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                            <path d="M8 19.5v-6h8v6M7 10h.01M12 10h.01M17 10h.01" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                          </svg>
                        </span>
                        <div className="fig-local-card-title">
                          <span className="fig-local-kicker"><span /> Local turístico</span>
                          <strong>{local.nombre ?? "Local sin nombre"}</strong>
                        </div>
                        <span className="fig-local-category">{formatCategoryLabel(local.categoria ?? local.tipo_local ?? "Local")}</span>
                      </div>
                      <div className="fig-local-meta">
                        <div className="fig-local-meta-item fig-local-meta-wide">
                          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" stroke="currentColor" strokeWidth="1.7" />
                            <circle cx="12" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.7" />
                          </svg>
                          <span>{local.direccion ?? "Sin dirección"}</span>
                        </div>
                        {local.descripcion && (
                          <div className="fig-local-meta-item fig-local-meta-wide">
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M5 5.5h14M5 10h14M5 14.5h9M5 19h6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                            </svg>
                            <span>{local.descripcion}</span>
                          </div>
                        )}
                        {typeof local.horario === "string" && local.horario.trim() && (
                          <div className="fig-local-meta-item">
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.7" />
                              <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            <span><small>Horario</small>{local.horario}</span>
                          </div>
                        )}
                        {local.telefono && (
                          <div className="fig-local-meta-item">
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M7.2 3.8 10 7.5 8.3 9.7c1.1 2.3 2.9 4.1 5.2 5.2l2.2-1.7 3.7 2.8-.9 3.3c-.2.7-.9 1.2-1.6 1.1C9.4 19.5 4.5 14.6 3.6 7.1c-.1-.7.4-1.4 1.1-1.6l2.5-.7Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            <span><small>Teléfono</small>{local.telefono}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="fig-local-actions">
                      <button className="fig-primary" onClick={() => { setViewingLocal(local); setLocalDetailTab("details"); setMenuItems([]); setMenuError(""); }}>
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                          <path d="M2.8 12s3.2-6 9.2-6 9.2 6 9.2 6-3.2 6-9.2 6-9.2-6-9.2-6Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                          <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                        </svg>
                        <span>Ver local</span>
                      </button>
                      <button className="fig-secondary" onClick={() => editLocal(local)}>
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                          <path d="m4 16.8-.8 4 4-.8L19 8.2 15.8 5 4 16.8Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                          <path d="m13.8 7 3.2 3.2" stroke="currentColor" strokeWidth="1.7" />
                        </svg>
                        <span>Editar</span>
                      </button>
                      <button className="fig-danger" onClick={() => removeLocal(local)} disabled={deletingLocalId === local.id} aria-busy={deletingLocalId === local.id}>
                        {deletingLocalId === local.id ? (
                          <span className="fig-route-spinner" aria-hidden="true" />
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                            <path d="M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                        <span>{deletingLocalId === local.id ? "Eliminando…" : "Eliminar"}</span>
>>>>>>> ef2ee07b32cad39a514f642af48bb34c0a6a70e5
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="fig-empty">{t("Todavía no tienes locales publicados.")}</p>}
          </section>
        )}

        {role === "propietario" && tab === "add-local" && (
          <section className="fig-owner-card fig-add-local">
            <div className="fig-owner-header">
              <div className="fig-panel-heading-copy">
                <h2>{t(editingLocalId ? "Editar local" : "Agregar local")}</h2>
                <p className="fig-panel-intro">{t(editingLocalId ? "Actualiza los datos para mantener la ficha de tu local al día." : "Completa los datos para que las personas puedan conocer y encontrar tu local.")}</p>
              </div>
              <span>{t("Ubicación requerida")}</span>
            </div>
              <div className="fig-owner-form">
                <label>
                  {t("Nombre del local")}
                  <input value={localForm.nombre} onChange={(event) => setLocalForm((current) => ({ ...current, nombre: event.target.value }))} />
                </label>
                <label>
                  {t("Categoría")}
                  <select value={localForm.categoria} onChange={(event) => setLocalForm((current) => ({ ...current, categoria: event.target.value }))}>
                    <option value="restaurante">{t("Restaurante")}</option>
                    <option value="hotel">{t("Hotel")}</option>
                    <option value="tour">{t("Tour")}</option>
                    <option value="tienda">{t("Tienda")}</option>
                    <option value="mirador">{t("Mirador")}</option>
                    <option value="servicio">{t("Servicio")}</option>
                  </select>
                </label>
                <label className="full-width">
                  {t("Descripción")}
                  <textarea value={localForm.descripcion} rows={3} onChange={(event) => setLocalForm((current) => ({ ...current, descripcion: event.target.value }))} />
                </label>
                <div className="full-width fig-local-image-field">
                  <label htmlFor="local-image-upload">{t("Imagen del local")} <small>(JPG, PNG o WebP · máximo 5 MB)</small></label>
                  <input id="local-image-upload" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    if (localImagePreview.startsWith("blob:")) URL.revokeObjectURL(localImagePreview);
                    setLocalImageFile(file);
                    setLocalImagePreview(URL.createObjectURL(file));
                  }} />
                  {localImagePreview && <img className="fig-local-image-preview" src={localImagePreview} alt={t("Vista previa de la imagen del local")} />}
                  {localImagePreview && <button type="button" className="fig-secondary" onClick={() => {
                    if (localImagePreview.startsWith("blob:")) URL.revokeObjectURL(localImagePreview);
                    setLocalImageFile(null);
                    setLocalImagePreview("");
                    setLocalForm((current) => ({ ...current, imagen_url: "" }));
                  }}>{t("Quitar imagen")}</button>}
                </div>
<<<<<<< HEAD
                <label>
                  {t("Dirección")}
                  <input value={localForm.direccion} placeholder={t("Haz clic en el mapa para detectar la dirección")} onChange={(event) => { setLocalForm((current) => ({ ...current, direccion: event.target.value })); setAddressLookupStatus(""); }} />
                  {addressLookupStatus && <small className="fig-local-map-status" role="status">{t(addressLookupStatus)}</small>}
=======
                <label className="full-width fig-local-address">
                  Dirección
                  <input value={localForm.direccion} placeholder="Haz clic en el mapa para detectar la dirección" onChange={(event) => { setLocalForm((current) => ({ ...current, direccion: event.target.value })); setAddressLookupStatus(""); }} />
                  {addressLookupStatus && <small className="fig-local-map-status" role="status">{addressLookupStatus}</small>}
>>>>>>> ef2ee07b32cad39a514f642af48bb34c0a6a70e5
                </label>
                <section className="full-width fig-schedule-field" aria-labelledby="local-hours-title">
                  <div className="fig-schedule-heading">
                    <div>
                      <h3 id="local-hours-title">{t("Horario de atención")}</h3>
                      <p>{t("Activa los días que atiendes y define tus horas de apertura y cierre.")}</p>
                    </div>
                    <span>{t("{count} días abiertos", { count: WEEKDAYS.filter(({ id }) => weeklySchedule[id].open).length })}</span>
                  </div>
                  {legacySchedule && (
                    <p className="fig-schedule-legacy">
                      {t("Horario anterior:")} <strong>{legacySchedule}</strong>. {t("Selecciona días para reemplazarlo con el nuevo horario semanal.")}
                    </p>
                  )}
                  <div className="fig-schedule-grid">
                    {WEEKDAYS.map(({ id, label }) => {
                      const day = weeklySchedule[id];
                      return (
                        <div className={`fig-schedule-day ${day.open ? "is-open" : ""}`} key={id}>
                          <label className="fig-schedule-day-toggle">
                            <input
                              type="checkbox"
                              checked={day.open}
                              aria-label={`${t(label)}: ${t(day.open ? "abierto" : "cerrado")}`}
                              onChange={(event) => updateWeeklySchedule(id, { open: event.target.checked })}
                            />
                            <span>{t(label)}</span>
                          </label>
                          {day.open ? (
                            <div className="fig-schedule-times">
                              <label>
                                <span>{t("Apertura")}</span>
                                <input
                                  type="time"
                                  value={day.opensAt}
                                  onChange={(event) => updateWeeklySchedule(id, { opensAt: event.target.value })}
                                />
                              </label>
                              <span className="fig-schedule-separator">{t("a")}</span>
                              <label>
                                <span>{t("Cierre")}</span>
                                <input
                                  type="time"
                                  value={day.closesAt}
                                  onChange={(event) => updateWeeklySchedule(id, { closesAt: event.target.value })}
                                />
                              </label>
                            </div>
                          ) : <span className="fig-schedule-closed">{t("Cerrado")}</span>}
                        </div>
                      );
                    })}
                  </div>
                  <p className="fig-schedule-preview" aria-live="polite">
                    {formatWeeklySchedule(weeklySchedule, t) || t("Activa los días de atención para publicar un horario.")}
                  </p>
                </section>
<<<<<<< HEAD
                <label>
                  {t("Teléfono")}
                  <input value={localForm.telefono} onChange={(event) => setLocalForm((current) => ({ ...current, telefono: event.target.value }))} />
                </label>
                <label>
                  {t("Latitud")}
                  <input type="number" step="any" value={localForm.latitud} onChange={(event) => setLocalForm((current) => ({ ...current, latitud: event.target.value }))} />
                </label>
                <label>
                  {t("Longitud")}
                  <input type="number" step="any" value={localForm.longitud} onChange={(event) => setLocalForm((current) => ({ ...current, longitud: event.target.value }))} />
                </label>
=======
                <div className="full-width fig-local-contact-grid">
                  <section className="fig-local-phone-field" aria-labelledby="fig-local-phone-heading">
                    <div className="fig-local-phone-heading">
                      <strong id="fig-local-phone-heading">Teléfonos de contacto</strong>
                      <span>Elige el país de cada línea. Puedes registrar hasta 3 números.</span>
                    </div>
                    <div className="fig-local-phone-list">
                      {contactPhones.map((phone, index) => {
                        const selectedCountry = PHONE_COUNTRIES.find(({ code }) => code === phone.country) ?? PHONE_COUNTRIES[0];
                        const maxDigits = phone.country === "PE"
                          ? 10
                          : Math.max(1, 15 - selectedCountry.callingCode.length);
                        const errorId = `local-phone-error-${index}`;

                        return (
                          <div className="fig-local-phone-entry" key={index}>
                            <span className="fig-local-phone-entry-title">Número {index + 1}</span>
                            <div className="fig-local-phone-inputs">
                              <label>
                                País
                                <select
                                  value={phone.country}
                                  aria-label={`País del número ${index + 1}`}
                                  onChange={(event) => {
                                    const country = event.target.value;
                                    setContactPhones((current) => current.map((item, itemIndex) => (
                                      itemIndex === index ? { ...item, country } : item
                                    )));
                                    setPhoneErrors((current) => current.map((error, itemIndex) => (
                                      itemIndex === index ? "" : error
                                    )));
                                  }}
                                >
                                  {PHONE_COUNTRIES.map(({ code, name, callingCode }) => (
                                    <option key={code} value={code}>{name} (+{callingCode})</option>
                                  ))}
                                </select>
                              </label>
                              <label>
                                Número celular
                                <span className="fig-local-phone-number-control">
                                  <span className="fig-local-phone-prefix" aria-hidden="true">+{selectedCountry.callingCode}</span>
                                  <input
                                    type="tel"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    maxLength={maxDigits}
                                    value={phone.number}
                                    placeholder={`Máximo ${maxDigits} dígitos`}
                                    aria-label={`Número celular ${index + 1}`}
                                    aria-invalid={Boolean(phoneErrors[index])}
                                    aria-describedby={phoneErrors[index] ? errorId : undefined}
                                    onChange={(event) => {
                                      const number = event.target.value.replace(/\D/g, "").slice(0, maxDigits);
                                      setContactPhones((current) => current.map((item, itemIndex) => (
                                        itemIndex === index ? { ...item, number } : item
                                      )));
                                      setPhoneErrors((current) => current.map((error, itemIndex) => (
                                        itemIndex === index ? "" : error
                                      )));
                                    }}
                                  />
                                </span>
                              </label>
                              {contactPhones.length > 1 && (
                                <button
                                  className="fig-local-phone-remove"
                                  type="button"
                                  aria-label={`Quitar número ${index + 1}`}
                                  title={`Quitar número ${index + 1}`}
                                  onClick={() => {
                                    setContactPhones((current) => current.filter((_, itemIndex) => itemIndex !== index));
                                    setPhoneErrors((current) => current.filter((_, itemIndex) => itemIndex !== index));
                                  }}
                                >
                                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                                    <path d="M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                                  </svg>
                                </button>
                              )}
                            </div>
                            {phoneErrors[index] && <small className="fig-local-phone-error" id={errorId} role="alert">{phoneErrors[index]}</small>}
                          </div>
                        );
                      })}
                    </div>
                    {contactPhones.length < 3 && (
                      <button
                        className="fig-local-phone-add"
                        type="button"
                        onClick={() => {
                          setContactPhones((current) => [...current, createEmptyContactPhone()]);
                          setPhoneErrors((current) => [...current, ""]);
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                          <path d="M12 5v14m-7-7h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                        Añadir otro número <span>({3 - contactPhones.length} disponibles)</span>
                      </button>
                    )}
                  </section>
                  <label>
                    Latitud
                    <input type="number" step="any" value={localForm.latitud} onChange={(event) => setLocalForm((current) => ({ ...current, latitud: event.target.value }))} />
                  </label>
                  <label>
                    Longitud
                    <input type="number" step="any" value={localForm.longitud} onChange={(event) => setLocalForm((current) => ({ ...current, longitud: event.target.value }))} />
                  </label>
                </div>
>>>>>>> ef2ee07b32cad39a514f642af48bb34c0a6a70e5
                <div className="fig-local-map-block full-width">
                  <div className="fig-local-map-heading">
                    <strong>{t("Marca la ubicación exacta")}</strong>
                    <button type="button" className="fig-secondary" onClick={useCurrentLocation}>{t("◎ Usar mi ubicación")}</button>
                  </div>
                  <div className="fig-local-map">
                    <RealMap
                      showToolbar={false}
                      showUserMarker={false}
                      requestUserLocation={false}
                      locations={localForm.latitud && localForm.longitud ? [{
                        name: localForm.nombre || t("Ubicación del local"),
                        address: localForm.direccion,
                        latitude: Number(localForm.latitud),
                        longitude: Number(localForm.longitud),
                      }] : []}
                      onMapClick={selectLocalPosition}
                    />
                  </div>
                  <small>{t("Haz clic en el mapa para fijar el punto. Puedes ajustar las coordenadas en los campos.")}</small>
                </div>
              </div>
              <div className="fig-owner-actions">
                <button className="fig-secondary" onClick={() => { resetLocalForm(); setTab("my-locals"); }}>{t("Cancelar")}</button>
                <button className="fig-primary" onClick={saveLocal} disabled={localSaving}>{localSaving ? t("Guardando…") : t(editingLocalId ? "Guardar cambios" : "Publicar local")}</button>
              </div>
          </section>
        )}

        {tab === "settings" ? (
          <div className="fig-account-settings">
            <Settings
              settings={settings}
              setSettings={setSettings}
              save={() => persist({ turimar_settings: settings }, "Configuración guardada.")}
              saving={saving}
            />
            <form className="fig-box fig-account-form" onSubmit={saveAccount}>
              <h2>{t("Datos de cuenta")}</h2>
              <p className="fig-panel-intro">{t("Mantén actualizados tus datos de acceso y contacto.")}</p>
              <div className="fig-account-avatar-upload">
                <strong>{t("Foto de perfil")}</strong>
                <div className="fig-account-avatar-row">
                  <div className="fig-account-avatar-preview">
                    {profileImagePreview
                      ? <img src={profileImagePreview} alt={t("Vista previa de foto de {name}", { name })} />
                      : initials}
                  </div>
                  <div className="fig-account-avatar-controls">
                    <input
                      id="profile-avatar-file"
                      className="fig-account-avatar-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={selectProfileImage}
                    />
                    <label className="fig-account-avatar-select" htmlFor="profile-avatar-file">
                      {t(profileImageUrl ? "Cambiar imagen" : "Elegir imagen")}
                    </label>
                    <small>{t("JPG, PNG o WebP · máximo 5 MB")}</small>
                    {profileImageFile && (
                      <div className="fig-account-avatar-actions">
                        <button type="button" className="fig-primary" onClick={saveProfileImage} disabled={saving}>
                          {saving ? t("Subiendo foto…") : t("Guardar foto")}
                        </button>
                        <button type="button" className="fig-secondary" onClick={cancelProfileImage} disabled={saving}>{t("Cancelar")}</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <label>
                {t("Nombre completo")}
                <input required minLength={2} maxLength={100} autoComplete="name" value={accountForm.nombre} onChange={(event) => setAccountForm((current) => ({ ...current, nombre: event.target.value }))} />
              </label>
              <label>
                {t("Correo Electrónico")}
                <input required type="email" autoComplete="email" value={accountForm.email} onChange={(event) => setAccountForm((current) => ({ ...current, email: event.target.value }))} />
              </label>
              <label>
                {t("Nueva contraseña")} <small>{t("(déjala vacía para no cambiarla)")}</small>
                <input type="password" minLength={8} autoComplete="new-password" value={accountForm.password} onChange={(event) => setAccountForm((current) => ({ ...current, password: event.target.value }))} placeholder={t("Mínimo 8 caracteres")} />
              </label>
              <button className="fig-primary" disabled={saving}>{saving ? t("Guardando…") : t("Guardar datos de cuenta")}</button>
            </form>
          </div>
        ) : null}
      </div>
      <BeachFooter />
    </main>
  );
}

function Settings({ settings, setSettings, save, saving }) {
  const { setLanguage, t } = useLanguage();
  const toggleSetting = (key) => {
    setSettings((current) => ({ ...current, [key]: !current[key] }));
  };

  return (
    <section className="fig-box fig-settings">
      <h2>{t("Privacidad y alertas")}</h2>
      <p className="fig-panel-intro">{t("Personaliza cómo Turi-Mar usa tu ubicación y qué avisos quieres recibir.")}</p>
      <Toggle
        label={t("Notificaciones push")}
        icon={notificationIcon}
        hint={t("Eventos y nuevos lugares cercanos")}
        checked={settings.push}
        onClick={() => toggleSetting("push")}
      />
      <Toggle
        label={t("GPS por defecto")}
        icon={gpsIcon}
        hint={t("Activar ubicación al abrir la app")}
        checked={settings.gps}
        onClick={() => toggleSetting("gps")}
      />
      <label className="fig-setting-select">
        <span className="fig-setting-select-label"><img src={languageIcon} alt="" />{t("Idioma")}</span>
        <select
          value={settings.language}
          onChange={(event) => {
            const nextLanguage = normalizeLanguage(event.target.value);
            setSettings((current) => ({ ...current, language: nextLanguage }));
            setLanguage(nextLanguage);
          }}
        >
          {languageOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
      <label className="fig-setting-select">
        <span className="fig-setting-select-label"><img src={currencyIcon} alt="" />{t("Moneda")}</span>
        <select
          value={settings.currency}
          onChange={(event) =>
            setSettings((current) => ({ ...current, currency: event.target.value }))
          }
        >
          <option value="Soles (PEN)">{t("Soles (PEN)")}</option>
          <option value="Dólares (USD)">{t("Dólares (USD)")}</option>
        </select>
      </label>
      <button className="fig-save-prefs" onClick={save} disabled={saving}>
        {saving ? t("Guardando…") : t("Guardar configuración")}
      </button>
    </section>
  );
}

function Toggle({ label, icon, hint, checked, onClick }) {
  return (
    <div className="fig-toggle">
      <div>
        <strong className="fig-toggle-label"><img src={icon} alt="" />{label}</strong>
        <small>{hint}</small>
      </div>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={checked ? "on" : ""}
        onClick={onClick}
      >
        <i />
      </button>
    </div>
  );
}

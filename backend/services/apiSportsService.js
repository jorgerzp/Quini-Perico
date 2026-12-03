import axios from "axios";

const API_SPORTS_BASE_URL = "https://v3.football.api-sports.io";
const ESPN_BASE_URL = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const ESPN_SEARCH_URL = "https://site.web.api.espn.com/apis/common/v3/search";

// Cache en memoria para estadísticas con TTL de 2 horas (mantiene resultados frescos tras cada jornada)
const statsCache = new Map();
const STATS_CACHE_TTL_MS = 2 * 60 * 60 * 1000;

// Catálogo verificado de equipos españoles (Primera, Segunda y recientes)
// Incluye ID oficial en API-Sports V3 e ID oficial en ESPN para consultas en tiempo real
export const SPANISH_TEAMS_STATIC = {
  // --- Primera División (LaLiga EA Sports) ---
  "real madrid": { id: 541, espnId: "86", name: "Real Madrid", logo: "https://media.api-sports.io/football/teams/541.png", country: "Spain" },
  "barcelona": { id: 529, espnId: "83", name: "FC Barcelona", logo: "https://media.api-sports.io/football/teams/529.png", country: "Spain" },
  "fc barcelona": { id: 529, espnId: "83", name: "FC Barcelona", logo: "https://media.api-sports.io/football/teams/529.png", country: "Spain" },
  "atletico madrid": { id: 530, espnId: "1068", name: "Atlético de Madrid", logo: "https://media.api-sports.io/football/teams/530.png", country: "Spain" },
  "atletico de madrid": { id: 530, espnId: "1068", name: "Atlético de Madrid", logo: "https://media.api-sports.io/football/teams/530.png", country: "Spain" },
  "atleti": { id: 530, espnId: "1068", name: "Atlético de Madrid", logo: "https://media.api-sports.io/football/teams/530.png", country: "Spain" },
  "athletic club": { id: 531, espnId: "93", name: "Athletic Club", logo: "https://media.api-sports.io/football/teams/531.png", country: "Spain" },
  "athletic": { id: 531, espnId: "93", name: "Athletic Club", logo: "https://media.api-sports.io/football/teams/531.png", country: "Spain" },
  "athletic bilbao": { id: 531, espnId: "93", name: "Athletic Club", logo: "https://media.api-sports.io/football/teams/531.png", country: "Spain" },
  "bilbao": { id: 531, espnId: "93", name: "Athletic Club", logo: "https://media.api-sports.io/football/teams/531.png", country: "Spain" },
  "valencia": { id: 532, espnId: "94", name: "Valencia CF", logo: "https://media.api-sports.io/football/teams/532.png", country: "Spain" },
  "valencia cf": { id: 532, espnId: "94", name: "Valencia CF", logo: "https://media.api-sports.io/football/teams/532.png", country: "Spain" },
  "villarreal": { id: 533, espnId: "102", name: "Villarreal CF", logo: "https://media.api-sports.io/football/teams/533.png", country: "Spain" },
  "villarreal cf": { id: 533, espnId: "102", name: "Villarreal CF", logo: "https://media.api-sports.io/football/teams/533.png", country: "Spain" },
  "las palmas": { id: 534, espnId: "98", name: "UD Las Palmas", logo: "https://media.api-sports.io/football/teams/534.png", country: "Spain" },
  "ud las palmas": { id: 534, espnId: "98", name: "UD Las Palmas", logo: "https://media.api-sports.io/football/teams/534.png", country: "Spain" },
  "sevilla": { id: 536, espnId: "243", name: "Sevilla FC", logo: "https://media.api-sports.io/football/teams/536.png", country: "Spain" },
  "sevilla fc": { id: 536, espnId: "243", name: "Sevilla FC", logo: "https://media.api-sports.io/football/teams/536.png", country: "Spain" },
  "leganes": { id: 537, espnId: "17534", name: "CD Leganés", logo: "https://media.api-sports.io/football/teams/537.png", country: "Spain" },
  "cd leganes": { id: 537, espnId: "17534", name: "CD Leganés", logo: "https://media.api-sports.io/football/teams/537.png", country: "Spain" },
  "celta vigo": { id: 538, espnId: "85", name: "RC Celta de Vigo", logo: "https://media.api-sports.io/football/teams/538.png", country: "Spain" },
  "celta": { id: 538, espnId: "85", name: "RC Celta de Vigo", logo: "https://media.api-sports.io/football/teams/538.png", country: "Spain" },
  "rc celta": { id: 538, espnId: "85", name: "RC Celta de Vigo", logo: "https://media.api-sports.io/football/teams/538.png", country: "Spain" },
  "celta de vigo": { id: 538, espnId: "85", name: "RC Celta de Vigo", logo: "https://media.api-sports.io/football/teams/538.png", country: "Spain" },
  "espanyol": { id: 540, espnId: "88", name: "RCD Espanyol", logo: "https://media.api-sports.io/football/teams/540.png", country: "Spain" },
  "rcd espanyol": { id: 540, espnId: "88", name: "RCD Espanyol", logo: "https://media.api-sports.io/football/teams/540.png", country: "Spain" },
  "alaves": { id: 542, espnId: "96", name: "Deportivo Alavés", logo: "https://media.api-sports.io/football/teams/542.png", country: "Spain" },
  "deportivo alaves": { id: 542, espnId: "96", name: "Deportivo Alavés", logo: "https://media.api-sports.io/football/teams/542.png", country: "Spain" },
  "real betis": { id: 543, espnId: "244", name: "Real Betis", logo: "https://media.api-sports.io/football/teams/543.png", country: "Spain" },
  "betis": { id: 543, espnId: "244", name: "Real Betis", logo: "https://media.api-sports.io/football/teams/543.png", country: "Spain" },
  "getafe": { id: 546, espnId: "2922", name: "Getafe CF", logo: "https://media.api-sports.io/football/teams/546.png", country: "Spain" },
  "getafe cf": { id: 546, espnId: "2922", name: "Getafe CF", logo: "https://media.api-sports.io/football/teams/546.png", country: "Spain" },
  "girona": { id: 547, espnId: "9812", name: "Girona FC", logo: "https://media.api-sports.io/football/teams/547.png", country: "Spain" },
  "girona fc": { id: 547, espnId: "9812", name: "Girona FC", logo: "https://media.api-sports.io/football/teams/547.png", country: "Spain" },
  "real sociedad": { id: 548, espnId: "89", name: "Real Sociedad", logo: "https://media.api-sports.io/football/teams/548.png", country: "Spain" },
  "la real": { id: 548, espnId: "89", name: "Real Sociedad", logo: "https://media.api-sports.io/football/teams/548.png", country: "Spain" },
  "valladolid": { id: 720, espnId: "95", name: "Real Valladolid", logo: "https://media.api-sports.io/football/teams/720.png", country: "Spain" },
  "real valladolid": { id: 720, espnId: "95", name: "Real Valladolid", logo: "https://media.api-sports.io/football/teams/720.png", country: "Spain" },
  "osasuna": { id: 727, espnId: "97", name: "CA Osasuna", logo: "https://media.api-sports.io/football/teams/727.png", country: "Spain" },
  "ca osasuna": { id: 727, espnId: "97", name: "CA Osasuna", logo: "https://media.api-sports.io/football/teams/727.png", country: "Spain" },
  "rayo vallecano": { id: 728, espnId: "101", name: "Rayo Vallecano", logo: "https://media.api-sports.io/football/teams/728.png", country: "Spain" },
  "rayo": { id: 728, espnId: "101", name: "Rayo Vallecano", logo: "https://media.api-sports.io/football/teams/728.png", country: "Spain" },
  "mallorca": { id: 798, espnId: "84", name: "RCD Mallorca", logo: "https://media.api-sports.io/football/teams/798.png", country: "Spain" },
  "rcd mallorca": { id: 798, espnId: "84", name: "RCD Mallorca", logo: "https://media.api-sports.io/football/teams/798.png", country: "Spain" },

  // --- Segunda División (LaLiga Hypermotion) y recientes ---
  "malaga": { id: 535, espnId: "99", name: "Málaga CF", logo: "https://media.api-sports.io/football/teams/535.png", country: "Spain" },
  "malaga cf": { id: 535, espnId: "99", name: "Málaga CF", logo: "https://media.api-sports.io/football/teams/535.png", country: "Spain" },
  "levante": { id: 539, espnId: "1538", name: "Levante UD", logo: "https://media.api-sports.io/football/teams/539.png", country: "Spain" },
  "levante ud": { id: 539, espnId: "1538", name: "Levante UD", logo: "https://media.api-sports.io/football/teams/539.png", country: "Spain" },
  "deportivo": { id: 544, espnId: "90", name: "Deportivo de La Coruña", logo: "https://media.api-sports.io/football/teams/544.png", country: "Spain" },
  "deportivo la coruna": { id: 544, espnId: "90", name: "Deportivo de La Coruña", logo: "https://media.api-sports.io/football/teams/544.png", country: "Spain" },
  "deportivo de la coruna": { id: 544, espnId: "90", name: "Deportivo de La Coruña", logo: "https://media.api-sports.io/football/teams/544.png", country: "Spain" },
  "depor": { id: 544, espnId: "90", name: "Deportivo de La Coruña", logo: "https://media.api-sports.io/football/teams/544.png", country: "Spain" },
  "eibar": { id: 545, espnId: "3752", name: "SD Eibar", logo: "https://media.api-sports.io/football/teams/545.png", country: "Spain" },
  "sd eibar": { id: 545, espnId: "3752", name: "SD Eibar", logo: "https://media.api-sports.io/football/teams/545.png", country: "Spain" },
  "cordoba": { id: 713, espnId: "8447", name: "Córdoba CF", logo: "https://media.api-sports.io/football/teams/713.png", country: "Spain" },
  "cordoba cf": { id: 713, espnId: "8447", name: "Córdoba CF", logo: "https://media.api-sports.io/football/teams/713.png", country: "Spain" },
  "granada": { id: 715, espnId: "3747", name: "Granada CF", logo: "https://media.api-sports.io/football/teams/715.png", country: "Spain" },
  "granada cf": { id: 715, espnId: "3747", name: "Granada CF", logo: "https://media.api-sports.io/football/teams/715.png", country: "Spain" },
  "oviedo": { id: 718, espnId: "92", name: "Real Oviedo", logo: "https://media.api-sports.io/football/teams/718.png", country: "Spain" },
  "real oviedo": { id: 718, espnId: "92", name: "Real Oviedo", logo: "https://media.api-sports.io/football/teams/718.png", country: "Spain" },
  "tenerife": { id: 719, espnId: "245", name: "CD Tenerife", logo: "https://media.api-sports.io/football/teams/719.png", country: "Spain" },
  "cd tenerife": { id: 719, espnId: "245", name: "CD Tenerife", logo: "https://media.api-sports.io/football/teams/719.png", country: "Spain" },
  "albacete": { id: 722, espnId: "2737", name: "Albacete Balompié", logo: "https://media.api-sports.io/football/teams/722.png", country: "Spain" },
  "albacete balompie": { id: 722, espnId: "2737", name: "Albacete Balompié", logo: "https://media.api-sports.io/football/teams/722.png", country: "Spain" },
  "almeria": { id: 723, espnId: "6832", name: "UD Almería", logo: "https://media.api-sports.io/football/teams/723.png", country: "Spain" },
  "ud almeria": { id: 723, espnId: "6832", name: "UD Almería", logo: "https://media.api-sports.io/football/teams/723.png", country: "Spain" },
  "cadiz": { id: 724, espnId: "3842", name: "Cádiz CF", logo: "https://media.api-sports.io/football/teams/724.png", country: "Spain" },
  "cadiz cf": { id: 724, espnId: "3842", name: "Cádiz CF", logo: "https://media.api-sports.io/football/teams/724.png", country: "Spain" },
  "huesca": { id: 726, espnId: "5413", name: "SD Huesca", logo: "https://media.api-sports.io/football/teams/726.png", country: "Spain" },
  "sd huesca": { id: 726, espnId: "5413", name: "SD Huesca", logo: "https://media.api-sports.io/football/teams/726.png", country: "Spain" },
  "sporting": { id: 731, espnId: "3788", name: "Sporting de Gijón", logo: "https://media.api-sports.io/football/teams/731.png", country: "Spain" },
  "sporting gijon": { id: 731, espnId: "3788", name: "Sporting de Gijón", logo: "https://media.api-sports.io/football/teams/731.png", country: "Spain" },
  "sporting de gijon": { id: 731, espnId: "3788", name: "Sporting de Gijón", logo: "https://media.api-sports.io/football/teams/731.png", country: "Spain" },
  "real sporting": { id: 731, espnId: "3788", name: "Sporting de Gijón", logo: "https://media.api-sports.io/football/teams/731.png", country: "Spain" },
  "zaragoza": { id: 732, espnId: "91", name: "Real Zaragoza", logo: "https://media.api-sports.io/football/teams/732.png", country: "Spain" },
  "real zaragoza": { id: 732, espnId: "91", name: "Real Zaragoza", logo: "https://media.api-sports.io/football/teams/732.png", country: "Spain" },
  "elche": { id: 797, espnId: "3751", name: "Elche CF", logo: "https://media.api-sports.io/football/teams/797.png", country: "Spain" },
  "elche cf": { id: 797, espnId: "3751", name: "Elche CF", logo: "https://media.api-sports.io/football/teams/797.png", country: "Spain" },
  "mirandes": { id: 799, espnId: "4515", name: "CD Mirandés", logo: "https://media.api-sports.io/football/teams/799.png", country: "Spain" },
  "cd mirandes": { id: 799, espnId: "4515", name: "CD Mirandés", logo: "https://media.api-sports.io/football/teams/799.png", country: "Spain" },
  "racing santander": { id: 4665, espnId: "87", name: "Racing de Santander", logo: "https://media.api-sports.io/football/teams/4665.png", country: "Spain" },
  "racing de santander": { id: 4665, espnId: "87", name: "Racing de Santander", logo: "https://media.api-sports.io/football/teams/4665.png", country: "Spain" },
  "real racing": { id: 4665, espnId: "87", name: "Racing de Santander", logo: "https://media.api-sports.io/football/teams/4665.png", country: "Spain" },
  "castellon": { id: 5254, espnId: "4438", name: "CD Castellón", logo: "https://media.api-sports.io/football/teams/5254.png", country: "Spain" },
  "cd castellon": { id: 5254, espnId: "4438", name: "CD Castellón", logo: "https://media.api-sports.io/football/teams/5254.png", country: "Spain" },
  "cartagena": { id: 5262, espnId: "5419", name: "FC Cartagena", logo: "https://media.api-sports.io/football/teams/5262.png", country: "Spain" },
  "fc cartagena": { id: 5262, espnId: "5419", name: "FC Cartagena", logo: "https://media.api-sports.io/football/teams/5262.png", country: "Spain" },
  "racing ferrol": { id: 9409, espnId: "8448", name: "Racing de Ferrol", logo: "https://media.api-sports.io/football/teams/9409.png", country: "Spain" },
  "racing de ferrol": { id: 9409, espnId: "8448", name: "Racing de Ferrol", logo: "https://media.api-sports.io/football/teams/9409.png", country: "Spain" },
  "ferrol": { id: 9409, espnId: "8448", name: "Racing de Ferrol", logo: "https://media.api-sports.io/football/teams/9409.png", country: "Spain" },
  "burgos": { id: 9580, espnId: "12597", name: "Burgos CF", logo: "https://media.api-sports.io/football/teams/9580.png", country: "Spain" },
  "burgos cf": { id: 9580, espnId: "12597", name: "Burgos CF", logo: "https://media.api-sports.io/football/teams/9580.png", country: "Spain" },
  "eldense": { id: 9692, espnId: "7320", name: "CD Eldense", logo: "https://media.api-sports.io/football/teams/9692.png", country: "Spain" },
  "cd eldense": { id: 9692, espnId: "7320", name: "CD Eldense", logo: "https://media.api-sports.io/football/teams/9692.png", country: "Spain" },
  "ceuta": { id: 10139, espnId: "5404", name: "AD Ceuta FC", logo: "https://media.api-sports.io/football/teams/10139.png", country: "Spain" },
  "ad ceuta": { id: 10139, espnId: "5404", name: "AD Ceuta FC", logo: "https://media.api-sports.io/football/teams/10139.png", country: "Spain" },
  "andorra": { id: 8157, espnId: "20179", name: "FC Andorra", logo: "https://media.api-sports.io/football/teams/8157.png", country: "Spain" },
  "fc andorra": { id: 8157, espnId: "20179", name: "FC Andorra", logo: "https://media.api-sports.io/football/teams/8157.png", country: "Spain" },
  "sabadell": { id: null, espnId: "11487", name: "CE Sabadell", logo: null, country: "Spain" },
  "cd sabadell": { id: null, espnId: "11487", name: "CE Sabadell", logo: null, country: "Spain" },
  "ce sabadell": { id: null, espnId: "11487", name: "CE Sabadell", logo: null, country: "Spain" },
  "real sociedad ii": { id: null, espnId: "20983", name: "Real Sociedad B", logo: null, country: "Spain" },
  "real sociedad b": { id: null, espnId: "20983", name: "Real Sociedad B", logo: null, country: "Spain" },
  "celta fortuna": { id: null, espnId: "131858", name: "RC Celta Fortuna", logo: null, country: "Spain" },
  "rc celta fortuna": { id: null, espnId: "131858", name: "RC Celta Fortuna", logo: null, country: "Spain" },
};

// Preordenar claves de mayor a menor longitud para evitar falsas coincidencias parciales
const SORTED_STATIC_ENTRIES = Object.entries(SPANISH_TEAMS_STATIC).sort(
  (a, b) => b[0].length - a[0].length
);

// Control de tasa de peticiones (Plan gratuito API-Sports: máx 10 peticiones/minuto)
let requestTimestamps = [];
function canMakeApiRequest() {
  const now = Date.now();
  requestTimestamps = requestTimestamps.filter((t) => now - t < 60000);
  return requestTimestamps.length < 9;
}
function recordApiRequest() {
  requestTimestamps.push(Date.now());
}

/**
 * Normaliza y limpia el nombre para búsqueda sin acentos ni prefijos
 */
export function normalizarNombre(str) {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^(fc|cf|cd|ud|rc|sd|rcd|ca|ce|ad)\s+/i, "")
    .replace(/\s+(cf|cd|fc|ud|sad)$/i, "")
    .trim();
}

function traducirCompeticion(nombre) {
  if (!nombre) return "Oficial";
  const mapa = {
    "Spanish LALIGA": "LaLiga",
    "La Liga": "LaLiga",
    "Primera División": "LaLiga",
    "Spanish LALIGA 2": "LaLiga Hypermotion",
    "Segunda División": "LaLiga Hypermotion",
    "Spanish Copa del Rey": "Copa del Rey",
    "Copa del Rey": "Copa del Rey",
    "Spanish Supercopa": "Supercopa",
    "UEFA Champions League": "Champions League",
    "UEFA Europa League": "Europa League",
    "UEFA Conference League": "Conference League",
  };
  return mapa[nombre] || nombre;
}

function formatearFechaCorta(fechaIso) {
  const fechaObj = new Date(fechaIso);
  if (isNaN(fechaObj.getTime())) return "Fecha N/D";
  return fechaObj.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Busca el equipo en el catálogo local y, si no está, consulta ESPN y/o API-Sports
 */
export async function buscarEquipo(nombreEquipo, apiKey) {
  if (!nombreEquipo) return null;
  const rawSinAcentos = String(nombreEquipo)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const limpio = normalizarNombre(nombreEquipo);

  // 1. Coincidencia exacta
  if (SPANISH_TEAMS_STATIC[rawSinAcentos]) return SPANISH_TEAMS_STATIC[rawSinAcentos];
  if (SPANISH_TEAMS_STATIC[limpio]) return SPANISH_TEAMS_STATIC[limpio];

  // 2. Coincidencia parcial priorizando las claves más largas/específicas
  for (const [key, val] of SORTED_STATIC_ENTRIES) {
    if (rawSinAcentos.includes(key) || (limpio.length >= 4 && key.includes(limpio))) {
      return val;
    }
  }

  // 3. Búsqueda dinámica en ESPN + API-Sports si es un club no catalogado
  let id = null;
  let espnId = null;
  let name = nombreEquipo.trim();
  let logo = null;

  try {
    const espnRes = await axios.get(ESPN_SEARCH_URL, {
      params: { query: limpio || name, limit: 5, type: "team", sport: "soccer" },
      timeout: 3500,
    });
    const items = espnRes.data?.items || [];
    if (items.length > 0) {
      const best = items[0];
      espnId = String(best.id);
      name = best.displayName || name;
      logo = best.logos?.[0]?.href || null;
    }
  } catch (err) {
    console.warn(`[ESPN] Búsqueda de equipo '${nombreEquipo}' falló:`, err.message);
  }

  if (apiKey && canMakeApiRequest()) {
    try {
      recordApiRequest();
      const res = await axios.get(`${API_SPORTS_BASE_URL}/teams`, {
        params: { search: limpio || name },
        headers: { "x-apisports-key": apiKey },
        timeout: 3500,
      });
      const equipos = res.data?.response || [];
      if (equipos.length > 0) {
        const best = equipos[0].team;
        id = best.id;
        if (!logo) logo = best.logo;
        if (!espnId) name = best.name;
      }
    } catch (err) {
      console.warn(`[API-Sports] Búsqueda de equipo '${nombreEquipo}' falló:`, err.message);
    }
  }

  return {
    id,
    espnId,
    name,
    logo,
    country: "Spain",
  };
}

/**
 * Descarga el calendario completo de un equipo desde ESPN para una temporada dada (o la actual)
 */
async function obtenerCalendarioEspn(espnId, season = null) {
  if (!espnId) return [];
  try {
    const params = season ? { season } : undefined;
    const res = await axios.get(`${ESPN_BASE_URL}/all/teams/${espnId}/schedule`, {
      params,
      timeout: 4500,
    });
    return res.data?.events || [];
  } catch (err) {
    console.warn(`[ESPN] Error al consultar calendario equipo ${espnId} (season=${season || "actual"}):`, err.message);
    return [];
  }
}

/**
 * Filtra partidos oficiales ya finalizados de eventos de ESPN y los ordena del más reciente al más antiguo
 */
function extraerEventosOficialesFinalizados(events) {
  const vistos = new Set();
  const validos = [];

  for (const e of events || []) {
    const comp = e.competitions?.[0];
    if (!comp?.status?.type?.completed) continue;
    const slug = (e.league?.slug || "").toLowerCase();
    const leagueName = (e.league?.name || "").toLowerCase();
    if (slug.includes("friendly") || leagueName.includes("friendly") || leagueName.includes("amistoso")) {
      continue;
    }
    const home = comp.competitors?.find((c) => c.homeAway === "home");
    const away = comp.competitors?.find((c) => c.homeAway === "away");
    if (!home || !away) continue;
    if (home.score?.displayValue === undefined || away.score?.displayValue === undefined) continue;

    const eventId = String(e.id);
    if (vistos.has(eventId)) continue;
    vistos.add(eventId);
    validos.push(e);
  }

  return validos.sort((a, b) => new Date(b.date) - new Date(a.date));
}

/**
 * Formatea los últimos 3 resultados oficiales de un equipo a partir de eventos ESPN
 */
function formatearRachaDesdeEspn(events, espnId) {
  const oficiales = extraerEventosOficialesFinalizados(events).slice(0, 3);

  return oficiales.map((e) => {
    const comp = e.competitions[0];
    const home = comp.competitors.find((c) => c.homeAway === "home");
    const away = comp.competitors.find((c) => c.homeAway === "away");
    const isHome = String(home.id) === String(espnId);
    const miComp = isHome ? home : away;
    const rivalComp = isHome ? away : home;

    const misGoles = parseInt(miComp.score?.displayValue, 10);
    const golesRival = parseInt(rivalComp.score?.displayValue, 10);
    const rival = rivalComp.team?.displayName || "Rival";

    let resultado = "empate";
    let icono = "🤝";
    let resultadoTexto = `Empató ${misGoles}-${golesRival} vs ${rival}`;

    if (misGoles > golesRival) {
      resultado = "victoria";
      icono = "✅";
      resultadoTexto = `Ganó ${misGoles}-${golesRival} vs ${rival}`;
    } else if (misGoles < golesRival) {
      resultado = "derrota";
      icono = "❌";
      resultadoTexto = `Perdió ${misGoles}-${golesRival} vs ${rival}`;
    }

    return {
      id: e.id,
      fecha: e.date,
      fechaFormateada: formatearFechaCorta(e.date),
      rival,
      rivalLogo: rivalComp.team?.logos?.[0]?.href || null,
      marcador: `${misGoles} - ${golesRival}`,
      misGoles,
      golesRival,
      esLocal: isHome,
      resultado,
      icono,
      resultadoTexto,
      competicion: traducirCompeticion(e.league?.name),
      competicionLogo: null,
    };
  });
}

/**
 * Obtiene los últimos 3 partidos oficiales recientes de un equipo (en tiempo real via ESPN).
 * Si la temporada actual tiene menos de 3 partidos terminados, completa con la temporada anterior.
 */
export async function obtenerRachaEquipo(team) {
  if (!team?.espnId) return { racha: [], eventosActuales: [] };

  const eventosActuales = await obtenerCalendarioEspn(team.espnId);
  const oficiales = extraerEventosOficialesFinalizados(eventosActuales);

  let todosEventos = eventosActuales;
  if (oficiales.length < 3) {
    const anioPrevio = new Date().getFullYear() - 1;
    const eventosPrevios = await obtenerCalendarioEspn(team.espnId, anioPrevio);
    todosEventos = [...eventosActuales, ...eventosPrevios];
  }

  return {
    racha: formatearRachaDesdeEspn(todosEventos, team.espnId),
    eventosActuales,
  };
}

function extraerEventosContraRival(events, espnIdLocal, espnIdVisitante) {
  if (!espnIdLocal || !espnIdVisitante) return [];
  const oficiales = extraerEventosOficialesFinalizados(events);
  return oficiales.filter((e) => {
    const ids = (e.competitions?.[0]?.competitors || []).map((c) => String(c.id));
    return ids.includes(String(espnIdLocal)) && ids.includes(String(espnIdVisitante));
  });
}

/**
 * Convierte eventos H2H de ESPN al formato estándar del modal
 */
function formatearH2HDesdeEspn(events, espnIdLocal, espnIdVisitante) {
  const oficiales = extraerEventosContraRival(events, espnIdLocal, espnIdVisitante);

  return oficiales.map((e) => {
    const comp = e.competitions[0];
    const home = comp.competitors.find((c) => c.homeAway === "home");
    const away = comp.competitors.find((c) => c.homeAway === "away");
    const golesLocal = parseInt(home.score?.displayValue, 10);
    const golesVisitante = parseInt(away.score?.displayValue, 10);
    const homeName = home.team?.displayName || "Local";
    const awayName = away.team?.displayName || "Visitante";

    let ganador = "Empate";
    if (golesLocal > golesVisitante) ganador = homeName;
    else if (golesVisitante > golesLocal) ganador = awayName;

    return {
      id: `espn-${e.id}`,
      fecha: e.date,
      fechaFormateada: formatearFechaCorta(e.date),
      local: homeName,
      localLogo: home.team?.logos?.[0]?.href || null,
      visitante: awayName,
      visitanteLogo: away.team?.logos?.[0]?.href || null,
      golesLocal,
      golesVisitante,
      ganador,
      competicion: traducirCompeticion(e.league?.name),
      competicionLogo: null,
      resumen: `${homeName} ${golesLocal} - ${golesVisitante} ${awayName}`,
    };
  });
}

/**
 * Obtiene los últimos 3 enfrentamientos directos (H2H) reales combinando API-Sports y ESPN
 */
export async function obtenerH2H(teamLocal, teamVisitante, apiKey, eventosActualesLocal = []) {
  const resultados = [];
  const vistosDia = new Set();

  const agregarUnico = (partido) => {
    const dia = String(partido.fecha || "").slice(0, 10);
    if (!dia || vistosDia.has(dia)) return;
    vistosDia.add(dia);
    resultados.push(partido);
  };

  // 1. Aprovechar los eventos de la temporada actual ya descargados de ESPN (0 peticiones extra)
  for (const h of formatearH2HDesdeEspn(eventosActualesLocal, teamLocal.espnId, teamVisitante.espnId)) {
    agregarUnico(h);
  }

  // 2. Consultar API-Sports /fixtures/headtohead si ambos tienen ID válido y hay cupo
  if (apiKey && teamLocal.id && teamVisitante.id && canMakeApiRequest()) {
    try {
      recordApiRequest();
      const res = await axios.get(`${API_SPORTS_BASE_URL}/fixtures/headtohead`, {
        params: { h2h: `${teamLocal.id}-${teamVisitante.id}` },
        headers: { "x-apisports-key": apiKey },
        timeout: 4000,
      });

      const hasErrors = res.data?.errors && Object.keys(res.data.errors).length > 0;
      if (!hasErrors) {
        const fixtures = (res.data?.response || [])
          .filter(
            (f) =>
              ["FT", "AET", "PEN"].includes(f.fixture?.status?.short) &&
              f.goals?.home !== null &&
              f.goals?.away !== null
          )
          .sort((a, b) => new Date(b.fixture.date) - new Date(a.fixture.date));

        for (const f of fixtures) {
          let ganador = "Empate";
          if (f.teams.home.winner) ganador = f.teams.home.name;
          else if (f.teams.away.winner) ganador = f.teams.away.name;

          agregarUnico({
            id: f.fixture.id,
            fecha: f.fixture.date,
            fechaFormateada: formatearFechaCorta(f.fixture.date),
            local: f.teams.home.name,
            localLogo: f.teams.home.logo,
            visitante: f.teams.away.name,
            visitanteLogo: f.teams.away.logo,
            golesLocal: f.goals.home,
            golesVisitante: f.goals.away,
            ganador,
            competicion: traducirCompeticion(f.league?.name),
            competicionLogo: f.league?.logo || null,
            resumen: `${f.teams.home.name} ${f.goals.home} - ${f.goals.away} ${f.teams.away.name}`,
          });
        }
      } else {
        console.warn("[API-Sports] Aviso en H2H:", JSON.stringify(res.data.errors));
      }
    } catch (err) {
      console.warn(`[API-Sports] Error H2H (${teamLocal.id}-${teamVisitante.id}):`, err.message);
    }
  }

  // 3. Respaldo real vía ESPN temporadas recientes si aún faltan enfrentamientos H2H
  if (resultados.length < 3 && teamLocal.espnId && teamVisitante.espnId) {
    const anioActual = new Date().getFullYear();
    const temporadas = [anioActual - 1, anioActual - 2];
    const extraLists = await Promise.all(
      temporadas.map((s) => obtenerCalendarioEspn(teamLocal.espnId, s))
    );
    for (const evList of extraLists) {
      for (const h of formatearH2HDesdeEspn(evList, teamLocal.espnId, teamVisitante.espnId)) {
        agregarUnico(h);
      }
    }
  }

  return resultados
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
    .slice(0, 3);
}

/**
 * Orquestador principal: obtiene los 3 últimos resultados reales de ambos equipos y sus 3 últimos H2H
 */
export async function obtenerEstadisticasPartido(equipoLocal, equipoVisitante, apiKey) {
  const cacheKey = `${equipoLocal.toLowerCase().trim()}___${equipoVisitante.toLowerCase().trim()}`;
  const enCache = statsCache.get(cacheKey);

  if (enCache && Date.now() - enCache.timestamp < STATS_CACHE_TTL_MS) {
    return { ...enCache.data, cached: true };
  }

  const teamLocal = await buscarEquipo(equipoLocal, apiKey);
  const teamVisitante = await buscarEquipo(equipoVisitante, apiKey);

  if (!teamLocal || !teamVisitante) {
    throw new Error("No se pudo encontrar alguno de los equipos especificados.");
  }

  // Obtener las rachas reales en tiempo real (últimos 3 partidos de cada equipo)
  const [resRachaLocal, resRachaVisitante] = await Promise.allSettled([
    obtenerRachaEquipo(teamLocal),
    obtenerRachaEquipo(teamVisitante),
  ]);

  const rachaLocal =
    resRachaLocal.status === "fulfilled" ? resRachaLocal.value.racha : [];
  const eventosActualesLocal =
    resRachaLocal.status === "fulfilled" ? resRachaLocal.value.eventosActuales : [];
  const rachaVisitante =
    resRachaVisitante.status === "fulfilled" ? resRachaVisitante.value.racha : [];

  // Obtener H2H real combinando API-Sports y calendarios históricos reales
  const h2h = await obtenerH2H(teamLocal, teamVisitante, apiKey, eventosActualesLocal);

  const respuesta = {
    local: {
      id: teamLocal.id || teamLocal.espnId,
      nombre: teamLocal.name,
      logo: teamLocal.logo,
      pais: teamLocal.country,
    },
    visitante: {
      id: teamVisitante.id || teamVisitante.espnId,
      nombre: teamVisitante.name,
      logo: teamVisitante.logo,
      pais: teamVisitante.country,
    },
    h2h,
    rachaLocal,
    rachaVisitante,
    fuente: "Resultados Oficiales en Tiempo Real",
    cached: false,
  };

  // Solo cachear si obtuvimos al menos algún dato real
  if (h2h.length > 0 || rachaLocal.length > 0 || rachaVisitante.length > 0) {
    statsCache.set(cacheKey, {
      timestamp: Date.now(),
      data: respuesta,
    });
  }

  return respuesta;
}

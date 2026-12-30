// Sol real de Singapur: posición del sol para una fecha y hora, y reloj en hora local (UTC+8).
// Fórmulas aproximadas del Almanaque Náutico (error menor a 1°, suficiente para luz y sombras).
import * as THREE from 'three';
import { NORTE } from '../datos/plano_jewel.js';

export const CHANGI = { lat: 1.3644, lon: 103.9915, utc: 8 };     // aeropuerto de Changi
const rad = THREE.MathUtils.degToRad, deg = THREE.MathUtils.radToDeg;

// Ejes de la escena: el plano está girado, así que el norte no es -Z exacto (ver plano_jewel.js).
const N = new THREE.Vector3(NORTE[0], 0, NORTE[1]);
const E = new THREE.Vector3(-NORTE[1], 0, NORTE[0]);

// ms: instante en milisegundos UTC (como Date.now()). Devuelve elevación y azimut en grados
// y la dirección hacia el sol en coordenadas de la escena.
export function posicionSol(ms, dir = new THREE.Vector3()) {
  const d = ms / 86400000 + 2440587.5 - 2451545.0;                  // días desde el 1 de enero de 2000
  const g = rad(357.529 + 0.98560028 * d);                           // anomalía media
  const L = rad(280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)); // longitud eclíptica
  const e = rad(23.439 - 0.00000036 * d);                            // inclinación del eje terrestre
  const ar = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));     // ascensión recta
  const dec = Math.asin(Math.sin(e) * Math.sin(L));                  // declinación
  const tsg = ((18.697374558 + 24.06570982441908 * d) % 24) * 15;     // tiempo sidéreo de Greenwich (°)
  const H = rad(tsg + CHANGI.lon) - ar;                              // ángulo horario
  const lat = rad(CHANGI.lat);
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H)); // desde el norte, hacia el este
  dir.copy(N).multiplyScalar(Math.cos(az) * Math.cos(el)).addScaledVector(E, Math.sin(az) * Math.cos(el)).setY(Math.sin(el));
  return { elevacion: deg(el), azimut: (deg(az) + 360) % 360, dir };
}

// Hora local de Singapur a partir de ms UTC: { horas (con decimales), dia (0 = domingo), texto }.
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function horaLocal(ms) {
  const f = new Date(ms + CHANGI.utc * 3600000);                     // se leen los campos UTC de la fecha corrida
  const horas = f.getUTCHours() + f.getUTCMinutes() / 60 + f.getUTCSeconds() / 3600;
  const hh = String(f.getUTCHours()).padStart(2, '0'), mm = String(f.getUTCMinutes()).padStart(2, '0');
  return { horas, dia: f.getUTCDay(), hhmm: `${hh}:${mm}`, fecha: `${DIAS[f.getUTCDay()]} ${f.getUTCDate()} ${MESES[f.getUTCMonth()]}` };
}
// Instante (ms UTC) del mismo día de Singapur a la hora indicada.
export function conHora(ms, horas) {
  const f = new Date(ms + CHANGI.utc * 3600000);
  return Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate()) - CHANGI.utc * 3600000 + horas * 3600000;
}

// Utilidades compartidas y "plano" del edificio.
// Escala real: 1 unidad = 1 metro. Origen: centro del estanque de la Rain Vortex. Y = altura sobre el Nivel 1.
import * as THREE from 'three';
import { CONTORNO, RADIO_ESTANQUE, VIA } from './datos/plano_jewel.js';

// ---------------------------------------------------------------------------
// Medidas reales. Entre paréntesis, de dónde salen.
// ---------------------------------------------------------------------------
export const MEDIDAS = {
  niveles: [0, 6, 12, 18, 24],      // L1..L5. Unos 6 m por piso (ficha oficial: puente Canopy a 23 m, L5 = piso superior)
  alturaMax: 37,                    // punto más alto de la cubierta (OpenStreetMap: height = 37)
  oculo: { radio: 6, altura: 30 },  // óculo a 30 m: 30 + 10 m de sótano = 40 m de cascada (ficha oficial). Radio estimado.
  fondo: -10,                       // sótano B2, donde termina la cascada (Changi Airport Group: "hasta el Basement 2")
  estanque: RADIO_ESTANQUE,         // 10,8 m (OpenStreetMap, "HSBC Rain Vortex")
  bordeValle: 0.6,                  // fracción del radio donde empiezan las galerías (aproximado a partir de fotos)
  via: { z: VIA.a[1], y: 10 },      // eje de la vía a 14 m de la cascada (OSM). Altura aproximada (OSM: nivel 2)
};
export const { niveles: NIVELES, oculo: OCULO } = MEDIDAS;

// Material estándar con rugosidad por defecto.
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });

// Generador pseudoaleatorio con semilla: la escena sale igual en cada carga.
let semilla = 7;
export const rnd = (a = 1, b = 0) => { semilla = (semilla * 16807) % 2147483647; return b + (semilla / 2147483647) * (a - b); };

// Generador con semilla independiente (para tiendas e interiores: no altera la secuencia de rnd()).
export function azar(semilla) {
  let s = (semilla % 2147483646) + 1;
  return (a = 1, b = 0) => { s = (s * 16807) % 2147483647; return b + ((s - 1) / 2147483646) * (a - b); };
}

export const suave = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------------------
// Contorno de la fachada en coordenadas polares alrededor del óculo.
// radioFachada(a) = distancia desde el centro hasta la fachada en el ángulo a (radianes, atan2(z, x)).
// ---------------------------------------------------------------------------
const N_TABLA = 720;
const tabla = new Float32Array(N_TABLA);
{
  const crudo = [];
  for (let i = 0; i < N_TABLA; i++) {
    const a = (i / N_TABLA) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let t = Infinity;
    for (let k = 0; k < CONTORNO.length; k++) {           // intersección rayo-segmento
      const [x1, z1] = CONTORNO[k], [x2, z2] = CONTORNO[(k + 1) % CONTORNO.length];
      const ex = x2 - x1, ez = z2 - z1, det = ex * dz - dx * ez;
      if (Math.abs(det) < 1e-9) continue;
      const tt = (ex * z1 - x1 * ez) / det, u = (dx * z1 - dz * x1) / det;
      if (tt > 0 && u >= 0 && u <= 1) t = Math.min(t, tt);
    }
    crudo.push(t);
  }
  // Mediana y promedio móviles: quitan las muescas de las entradas sin cambiar la forma general.
  const med = crudo.map((_, i) => { const v = []; for (let k = -6; k <= 6; k++) v.push(crudo[(i + k + N_TABLA) % N_TABLA]); return v.sort((p, q) => p - q)[6]; });
  for (let i = 0; i < N_TABLA; i++) { let s = 0; for (let k = -4; k <= 4; k++) s += med[(i + k + N_TABLA) % N_TABLA]; tabla[i] = s / 9; }
}
export function radioFachada(a) {
  const f = (((a / (Math.PI * 2)) % 1) + 1) % 1 * N_TABLA, i = Math.floor(f), t = f - i;
  return tabla[i % N_TABLA] * (1 - t) + tabla[(i + 1) % N_TABLA] * t;
}

// Coordenada radial normalizada s: 0 en el borde del óculo, 1 en la fachada.
export const radioEn = (s, a) => OCULO.radio + s * (radioFachada(a) - OCULO.radio);
export function punto(s, a, y = 0, v = new THREE.Vector3()) { const r = radioEn(s, a); return v.set(r * Math.cos(a), y, r * Math.sin(a)); }
export function coordS(x, z) { const a = Math.atan2(z, x); return { a, s: (Math.hypot(x, z) - OCULO.radio) / (radioFachada(a) - OCULO.radio) }; }

// ---------------------------------------------------------------------------
// Perfil de la cubierta toroidal (corte radial): sube desde el óculo (30 m) hasta 37 m
// y baja hasta tocar el suelo en la fachada, casi vertical al final (forma de toro).
// ---------------------------------------------------------------------------
const PICO = 0.3; // fracción del radio donde la cubierta alcanza su altura máxima
export function alturaCubierta(s) {
  if (s < PICO) { const t = s / PICO; return OCULO.altura + (MEDIDAS.alturaMax - OCULO.altura) * (1 - (1 - t) ** 3); }
  const u = Math.min(1, (s - PICO) / (1 - PICO));
  return MEDIDAS.alturaMax * Math.sqrt(1 - u * u);
}
// Inversa en la zona exterior: s donde la cubierta tiene altura h.
export function sBajoCubierta(h) { const u = Math.sqrt(Math.max(0, 1 - (h / MEDIDAS.alturaMax) ** 2)); return PICO + u * (1 - PICO); }

// ---------------------------------------------------------------------------
// Forest Valley: terrazas escalonadas (3 m) en el lado norte, de L1 hasta L5.
// El norte de la escena es -Z (el tren pasa por detrás de la cascada).
// ---------------------------------------------------------------------------
export const VIA_CENTRO = MEDIDAS.via.z - 1.9;             // la viga lleva dos vías; el tren usa la más cercana
export const enCorredor = (x, z, margen = 6.5) => Math.abs(z - VIA_CENTRO) < margen;
export function pesoValle(a) {
  let d = Math.abs(a + Math.PI / 2) % (Math.PI * 2); if (d > Math.PI) d = Math.PI * 2 - d;   // distancia angular al norte
  return 1 - suave(THREE.MathUtils.degToRad(80), THREE.MathUtils.degToRad(110), d);
}
export function alturaValle(s, a) {
  const w = pesoValle(a);
  if (w <= 0 || s < 0.1) return 0;
  const f = suave(0.12, MEDIDAS.bordeValle, Math.min(s, MEDIDAS.bordeValle) + 0.025 * Math.sin(a * 7));
  let h = Math.floor(f * w * 8 + 1e-4) * 3;                  // 8 escalones de 3 m = 24 m (L5)
  const r = radioEn(s, a);
  if (enCorredor(r * Math.cos(a), r * Math.sin(a))) h = Math.min(h, 6); // paso del Skytrain
  return h;
}
// Altura del suelo pisable en (x, z): terraza o Nivel 1.
export function suelo(x, z) { const { s, a } = coordS(x, z); return s < MEDIDAS.bordeValle ? alturaValle(s, a) : 0; }

// ---------------------------------------------------------------------------
// Instancias: una sola malla para muchos objetos iguales (troncos, barras, vitrinas…).
// Cada elemento de la lista: { p: posición, s: escala, r: rotación Euler | q: cuaternión, c: color }.
// ---------------------------------------------------------------------------
export function instancias(geo, mat, lista, sombra = true) {
  const im = new THREE.InstancedMesh(geo, mat, lista.length), d = new THREE.Object3D();
  lista.forEach((t, i) => {
    d.position.set(...t.p); d.scale.set(...(t.s || [1, 1, 1]));
    if (t.q) d.quaternion.copy(t.q); else d.rotation.set(...(t.r || [0, 0, 0]));
    d.updateMatrix(); im.setMatrixAt(i, d.matrix);
    if (t.c) im.setColorAt(i, t.c);
  });
  im.castShadow = im.receiveShadow = sombra;
  im.computeBoundingSphere();
  return im;
}
// Barra entre dos puntos (para un cilindro de altura 1 orientado en Y).
const EJE_Y = new THREE.Vector3(0, 1, 0);
export function viga(a, b, r = 1) {
  const A = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(A);
  return { p: A.addScaledVector(v, 0.5).toArray(), s: [r, v.length(), r], q: new THREE.Quaternion().setFromUnitVectors(EJE_Y, v.normalize()) };
}

// Lienzo 2D para texturas procedurales.
export function lienzo(w, h, dibujar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Ignorar un objeto en el Raycaster (cielo, partículas, vidrios decorativos).
export const sinRayos = o => { o.raycast = () => { }; return o; };

// ---------------------------------------------------------------------------
// Canopy Park (Nivel 5). Sectores en grados (atan2(z, x) de la escena) donde van sus atracciones.
// El laberinto de setos y el Petal Garden siguen su ángulo real (OpenStreetMap: -23° y -141°);
// el resto se repartió en los huecos que dejan los restaurantes reales del Nivel 5.
// ---------------------------------------------------------------------------
export const CANOPY = {
  laberinto: [-36, -14], espejos: [-50, -40], bruma: [-108, -92], toboganes: [-88, -72],
  petalos: [-150, -134], topiarios: [-166, -153],
  redSaltar: { sector: [-112, -68], s: [0.3, 0.6] },     // red elástica sobre las terrazas del norte
};
export const grados = a => THREE.MathUtils.radToDeg(Math.atan2(Math.sin(a), Math.cos(a)));   // a en (-180, 180]
export const enSector = (a, [d0, d1]) => { const d = grados(a); return d >= d0 && d <= d1; };
// Sectores del Nivel 5 sin tiendas (ocupados por el parque).
export const sectorCanopy = a => ['laberinto', 'espejos', 'bruma', 'toboganes', 'petalos', 'topiarios'].some(k => enSector(a, CANOPY[k]));

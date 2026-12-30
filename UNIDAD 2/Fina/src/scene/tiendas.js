// Integrante 1 — Tiendas: locales de los cinco niveles con las tiendas reales de OpenStreetMap,
// tiendas propias para completar los huecos y 10 locales cerrados. El interior se genera al entrar.
import * as THREE from 'three';
import { MEDIDAS, NIVELES, std, azar, instancias, lienzo, radioEn, sBajoCubierta, enCorredor, sectorCanopy } from '../comun.js';
import { TIENDAS_OSM } from '../datos/tiendas_jewel.js';
import { crearInterior } from './interiores.js';

const TAU = Math.PI * 2;
export const ANCHO = 7;                  // metros de fachada por local
const VIDRIO = [0.1, 3.7];               // alto de la vidriera (desde el piso del nivel)
const FRANJA = [3.75, 4.95];             // franja del letrero
const ALTO_TREN = [MEDIDAS.via.y - 1.2, MEDIDAS.via.y + 5];

// Categorías: agrupan los tipos de OpenStreetMap y deciden el dibujo de la vidriera y el interior.
// persiana: de noche bajan una reja metálica (las demás solo apagan la luz).
export const CATEGORIAS = {
  cafe: { nombre: 'Cafetería y pastelería', osm: ['cafe', 'bakery', 'chocolate', 'confectionery', 'deli', 'ice_cream'], peso: 3 },
  restaurante: { nombre: 'Restaurante', osm: ['restaurant', 'fast_food', 'bar', 'food_court', 'pub'], peso: 3 },
  ropa: { nombre: 'Moda', osm: ['clothes', 'boutique', 'fashion', 'fashion_accessories'], peso: 4, persiana: true },
  calzado: { nombre: 'Calzado y deporte', osm: ['shoes', 'sports', 'bag', 'outdoor'], peso: 2, persiana: true },
  joyeria: { nombre: 'Joyería, relojes y óptica', osm: ['jewelry', 'watches', 'optician'], peso: 1.5, persiana: true },
  belleza: { nombre: 'Belleza y cuidado', osm: ['beauty', 'cosmetics', 'perfumery', 'hairdresser', 'chemist'], peso: 2 },
  electronica: { nombre: 'Electrónica', osm: ['electronics', 'mobile_phone', 'computer'], peso: 1.5, persiana: true },
  juguetes: { nombre: 'Juguetes y hobbies', osm: ['toys', 'hobby', 'games'], peso: 1 },
  regalos: { nombre: 'Regalos y hogar', osm: ['gift', 'souvenir', 'houseware', 'furniture', 'florist', 'yes', 'variety_store'], peso: 2 },
  libros: { nombre: 'Librería', osm: ['books', 'stationery'], peso: 1 },
};
const CLAVES = Object.keys(CATEGORIAS);
const categoriaDe = tipo => CLAVES.find(k => CATEGORIAS[k].osm.includes(tipo)) || 'regalos';


// ---------------------------------------------------------------------------
// Horarios de OpenStreetMap. Formatos presentes en los datos: "24/7", "Mo-Su 10:00-22:00",
// "Mo-Su,PH 10:00-22:00" y "Mo-Fr 10:00-22:00; Sa-Su 10:00-23:00". Sin dato: 10:00-22:00.
// ---------------------------------------------------------------------------
const DIAS_OSM = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
function leerHorario(texto) {
  if (texto === '24/7') return { texto: '24 horas', abierta: () => true };
  const reglas = (texto || '').split(';').map(r => r.trim().match(/^(\w\w)-(\w\w)(?:,PH)?\s+(\d\d):(\d\d)-(\d\d):(\d\d)$/)).filter(Boolean)
    .map(([, d0, d1, h0, m0, h1, m1]) => {
      const dias = [], a = DIAS_OSM.indexOf(d0), b = DIAS_OSM.indexOf(d1);
      for (let d = a; ; d = (d + 1) % 7) { dias.push(d); if (d === b) break; }
      return { dias, desde: +h0 + m0 / 60, hasta: +h1 + m1 / 60 };
    });
  if (!reglas.length) return { texto: '10:00–22:00 (horario general)', abierta: (dia, h) => h >= 10 && h < 22 };
  return {
    texto: texto.replace(/Mo/g, 'lun').replace(/Tu/g, 'mar').replace(/We/g, 'mié').replace(/Th/g, 'jue').replace(/Fr/g, 'vie')
      .replace(/Sa/g, 'sáb').replace(/Su/g, 'dom').replace(/PH/g, 'feriados').replace(/-(\d)/g, '–$1'),
    abierta: (dia, h) => reglas.some(r => r.dias.includes(dia) && h >= r.desde && h < r.hasta),
  };
}

// ---------------------------------------------------------------------------
// Locales: un módulo de 7 m cada uno, frente al jardín, en los cinco niveles.
// Se omiten los tramos por donde pasa el tren y los sectores del Canopy Park (Nivel 5).
// ---------------------------------------------------------------------------
function locales() {
  const lista = [], sIn = MEDIDAS.bordeValle;
  NIVELES.forEach((y, k) => {
    const sTecho = k < 4 ? sBajoCubierta(NIVELES[k + 1] + 4.5) : sBajoCubierta(y + 5);   // hasta donde hay techo encima
    const cruzaTren = y < ALTO_TREN[1] && y + 5 > ALTO_TREN[0];
    for (let a = 0; a < TAU;) {
      const paso = ANCHO / (radioEn(sIn, a) + 5), am = a + paso / 2, r = radioEn(sIn, am) + 5;
      const x = r * Math.cos(am), z = r * Math.sin(am), fondo = Math.min(14, radioEn(sTecho, am) - 1.5 - r);
      if (a + paso <= TAU && fondo >= 4 && !(cruzaTren && enCorredor(x, z, 8)) && !(k === 4 && sectorCanopy(am))) {
        const n = new THREE.Vector3(-Math.cos(am), 0, -Math.sin(am));      // mira hacia la cascada
        lista.push({ nivel: k + 1, y, a: am, r, fondo, p: new THREE.Vector3(x, y, z), n, t: new THREE.Vector3(-Math.sin(am), 0, Math.cos(am)) });
      }
      a += paso;
    }
  });
  return lista;
}

// Nombres de las tiendas propias: prefijo según el rubro + palabra del lugar.
const PREFIJOS = {
  cafe: ['Café', 'Kopi', 'Pastelería', 'Té', 'Panadería', 'Heladería'], restaurante: ['Cocina', 'Mesa', 'Bistró', 'Wok', 'Satay', 'Parrilla', 'Fideos'],
  ropa: ['Moda', 'Atelier', 'Boutique', 'Estudio', 'Hilo'], calzado: ['Paso', 'Zapatería', 'Ruta', 'Deportes'], joyeria: ['Joyas', 'Perla', 'Relojes', 'Óptica'],
  belleza: ['Belleza', 'Spa', 'Aroma', 'Esencia'], electronica: ['Tecno', 'Píxel', 'Digital', 'Circuito'], juguetes: ['Juguetes', 'Taller', 'Cometa', 'Mundo'],
  regalos: ['Regalos', 'Recuerdos', 'Casa', 'Mercado'], libros: ['Libros', 'Páginas', 'Papel', 'Tinta'],
};
const PALABRAS = ['Monzón', 'Orquídea', 'Bruma', 'Cascada', 'Selva', 'Lluvia', 'Jade', 'Brisa', 'Bambú', 'Coral', 'Ámbar', 'Loto', 'Marina', 'Neblina',
  'Manglar', 'Helecho', 'Musgo', 'Liana', 'Rocío', 'Trópico', 'Esmeralda', 'Pandan', 'Óculo', 'Vórtice', 'Canopy', 'Ceiba', 'Gardenia', 'Jazmín', 'Tamarindo',
  'Durián', 'Mango', 'Coco', 'Arrecife', 'Laguna', 'Estrella', 'Luna', 'Aurora', 'Ecuador', 'Isla', 'Puerto'];

// ---------------------------------------------------------------------------
// Atlas de vidrieras (2048 px): 10 rubros x 5 variantes, de día y de noche, y 3 tipos de local cerrado.
// ---------------------------------------------------------------------------
const CW = 256, CH = 128, COLS = 8, VARIANTES = 5;
const CERRADOS = ['persiana', 'proximamente', 'remodelacion'];
const celdaDia = (cat, v) => CLAVES.indexOf(cat) * VARIANTES + v;
const celdaNoche = (cat, v) => CLAVES.length * VARIANTES + celdaDia(cat, v);
const celdaCerrado = (estilo, noche) => 2 * CLAVES.length * VARIANTES + CERRADOS.indexOf(estilo) + (noche ? CERRADOS.length : 0);
const N_CELDAS = 2 * CLAVES.length * VARIANTES + 2 * CERRADOS.length;
const FILAS = Math.ceil(N_CELDAS / COLS);

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
// Dibuja una vidriera de 256 x 128 px (6,5 x 3,6 m) con el contenido típico del rubro.
function dibujarVidriera(x, cat, v, R) {
  const rect = (c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const circ = (c, a, b, r) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
  const tono = R(360) | 0;
  const paredes = {
    cafe: [hsl(32, 45, 82), hsl(25, 35, 62), hsl(40, 30, 90), hsl(18, 30, 40), hsl(150, 15, 75)],
    restaurante: [hsl(20, 35, 30), hsl(140, 18, 26), hsl(0, 40, 30), hsl(35, 30, 55), hsl(210, 20, 24)],
    ropa: [hsl(40, 15, 94), hsl(260, 15, 90), hsl(0, 0, 14), hsl(30, 20, 80), hsl(200, 10, 88)],
    calzado: [hsl(0, 0, 92), hsl(210, 15, 30), hsl(25, 20, 70), hsl(0, 0, 20), hsl(180, 25, 80)],
    joyeria: [hsl(20, 10, 11), hsl(210, 15, 14), hsl(35, 25, 20), hsl(0, 0, 8), hsl(340, 15, 16)],
    belleza: [hsl(345, 50, 92), hsl(170, 25, 90), hsl(0, 0, 97), hsl(30, 40, 88), hsl(280, 25, 90)],
    electronica: [hsl(0, 0, 96), hsl(220, 15, 12), hsl(210, 20, 90), hsl(0, 0, 18), hsl(190, 20, 92)],
    juguetes: [hsl(48, 95, 65), hsl(195, 75, 65), hsl(350, 80, 78), hsl(120, 50, 65), hsl(270, 60, 78)],
    regalos: [hsl(95, 25, 86), hsl(30, 45, 88), hsl(200, 25, 85), hsl(10, 30, 80), hsl(50, 40, 85)],
    libros: [hsl(28, 40, 34), hsl(40, 35, 85), hsl(15, 30, 25), hsl(120, 15, 30), hsl(35, 25, 70)],
  }[cat][v];
  const gr = x.createLinearGradient(0, 0, 0, CH); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.12, paredes); gr.addColorStop(0.86, paredes); gr.addColorStop(0.87, '#6d655c'); gr.addColorStop(1, '#4a443f');
  x.fillStyle = gr; x.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 5; i++) { const g2 = x.createRadialGradient(26 + i * 51, 6, 0, 26 + i * 51, 6, 30); g2.addColorStop(0, '#fffbe8cc'); g2.addColorStop(1, '#fffbe800'); x.fillStyle = g2; x.fillRect(i * 51, 0, 51, 40); }
  const color = () => hsl((tono + R(140)) % 360, R(70, 25), R(65, 30));
  const piso = 110;
  if (cat === 'cafe') {
    rect('#2b2522', 150, 14, 80, 34); for (let i = 0; i < 4; i++) rect('#e8e0cf', 158, 20 + i * 7, R(60, 30), 2);
    rect(['#6b4a2f', '#3b2a1f', '#d9d2c5', '#7a5a3a', '#2f4a3a'][v], 20, 70, 216, piso - 70); rect('#f2efe9', 18, 68, 220, 4);
    rect('#cfe6ec88', 30, 52, 90, 16); for (let i = 0; i < 9; i++) circ(color(), 38 + i * 9.5, 62, 3.5);
    rect('#b8bec2', 150, 52, 34, 16); circ('#333', 158, 60, 2); circ('#333', 176, 60, 2);
    for (let i = 0; i < 3; i++) { rect('#222', 60 + i * 60, 0, 1, 26); circ('#ffd98a', 60 + i * 60, 28, 6); }
  } else if (cat === 'restaurante') {
    rect('#00000033', 0, 0, CW, CH); rect(color(), 30, 22, 50, 32); rect(color(), 176, 22, 50, 32);
    for (let i = 0; i < 12; i++) rect(color(), 96 + i * 5.5, 30 - R(6), 3, 14 + R(6));
    rect('#5a3b25', 92, 44, 72, 3);
    for (let i = 0; i < 3; i++) { const cx = 50 + i * 78; x.fillStyle = '#3a2a20'; x.beginPath(); x.ellipse(cx, 92, 26, 6, 0, 0, TAU); x.fill(); rect('#3a2a20', cx - 2, 92, 4, 16); rect('#5b4535', cx - 34, 84, 6, 24); rect('#5b4535', cx + 28, 84, 6, 24); circ('#ffd07a', cx, 40, 6); rect('#111', cx, 0, 1, 34); }
  } else if (cat === 'ropa') {
    for (const lado of [0, 1]) { const x0 = lado ? 176 : 14; rect('#888', x0, 34, 66, 2); for (let i = 0; i < 12; i++) rect(color(), x0 + 2 + i * 5.3, 36, 4.5, R(34, 22)); }
    for (let i = 0; i < 2; i++) { const cx = 108 + i * 40; circ('#e9e4dd', cx, 44, 6); rect(color(), cx - 9, 51, 18, 30); rect('#e9e4dd', cx - 3, 81, 2, 26); rect('#e9e4dd', cx + 1, 81, 2, 26); }
    rect('#c8b9a6', 90, 90, 76, 6); for (let i = 0; i < 5; i++) rect(color(), 94 + i * 14, 82, 12, 8);
  } else if (cat === 'calzado') {
    rect(color(), 96, 14, 64, 52); x.fillStyle = '#ffffff55'; x.beginPath(); x.moveTo(96, 66); x.lineTo(160, 14); x.lineTo(160, 30); x.lineTo(110, 66); x.fill();
    for (const x0 of [8, 170]) for (let f = 0; f < 5; f++) { rect('#bdb6ad', x0, 26 + f * 17, 78, 2); for (let i = 0; i < 4; i++) { x.fillStyle = color(); x.beginPath(); x.ellipse(x0 + 10 + i * 19, 22 + f * 17, 8, 3.5, 0, 0, TAU); x.fill(); } }
    rect('#4a4a4a', 100, 92, 56, 8);
  } else if (cat === 'joyeria') {
    for (let i = 0; i < 6; i++) { x.fillStyle = '#fff6d822'; x.beginPath(); x.moveTo(20 + i * 44, 0); x.lineTo(6 + i * 44, 80); x.lineTo(34 + i * 44, 80); x.fill(); }
    for (let i = 0; i < 3; i++) { const cx = 20 + i * 80; rect('#d8f0ff44', cx, 66, 56, 18); rect('#1e1a18', cx, 84, 56, 24); for (let j = 0; j < 7; j++) circ(R() < 0.6 ? '#f2d27a' : '#e8eef5', cx + 6 + j * 7.4, 76, 2); }
    rect('#f2d27a', 100, 24, 56, 2); for (let j = 0; j < 6; j++) circ('#f6e3a8', 106 + j * 9, 36, 3);
  } else if (cat === 'belleza') {
    for (const x0 of [10, 172]) for (let f = 0; f < 4; f++) { rect('#ffffff', x0, 34 + f * 18, 74, 2); for (let i = 0; i < 9; i++) { rect(hsl(R(360), 50, 75), x0 + 3 + i * 8, 22 + f * 18, 5, 12); rect('#c9a96b', x0 + 3 + i * 8, 20 + f * 18, 5, 2); } }
    x.strokeStyle = '#f5e6c8'; x.lineWidth = 3; x.beginPath(); x.ellipse(128, 44, 22, 28, 0, 0, TAU); x.stroke(); for (let i = 0; i < 10; i++) circ('#fff4c2', 128 + 27 * Math.cos(i / 10 * TAU), 44 + 33 * Math.sin(i / 10 * TAU), 2.5);
    rect('#e9d8d0', 96, 88, 64, 20);
  } else if (cat === 'electronica') {
    const pantalla = (a, b, w, h) => { const g3 = x.createLinearGradient(a, b, a + w, b + h); g3.addColorStop(0, hsl(tono, 80, 55)); g3.addColorStop(1, hsl((tono + 80) % 360, 80, 35)); x.fillStyle = g3; x.fillRect(a, b, w, h); };
    pantalla(70, 14, 116, 44); rect('#111', 68, 12, 120, 2);
    for (const x0 of [16, 150]) { rect('#e5e7ea', x0, 84, 90, 6); rect('#c9ccd0', x0 + 40, 90, 10, 18); for (let i = 0; i < 4; i++) { rect('#222', x0 + 6 + i * 21, 74, 14, 10); pantalla(x0 + 7 + i * 21, 75, 12, 8); } }
  } else if (cat === 'juguetes') {
    for (const x0 of [6, 178]) for (let f = 0; f < 4; f++) { rect('#ffffff', x0, 36 + f * 18, 72, 2); for (let i = 0; i < 6; i++) rect(hsl(R(360), 80, 60), x0 + 2 + i * 12, 24 + f * 18, 10, 12); }
    circ('#a0703f', 128, 74, 20); circ('#a0703f', 128, 46, 13); circ('#a0703f', 118, 36, 5); circ('#a0703f', 138, 36, 5); circ('#222', 124, 45, 1.5); circ('#222', 132, 45, 1.5);
    for (let i = 0; i < 5; i++) { const bx = 90 + i * 19; rect('#00000055', bx, 22, 1, 12); circ(hsl(R(360), 85, 60), bx, 18, 6); }
  } else if (cat === 'regalos') {
    for (const x0 of [10, 172]) for (let f = 0; f < 3; f++) { rect('#9c7a58', x0, 40 + f * 22, 74, 3); for (let i = 0; i < 6; i++) { const c = color(); if (R() < 0.5) rect(c, x0 + 3 + i * 12, 28 + f * 22, 9, 12); else circ(c, x0 + 8 + i * 12, 34 + f * 22, 5); } }
    for (let i = 0; i < 4; i++) { const bx = 92 + i * 18, c = color(); rect(c, bx, 80, 14, 14); rect('#fff', bx + 6, 80, 2, 14); rect('#fff', bx, 86, 14, 2); }
    circ('#3f7a3a', 128, 54, 14); rect('#6b4a2f', 124, 66, 8, 12);
  } else if (cat === 'libros') {
    for (let f = 0; f < 5; f++) { rect('#4a3020', 6, 22 + f * 18, 244, 3); for (let bx = 8; bx < 248;) { const w = R(5, 2.5); rect(hsl(R(360), R(50, 20), R(55, 25)), bx, 25 + f * 18 - R(14, 10), w, 14); bx += w + 0.6; } }
    rect('#00000088', 92, 86, 72, 22); rect('#7a5a3a', 90, 84, 76, 4);
  }
  x.fillStyle = '#ffffff10'; x.beginPath(); x.moveTo(30, 0); x.lineTo(70, 0); x.lineTo(20, CH); x.lineTo(-20, CH); x.fill();   // reflejo
  rect('#2b3236', 0, 0, CW, 3); rect('#2b3236', 0, CH - 4, CW, 4); rect('#2b3236', 0, 0, 3, CH); rect('#2b3236', CW - 3, 0, 3, CH);
  rect('#2b3236', 84, 0, 2, CH); rect('#2b3236', 170, 0, 2, CH);   // montantes (la puerta queda en el centro)
}
// Noche: luces apagadas y, en los rubros con persiana, la reja metálica baja.
function oscurecer(x, persiana) {
  x.fillStyle = 'rgba(4,7,12,0.8)'; x.fillRect(0, 0, CW, CH);
  x.fillStyle = '#7fd0ff22'; x.fillRect(120, 4, 16, 4);                 // luz de emergencia
  if (!persiana) return;
  x.fillStyle = '#9aa3a855'; for (let i = 0; i < CW; i += 5) x.fillRect(i, 0, 1, CH);
  x.fillStyle = '#9aa3a877'; for (let j = 4; j < CH; j += 10) x.fillRect(0, j, CW, 1.5);
}
// Locales cerrados: persiana baja, o panel decorado de obra ("hoarding") como se usa en los locales vacíos.
function dibujarCerrado(x, estilo, R) {
  if (estilo === 'persiana') {
    for (let j = 0; j < CH; j += 6) { const g = x.createLinearGradient(0, j, 0, j + 6); g.addColorStop(0, '#b9c0c4'); g.addColorStop(0.6, '#8d9599'); g.addColorStop(1, '#5f676b'); x.fillStyle = g; x.fillRect(0, j, CW, 6); }
    x.fillStyle = '#3d4447'; x.fillRect(0, CH - 10, CW, 10);
    x.fillStyle = '#fbfaf5'; x.fillRect(92, 50, 72, 30); x.fillStyle = '#222'; x.font = '700 11px "Segoe UI", sans-serif'; x.textAlign = 'center';
    x.fillText('CERRADO', 128, 63); x.font = '9px "Segoe UI", sans-serif'; x.fillText('temporalmente', 128, 75);
    return;
  }
  const [fondo, hoja, titulo, sub] = estilo === 'proximamente' ? ['#0f4f45', '#2f8a5a', 'PRÓXIMAMENTE', 'Una nueva tienda llega a Jewel'] : ['#4a2a5e', '#c06fb0', 'EN REMODELACIÓN', 'Disculpe las molestias'];
  x.fillStyle = fondo; x.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 40; i++) {
    x.save(); x.translate(R(CW), R(CH)); x.rotate(R(TAU)); x.fillStyle = hoja + (R() < 0.5 ? '99' : 'cc');
    if (estilo === 'proximamente') { x.beginPath(); x.ellipse(0, 0, R(16, 8), R(5, 3), 0, 0, TAU); x.fill(); }
    else for (let p = 0; p < 5; p++) { x.rotate(TAU / 5); x.beginPath(); x.ellipse(5, 0, 5, 2.5, 0, 0, TAU); x.fill(); }
    x.restore();
  }
  x.fillStyle = '#ffffffe6'; x.fillRect(28, 44, 200, 40); x.fillStyle = fondo; x.textAlign = 'center';
  x.font = '600 20px Georgia, serif'; x.fillText(titulo, 128, 64); x.font = '10px "Segoe UI", sans-serif'; x.fillText(sub, 128, 78);
}
function atlasVidrieras() {
  return lienzo(CW * COLS, CH * FILAS, (x) => {
    const en = (celda, dibujar) => { x.save(); x.translate((celda % COLS) * CW, Math.floor(celda / COLS) * CH); x.beginPath(); x.rect(0, 0, CW, CH); x.clip(); dibujar(); x.restore(); };
    CLAVES.forEach((cat, ic) => {
      for (let v = 0; v < VARIANTES; v++) {
        en(celdaDia(cat, v), () => dibujarVidriera(x, cat, v, azar(ic * 31 + v * 7 + 1)));
        en(celdaNoche(cat, v), () => { dibujarVidriera(x, cat, v, azar(ic * 31 + v * 7 + 1)); oscurecer(x, CATEGORIAS[cat].persiana); });
      }
    });
    CERRADOS.forEach((estilo, k) => {
      en(celdaCerrado(estilo, false), () => dibujarCerrado(x, estilo, azar(k + 99)));
      en(celdaCerrado(estilo, true), () => { dibujarCerrado(x, estilo, azar(k + 99)); x.fillStyle = 'rgba(4,7,12,0.55)'; x.fillRect(0, 0, CW, CH); });
    });
  });
}
const uvCelda = (celda, ancho, alto, cols, filas) => {
  const u0 = ((celda % cols) * ancho + 2) / (ancho * cols), u1 = ((celda % cols) * ancho + ancho - 2) / (ancho * cols);
  const v1 = 1 - (Math.floor(celda / cols) * alto + 2) / (alto * filas), v0 = 1 - (Math.floor(celda / cols) * alto + alto - 2) / (alto * filas);
  return [u0, v0, u1, v1];
};

// Letreros: una celda de 512 x 64 px por tienda, con estilos variados (solo texto: nada de logotipos).
const FUENTES = ['Georgia, serif', '"Segoe UI", sans-serif', '"Trebuchet MS", sans-serif', 'Verdana, sans-serif', '"Palatino Linotype", serif',
  '"Arial Black", sans-serif', '"Courier New", monospace', '"Century Gothic", sans-serif', '"Franklin Gothic Medium", sans-serif', 'Garamond, serif', 'Impact, sans-serif'];
function atlasLetreros(tiendas) {
  const cols = 4, filas = Math.ceil(tiendas.length / cols);
  const tex = lienzo(512 * cols, 64 * filas, (x) => {
    tiendas.forEach((t, k) => {
      const R = azar(k * 13 + 5), cx = (k % cols) * 512, cy = Math.floor(k / cols) * 64;
      const claro = R() < 0.3, h = R(360) | 0;
      x.fillStyle = claro ? hsl(h, 20, 92) : hsl(h, R(45, 10), R(26, 9)); x.fillRect(cx, cy, 512, 64);
      if (R() < 0.4) { x.strokeStyle = claro ? '#00000044' : '#ffffff55'; x.lineWidth = 2; x.strokeRect(cx + 6, cy + 6, 500, 52); }
      let texto = t.nombre; if (R() < 0.45) texto = texto.toUpperCase();
      const fuente = FUENTES[R(FUENTES.length) | 0], peso = R() < 0.5 ? '600' : '400', estilo = R() < 0.15 ? 'italic ' : '';
      x.letterSpacing = texto === texto.toUpperCase() ? `${R(6, 1) | 0}px` : '0px';
      let tam = 40; x.font = `${estilo}${peso} ${tam}px ${fuente}`;
      while (x.measureText(texto).width > 470 && tam > 14) { tam -= 2; x.font = `${estilo}${peso} ${tam}px ${fuente}`; }
      x.fillStyle = claro ? hsl(h, 50, 22) : R() < 0.5 ? '#fff7e8' : hsl((h + 40) % 360, 70, 80);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(texto, cx + 256, cy + 34);
    });
  });
  tex.anisotropy = 8;
  return { tex, cols, filas };
}

// Quad vertical (dos triángulos) centrado en c, de ancho w entre las alturas y0 e y1, mirando hacia n.
function quad(pos, nor, uv, c, t, n, w, y0, y1, [u0, v0, u1, v1]) {
  const A = c.clone().addScaledVector(t, -w / 2), B = c.clone().addScaledVector(t, w / 2);
  const P = [[A, y0, u0, v0], [B, y0, u1, v0], [B, y1, u1, v1], [A, y0, u0, v0], [B, y1, u1, v1], [A, y1, u0, v1]];
  for (const [p, y, u, v] of P) { pos.push(p.x, c.y + y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, v); }
}
function geometria(pos, nor, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

export function tiendas() {
  const g = new THREE.Group(); g.name = 'Tiendas';
  const lista = locales();

  // 1) Tiendas reales: cada una ocupa el local libre más cercano a su ángulo real, en su mismo nivel.
  const reales = TIENDAS_OSM.slice().sort((p, q) => p.nivel - q.nivel || p.a - q.a);
  const difAng = (p, q) => { const d = Math.abs(p - q) % TAU; return Math.min(d, TAU - d); };
  let sinLugar = 0;
  for (const o of reales) {
    let mejor = null;
    for (const l of lista) if (l.nivel === o.nivel && !l.nombre && (!mejor || difAng(l.a, o.a) < difAng(mejor.a, o.a))) mejor = l;
    if (!mejor) { sinLugar++; continue; }
    Object.assign(mejor, { nombre: o.nombre, categoria: categoriaDe(o.tipo), real: true, tipoOSM: o.tipo, horario: leerHorario(o.horario), unidad: o.unidad, cocina: o.cocina });
  }
  // 2) Tiendas propias en los locales que quedaron libres. En los pisos altos hay más restaurantes.
  const R = azar(2024), usados = new Set(lista.filter(l => l.nombre).map(l => l.nombre));
  const libres = lista.filter(l => !l.nombre);
  for (const l of libres) {
    const pesos = CLAVES.map(k => CATEGORIAS[k].peso * (l.nivel >= 4 && (k === 'restaurante' || k === 'cafe') ? 2.5 : 1));
    let u = R(pesos.reduce((p, q) => p + q)), cat = CLAVES[0];
    for (let k = 0; k < CLAVES.length; k++) { u -= pesos[k]; if (u <= 0) { cat = CLAVES[k]; break; } }
    let nombre;
    do nombre = `${PREFIJOS[cat][R(PREFIJOS[cat].length) | 0]} ${PALABRAS[R(PALABRAS.length) | 0]}`; while (usados.has(nombre));
    usados.add(nombre);
    Object.assign(l, { nombre, categoria: cat, real: false, horario: leerHorario(null) });
  }
  // 3) Diez locales propios cerrados, repartidos por los niveles (dos por nivel).
  const estilos = ['proximamente', 'remodelacion', 'persiana', 'proximamente', 'persiana', 'remodelacion', 'proximamente', 'persiana', 'remodelacion', 'persiana'];
  let e = 0;
  for (let nivel = 1; nivel <= 5; nivel++) {
    const delNivel = libres.filter(l => l.nivel === nivel);
    for (const f of [0.3, 0.75]) {
      const l = delNivel[Math.floor(f * delNivel.length)];
      if (!l) continue;
      l.cerrado = estilos[e++ % estilos.length];
      if (l.cerrado !== 'persiana') l.nombre = l.cerrado === 'proximamente' ? 'Próxima apertura' : 'Local en remodelación';
    }
  }
  lista.forEach((l, i) => {
    l.i = i; l.variante = R(VARIANTES) | 0;
    l.unidad ??= `L${l.nivel}-${String(i + 1).padStart(3, '0')} (numeración propia)`;
  });

  // 4) Geometría combinada: una malla para todas las vidrieras y otra para todos los letreros.
  const atlas = atlasVidrieras();
  const conLetrero = lista.filter(l => l.cerrado !== 'proximamente' && l.cerrado !== 'remodelacion');
  const letreros = atlasLetreros(conLetrero);
  const vp = [], vn = [], vu = [], lp = [], ln = [], lu = [];
  const uvDia = [], uvNoche = [];
  for (const l of lista) {
    const dia = l.cerrado ? celdaCerrado(l.cerrado, false) : celdaDia(l.categoria, l.variante);
    const noche = l.cerrado ? celdaCerrado(l.cerrado, true) : celdaNoche(l.categoria, l.variante);
    uvDia.push(uvCelda(dia, CW, CH, COLS, FILAS)); uvNoche.push(uvCelda(noche, CW, CH, COLS, FILAS));
    quad(vp, vn, vu, l.p, l.t, l.n, ANCHO - 0.5, VIDRIO[0], VIDRIO[1], uvDia.at(-1));
  }
  // La franja oscura (0,35 m de fondo, centrada a 0,02 m) termina a 0,195 m: el letrero va 3 cm delante.
  conLetrero.forEach((l, k) => quad(lp, ln, lu, l.p.clone().addScaledVector(l.n, 0.225), l.t, l.n, ANCHO - 1.1, FRANJA[0] + 0.2, FRANJA[1] - 0.2,
    uvCelda(k, 512, 64, letreros.cols, letreros.filas)));
  const vidrieras = std(0xffffff, { map: atlas, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.55, roughness: 0.16, metalness: 0.15 });
  const mVid = new THREE.Mesh(geometria(vp, vn, vu), vidrieras); mVid.receiveShadow = true;
  const mLet = new THREE.Mesh(geometria(lp, ln, lu), new THREE.MeshBasicMaterial({ map: letreros.tex }));
  // Selección: cada vidriera (o letrero) son dos triángulos, así que el triángulo tocado indica el local.
  for (const [malla, deCara] of [[mVid, h => lista[Math.floor(h.faceIndex / 2)]], [mLet, h => conLetrero[Math.floor(h.faceIndex / 2)]]]) {
    malla.userData.seleccionar = h => { const l = deCara(h); resaltar(l); return ficha(l); };
    malla.userData.resaltar = on => { if (!on) resaltar(null); };
  }
  // Columnas entre locales y franja oscura detrás de cada letrero.
  const metal = std(0xc9d1d4, { metalness: 0.7, roughness: 0.3 }), franja = std(0x2b3034, { roughness: 0.5 });
  const cols = [], franjas = [], d = new THREE.Object3D();
  const caja = (destino, p, s, n) => { d.position.copy(p); d.lookAt(p.clone().add(n)); d.updateMatrix(); destino.push({ p: p.toArray(), s, q: d.quaternion.clone() }); };
  lista.forEach((l, i) => {
    for (const lado of [-1, 1]) {
      const vecino = lista[i + lado];
      const pegado = vecino && vecino.nivel === l.nivel && Math.abs(vecino.a - l.a) < (ANCHO * 1.3) / l.r;
      if (lado === 1 && pegado) continue;                              // la columna compartida la pone el vecino
      caja(cols, l.p.clone().addScaledVector(l.t, (lado * ANCHO) / 2).setY(l.y + 2.45), [0.5, 4.9, 0.6], l.n);
    }
    caja(franjas, l.p.clone().addScaledVector(l.n, 0.02).setY(l.y + (FRANJA[0] + FRANJA[1]) / 2), [ANCHO, FRANJA[1] - FRANJA[0], 0.35], l.n);
  });
  const caja1 = new THREE.BoxGeometry(1, 1, 1);
  g.add(mVid, mLet, instancias(caja1, metal, cols), instancias(caja1, franja, franjas, false));

  // Marco que resalta la tienda elegida.
  const marco = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(ANCHO, 5, 0.6)), new THREE.LineBasicMaterial({ color: 0x3dffcf }));
  marco.visible = false; marco.raycast = () => { }; g.add(marco);
  function resaltar(l) {
    marco.visible = !!l;
    if (!l) return;
    marco.position.copy(l.p).addScaledVector(l.n, 0.1).setY(l.y + 2.5);
    marco.lookAt(marco.position.clone().add(l.n));
  }

  // Estado de apertura según el reloj de Singapur.
  let horaActual = 12, diaActual = 1, entrar = () => { };
  const abierta = l => !l.cerrado && l.horario.abierta(diaActual, horaActual);
  function actualizar(horas, dia, n) {
    vidrieras.emissiveIntensity = THREE.MathUtils.lerp(0.55, 1.05, n);
    if (Math.abs(horas - horaActual) < 1 / 60 && dia === diaActual) return;    // se revisa una vez por minuto simulado
    horaActual = horas; diaActual = dia;
    const uv = mVid.geometry.attributes.uv;
    lista.forEach((l, i) => {
      const [u0, v0, u1, v1] = abierta(l) || (l.cerrado && n < 0.5) ? uvDia[i] : uvNoche[i];
      uv.array.set([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], i * 12);
    });
    uv.needsUpdate = true;
  }
  function ficha(l) {
    const cat = CATEGORIAS[l.categoria], datos = [];
    if (l.cerrado === 'proximamente' || l.cerrado === 'remodelacion') datos.push(['Estado', l.cerrado === 'proximamente' ? 'Local vacío, con panel de obra' : 'Cerrado por remodelación']);
    else {
      datos.push(['Rubro', cat.nombre]);
      if (l.cocina) datos.push(['Cocina (OSM)', l.cocina.replace(/;/g, ', ').replace(/_/g, ' ')]);
      datos.push(['Horario', l.cerrado ? 'Cerrado temporalmente' : l.horario.texto], ['Ahora', abierta(l) ? 'Abierta' : 'Cerrada']);
    }
    datos.push(['Nivel', `L${l.nivel}`], ['Unidad', l.unidad], ['Origen', l.real ? 'OpenStreetMap (nombre real)' : 'Tienda propia (inventada)']);
    return {
      nombre: l.nombre,
      texto: l.real ? `Tienda real de Jewel, ubicada según su nivel y su ángulo en OpenStreetMap.` : l.cerrado ? 'Uno de los 10 locales cerrados de la galería.' : 'Tienda propia para completar los locales que OSM no tiene.',
      datos,
      acciones: abierta(l) ? [['Entrar a la tienda', () => entrar(l)]] : [],
    };
  }

  // Interior: se construye al entrar y se libera al salir (no ocupa memoria mientras tanto).
  let dentro = null;
  function abrirInterior(l) {
    cerrarInterior();
    dentro = crearInterior(l, ANCHO - 0.5, l.fondo);
    dentro.grupo.position.copy(l.p);
    dentro.grupo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(l.t, new THREE.Vector3(0, 1, 0), l.n));
    dentro.grupo.updateMatrixWorld(true);
    g.add(dentro.grupo);
    return dentro;
  }
  function cerrarInterior() {
    if (!dentro) return;
    g.remove(dentro.grupo);
    dentro.grupo.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); }
    });
    dentro = null;
  }

  const cuenta = { total: lista.length, reales: lista.filter(l => l.real).length, cerradas: lista.filter(l => l.cerrado).length, sinLugar };
  console.info(`Tiendas: ${cuenta.total} locales, ${cuenta.reales} reales (OSM), ${cuenta.cerradas} cerrados, ${sinLugar} reales sin lugar`);
  return {
    grupo: g, lista, cuenta, abierta, actualizar, abrirInterior, cerrarInterior,
    vidrieras: mVid, ficha, resaltar,
    alEntrar(fn) { entrar = fn; },
    // Puntos para llevar la cámara frente a la vidriera.
    // A 7,5 m se ve la vidriera entera con su letrero (franja de 3,75 a 4,95 m) aunque el directorio tape un lado.
    frente: l => ({ pos: l.p.clone().addScaledVector(l.n, 7.5).setY(l.y + 2.2), obj: l.p.clone().setY(l.y + 2.7) }),
    tick: dt => dentro?.tick(dt),
  };
}

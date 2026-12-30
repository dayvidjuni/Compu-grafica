// Integrante 3 — Skytrain: viga elevada con dos vías y un convoy de tres vagones.
// Trazado real (OpenStreetMap): cruza el edificio de fachada a fachada a 14 m de la cascada.
// En OSM la vía es "oneway: alternating": el tren va y vuelve, como aquí.
import * as THREE from 'three';
import { MEDIDAS, VIA_CENTRO, std, suelo, coordS } from '../comun.js';

const Y = MEDIDAS.via.y, Z = MEDIDAS.via.z;
const EXTREMOS = [-175, 175];          // centro del tren al dar la vuelta (fuera del edificio)
const VMAX = 14, ACEL = 1.1;           // m/s y m/s² (unos 50 km/h de crucero)
const LARGO = 11.8, ANCHO = 2.7, ALTO = 3.3, SEPARACION = 0.7;   // vagón (aproximado)

export function tren() {
  const via = new THREE.Group(), g = new THREE.Group();
  const caja = (padre, [w, h, d], mat, [x, y, z], sombra = true) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z);
    o.castShadow = sombra; o.receiveShadow = true; padre.add(o); return o;
  };

  // Viga de hormigón (lleva dos vías) y pilares. Dentro del edificio los pilares se apoyan en las terrazas.
  const hormigon = std(0xcfccc4, { roughness: 0.9 }), gris = std(0x8f9696, { roughness: 0.6 });
  const largoVia = EXTREMOS[1] - EXTREMOS[0] + 80;
  caja(via, [largoVia, 1.6, 7.6], hormigon, [0, Y - 0.8, VIA_CENTRO]);
  for (const z of [Z, Z - 3.8]) for (const dz of [-0.85, 0.85]) caja(via, [largoVia, 0.25, 0.6], gris, [0, Y + 0.12, z + dz], false);
  for (const dz of [-3.7, 3.7]) caja(via, [largoVia, 0.9, 0.2], hormigon, [0, Y + 0.45, VIA_CENTRO + dz], false);
  const pilares = [21, 45, 69, 93, 125, 155, 185, 215];
  for (const ax of pilares) for (const x of [-ax, ax]) {
    const { s } = coordS(x, VIA_CENTRO), base = s < 1 ? suelo(x, VIA_CENTRO) : 0, alto = Y - 1.6 - base;
    caja(via, [2, alto, 2.6], hormigon, [x, base + alto / 2, VIA_CENTRO]);
    caja(via, [2.4, 0.8, 7.8], hormigon, [x, Y - 2, VIA_CENTRO]);
  }

  // Convoy: el grupo padre se desplaza en X; los vagones conservan sus distancias.
  const blanco = std(0xf1f3f4, { metalness: 0.35, roughness: 0.28 });
  const franja = std(0x138a7a, { metalness: 0.2, roughness: 0.4 });
  const ventanas = std(0x14262f, { metalness: 0.4, roughness: 0.1, emissive: 0xffe4b5, emissiveIntensity: 0.15 });
  const oscuro = std(0x2a2f33), puertas = std(0xd9dee0, { metalness: 0.4, roughness: 0.3 });
  for (let c = 0; c < 3; c++) {
    const v = new THREE.Group(); v.position.x = (c - 1) * (LARGO + SEPARACION);
    caja(v, [LARGO, ALTO - 0.5, ANCHO], blanco, [0, 0.35 + (ALTO - 0.5) / 2, 0], false);
    caja(v, [LARGO - 0.4, 0.5, ANCHO - 0.3], oscuro, [0, 0.3, 0], false);
    caja(v, [LARGO - 1.2, 1.05, ANCHO + 0.04], ventanas, [0, 1.95, 0], false);
    caja(v, [LARGO + 0.02, 0.25, ANCHO + 0.05], franja, [0, 1.2, 0], false);
    caja(v, [LARGO - 3, 0.35, ANCHO - 1], gris, [0, ALTO + 0.05, 0], false);
    for (const x of [-2.6, 2.6]) caja(v, [1.6, 2.2, ANCHO + 0.06], puertas, [x, 1.45, 0], false);
    if (c !== 1) { const sgn = c === 0 ? -1 : 1; caja(v, [0.12, 1.5, ANCHO - 0.4], ventanas, [sgn * (LARGO / 2 + 0.02), 2, 0], false); }
    g.add(v);
  }
  g.position.set(EXTREMOS[0], Y + 0.25, Z);

  // Movimiento de ida y vuelta: acelera, va a velocidad constante y frena a tiempo para detenerse.
  let x = EXTREMOS[0], dir = 1, v = 0, espera = 2;
  g.userData.tick = dt => {
    if (espera > 0) { espera -= dt; return; }
    const destino = dir > 0 ? EXTREMOS[1] : EXTREMOS[0], resta = Math.abs(destino - x);
    v = Math.min(v + ACEL * dt, VMAX, Math.sqrt(2 * ACEL * resta));
    x += dir * Math.max(v, 0.3) * dt;
    if ((destino - x) * dir <= 0.02) { x = destino; v = 0; dir = -dir; espera = 4; }
    g.position.x = x;
  };
  g.userData.estado = () => ({ x, dir, v, espera });      // para la cámara del viaje en tren
  g.userData.ficha = {
    nombre: 'Skytrain',
    texto: 'Tren automático que une las terminales y atraviesa Jewel por encima del Forest Valley. El óculo se desplazó para dejarle paso.',
    datos: [['Trazado (OSM)', 'a 14 m del eje de la cascada'], ['Altura de la vía', `≈ ${Y} m (nivel 2)`], ['Velocidad aquí', `${Math.round(VMAX * 3.6)} km/h`]],
  };
  g.userData.resaltar = on => blanco.emissive.setHex(on ? 0x0b7d6c : 0);
  return { tren: g, via, ventanas };
}

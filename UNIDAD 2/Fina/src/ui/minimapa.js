// Minimapa: planta real del edificio (OpenStreetMap) con la cámara, su dirección de vista y el tren.
import { CONTORNO, VIA, NORTE, RADIO_ESTANQUE } from '../datos/plano_jewel.js';

export function minimapa(canvas) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  const xs = CONTORNO.map(p => p[0]), zs = CONTORNO.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const k = Math.min((W - 36) / (maxX - minX), (H - 40) / (maxZ - minZ));
  const ox = (W - (maxX - minX) * k) / 2, oz = 14 + (H - 26 - (maxZ - minZ) * k) / 2;
  const X = x => ox + (x - minX) * k, Z = z => oz + (z - minZ) * k;
  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

  return function dibujar(cam, objetivo, trenX) {
    ctx.clearRect(0, 0, W, H);
    // Planta
    ctx.beginPath(); CONTORNO.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); ctx.closePath();
    ctx.fillStyle = '#1e4038cc'; ctx.fill(); ctx.strokeStyle = '#8fd6c2'; ctx.lineWidth = 1.2; ctx.stroke();
    // Estanque
    ctx.beginPath(); ctx.arc(X(0), Z(0), RADIO_ESTANQUE * k, 0, Math.PI * 2); ctx.fillStyle = '#7fd3e6'; ctx.fill();
    // Vía y tren
    ctx.strokeStyle = '#e8925a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, Z(VIA.a[1])); ctx.lineTo(W, Z(VIA.a[1])); ctx.stroke();
    ctx.fillStyle = '#ffd2a8'; ctx.fillRect(X(trenX - 18.4), Z(VIA.a[1]) - 2.5, 36.8 * k, 5);
    // Cámara: punto y cuña en la dirección de la vista
    const cx = limitar(X(cam.position.x), 6, W - 6), cz = limitar(Z(cam.position.z), 6, H - 6);
    const ang = Math.atan2(objetivo.z - cam.position.z, objetivo.x - cam.position.x), ab = 0.45;
    ctx.beginPath(); ctx.moveTo(cx, cz); ctx.arc(cx, cz, 22, ang - ab, ang + ab); ctx.closePath();
    ctx.fillStyle = '#ffb04a66'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cz, 4, 0, Math.PI * 2); ctx.fillStyle = '#ff8a2a'; ctx.fill();
    // Norte real y escala
    const nx = W - 16, nz = 18;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(nx, nz); ctx.lineTo(nx + NORTE[0] * 10, nz + NORTE[1] * 10); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '10px system-ui'; ctx.textAlign = 'center'; ctx.fillText('N', nx + NORTE[0] * 10, nz + NORTE[1] * 10 - 3);
    ctx.fillRect(10, H - 12, 50 * k, 2); ctx.textAlign = 'left'; ctx.fillText('50 m', 14 + 50 * k, H - 8);
  };
}

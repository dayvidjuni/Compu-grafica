// Sonido ambiental (opcional): rumor de agua sintetizado con ruido filtrado, sin archivos de audio.
// El volumen baja con la distancia a la cascada.
export function crearSonido() {
  let ctx = null, ganancia = null, activo = false;

  function iniciar() {
    ctx = new AudioContext();
    const n = ctx.sampleRate * 4, F = ctx.sampleRate * 0.2, buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let canal = 0; canal < 2; canal++) {
      const crudo = new Float32Array(n + F);
      let marron = 0;
      for (let i = 0; i < n + F; i++) { const blanco = Math.random() * 2 - 1; marron = (marron + 0.02 * blanco) / 1.02; crudo[i] = marron * 2.5 + blanco * 0.06; }
      const d = buf.getChannelData(canal);
      for (let i = 0; i < n; i++) d[i] = i < F ? crudo[i] * (i / F) + crudo[n + i] * (1 - i / F) : crudo[i]; // bucle sin chasquido
    }
    const fuente = ctx.createBufferSource(); fuente.buffer = buf; fuente.loop = true;
    const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 1600;
    ganancia = ctx.createGain(); ganancia.gain.value = 0;
    fuente.connect(filtro).connect(ganancia).connect(ctx.destination); fuente.start();
  }

  return {
    alternar() { if (!ctx) iniciar(); activo = !activo; ctx.resume(); return activo; },
    actualizar(distancia, pausa) {
      if (!ganancia) return;
      const meta = activo && !pausa ? Math.min(0.7, 22 / Math.max(distancia, 1)) : 0;
      ganancia.gain.setTargetAtTime(meta, ctx.currentTime, 0.3);
    },
  };
}

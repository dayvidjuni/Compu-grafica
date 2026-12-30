# Manual de usuario: Jewel Changi en 3D

Recorrido interactivo por Jewel Changi Airport (Singapur) a escala real. Se puede ver la cascada Rain Vortex, viajar en el Skytrain, entrar a las tiendas y cambiar la hora del día.

![Vista de paseo con la cascada](docs/img/1-paseo.jpg)

## 1. Qué se necesita

- Computadora con Chrome, Edge o Firefox actualizado (el navegador debe permitir WebGL 2).
- Teclado y ratón. Los botones de la pantalla hacen lo mismo que las teclas.
- Para ejecutarlo en la propia computadora: [Node.js](https://nodejs.org) 22.12 o superior.

## 2. Cómo abrirlo

### En línea

Entrar a **https://dayvidjuni.github.io/Compu-grafica/**. No hay que instalar nada.

### En la propia computadora

```bash
git clone https://github.com/dayvidjuni/Compu-grafica.git
cd "Compu-grafica/UNIDAD 2/Fina"
npm ci
npm run dev
```

Abrir en el navegador la dirección que muestra la terminal (normalmente http://localhost:5173).

> Abrir `index.html` con doble clic no funciona: el proyecto necesita el servidor que inicia `npm run dev`.

## 3. Empezar

1. Esperar a que el botón **Cargando…** cambie a **Comenzar recorrido**.
2. Hacer clic en **Comenzar recorrido**.
3. La cámara queda frente a la cascada. Arrastrar con el ratón para mirar alrededor.

![Pantalla de inicio](docs/img/0-inicio.jpg)

## 4. Mover la cámara

| Gesto | Acción |
|---|---|
| Arrastrar con clic izquierdo | Girar |
| Arrastrar con clic derecho | Desplazarse |
| Rueda del ratón | Acercar o alejar |

## 5. Vistas

| Tecla | Vista |
|---|---|
| `1` | Paseo: frente a la cascada |
| `2` | Elevada: el estanque desde arriba |
| `3` | General: el edificio completo |
| `4` | Aeropuerto: pistas, terminales y aviones |
| `5` | Canopy Park: los juegos del Nivel 5 |
| `R` | Volver a la vista inicial |

| General (`3`) | Aeropuerto (`4`) |
|---|---|
| ![Vista general](docs/img/3-general.jpg) | ![Vista del aeropuerto](docs/img/4-aeropuerto.jpg) |

## 6. Viajar en el Skytrain

1. Presionar `T` para subir a la cabina.
2. Arrastrar para mirar alrededor durante el viaje.
3. Presionar `T` o `Esc` para bajar.

## 7. Buscar una tienda y entrar

1. Presionar `D` para abrir el directorio.
2. Escribir un nombre o un rubro, o filtrar por nivel (L1 a L5).
3. Hacer clic en la tienda: la cámara va hasta su vidriera y aparece su ficha.
4. Hacer clic en **Entrar a la tienda**.
5. Presionar `Esc` para salir.

El botón **Entrar a la tienda** solo aparece si la tienda está abierta a la hora que marca el reloj. Si no aparece, presionar `N` para pasar al día o mover el deslizador de la hora.

| Directorio | Dentro de una tienda |
|---|---|
| ![Directorio de tiendas](docs/img/7-directorio.jpg) | ![Interior de una tienda](docs/img/8-tienda.jpg) |

## 8. Ver información de un objeto

Hacer clic en la cascada, el tren, la cubierta, una tienda, una atracción, un avión o la torre. Se abre una ficha con sus datos. `Esc` la cierra.

## 9. Hora, luces y sonido

| Tecla o control | Acción |
|---|---|
| `N` | Cambiar entre día (13:00) y noche (20:45) |
| Deslizador del reloj | Elegir cualquier hora |
| `×600` | Adelantar el reloj: 10 minutos por segundo |
| `H` | Volver a la hora actual de Singapur |
| `L` | Espectáculo de luces nocturno |
| `M` | Activar o quitar el sonido |
| `Espacio` | Pausar o reanudar |

Al abrir, la escena usa la hora actual de Singapur, así que puede empezar de noche.

![Espectáculo de luces](docs/img/9-noche.jpg)

## 10. Problemas frecuentes

| Problema | Solución |
|---|---|
| Se ve lento | Presionar `Q` (calidad baja) o `B` (quitar el brillo). Cerrar otras pestañas |
| La calidad bajó sola | Es normal si el equipo no llega a 28 FPS. `Q` vuelve a calidad alta |
| Se queda en «Cargando…» o la pantalla está en blanco | Actualizar el navegador y activar la aceleración por hardware en su configuración |
| Las teclas no responden | Hacer clic sobre la escena. Mientras se escribe en el buscador, las teclas no controlan el recorrido |
| No se puede entrar a una tienda | Está cerrada a esa hora, o es uno de los 10 locales que nunca abren (persiana, próxima apertura o remodelación) |

Datos de mapa © colaboradores de OpenStreetMap, licencia ODbL.

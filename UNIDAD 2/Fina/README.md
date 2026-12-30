# Jewel Changi en Three.js

Recorrido interactivo por Jewel Changi Airport (Singapur) a escala real 1:1. Incluye el Forest Valley, la cascada Rain Vortex, el Skytrain, el Canopy Park y 210 tiendas a las que se puede entrar, con el aeropuerto de Changi alrededor, todo armado desde datos de OpenStreetMap. El sol sigue la posición real de Singapur según la hora.

Solo usa Three.js (r188) y sus complementos oficiales (`three/addons`). Vite sirve y empaqueta el proyecto.

**Ver en línea:** https://dayvidjuni.github.io/Compu-grafica/ · **[Manual de usuario](MANUAL_DE_USUARIO.md)**

```bash
npm ci
npm run dev        # abre la dirección que muestra la terminal (http://localhost:5173)
npm run build      # versión final en dist/
npm run preview    # sirve dist/ para probar la versión final
```

Agregar `?hora=20.5` a la dirección fija la hora inicial (20:30 en Singapur). Sin el parámetro, arranca en la hora real de Singapur.

## Controles

| Tecla / gesto | Acción |
|---|---|
| Arrastrar | Girar la cámara (dentro del tren o de una tienda: mirar alrededor) |
| Clic derecho + arrastrar | Desplazar |
| Rueda o pellizco | Acercar / alejar (con límites según la vista) |
| `1` | Paseo: (0, 4, 28) mirando a (0, 15, 0), la vista de la propuesta |
| `2` | Elevada: mira el estanque y el piso pulido |
| `3` | General: el edificio entero con la torre de control y las terminales |
| `4` | Aeropuerto: pistas, calles de rodaje, terminales y aviones |
| `5` | Canopy Park: red elástica, toboganes y laberintos del Nivel 5 |
| `T` | Subir al Skytrain y viajar en la cabina (otra vez `T` o `Esc` para bajar) |
| `D` | Directorio de tiendas: buscar por nombre o rubro, filtrar por nivel |
| `R` | Volver a la vista inicial |
| `N` | Ir a las 13:00 o a las 20:45 (el sol recorre el cielo hasta esa hora) |
| `H` | Volver a la hora real de Singapur |
| Deslizador del reloj | Elegir cualquier hora del día |
| Botón `×600` | Avance rápido: un día en 2 min 24 s |
| `L` | Espectáculo de luces nocturno |
| `B` | Brillo (bloom) sí / no |
| `Q` | Calidad alta / baja |
| `M` | Sonido ambiental |
| `Espacio` | Pausar / reanudar (agua, tren, aviones y reloj) |
| Clic en un objeto | Ficha con datos: cascada, tren, cubierta, tiendas, atracciones, aviones, terminales, torre |
| `Esc` | Salir de la tienda, bajar del tren o cerrar la ficha y el directorio |

En la ficha de una tienda abierta aparece **Entrar a la tienda**. Las cerradas no tienen ese botón.

## Qué hay en la escena

| Parte | Cómo está hecha | Datos |
|---|---|---|
| Edificio, cubierta y cascada | Contorno real extruido, malla de la cubierta con InstancedMesh, cortina de agua con LatheGeometry y textura animada | OSM + ficha oficial de Jewel |
| Tiendas (210 locales) | Fachadas en un solo BufferGeometry con atlas de CanvasTexture. Cada tienda cambia de textura según su horario | 126 con nombre, nivel y horario de OSM; 74 inventadas; 10 cerradas |
| Interiores | Se arman al entrar (`src/scene/interiores.js`) y se eliminan al salir. Hay 10 rubros con mobiliario distinto | Modelo propio |
| Canopy Park | Laberinto de setos generado con backtracking, laberinto de espejos, cuencos de niebla, toboganes con TubeGeometry, red para caminar y red elástica animada | Posiciones de OSM (Nivel 5); medidas aproximadas |
| Sol real | Aproximación del Astronomical Almanac para lat 1,3644, lon 103,9915 (UTC+8). La luz, el cielo, las sombras y el haz del óculo siguen esa dirección | 27/12/2026: amanecer 07:06, mediodía a 65° de elevación, ocaso 19:06 |
| Aeropuerto | Suelo pintado en un lienzo de 2048 × 4096 (1,2 m por píxel), pistas con marcas, terminales extruidas, torre con LatheGeometry, aviones genéricos con InstancedMesh | 4 pistas, 565 calles de rodaje, 172 plataformas, 263 puestos, 5 terminales, torre de 78 m (OSM) |
| Aviones en movimiento | Uno aterriza en la 20R, otro despega por la 20C y dos ruedan por calles de rodaje reales. De noche llevan luces de navegación | Rutas de OSM |
| Brillo (bloom) | EffectComposer → RenderPass → UnrealBloomPass → OutputPass → FXAAPass. De día solo brillan el sol y los reflejos fuertes; de noche, lámparas, ventanas y agua | — |
| Piso pulido | `Reflector` de three/addons con un shader propio (desenfoque de 5 muestras y Fresnel). Solo refleja la capa 1: cascada, cubierta, tren y cielo | — |
| Haces de luz | Cilindro oblicuo con mezcla aditiva que baja del óculo en la dirección del sol, con 400 motas de polvo. Aparece con el sol sobre 14° | — |

## Escala real

Origen en el centro del estanque, 1 unidad = 1 metro, Y = altura sobre el Nivel 1. El plano se gira 23,3° para que la vía del Skytrain quede paralela al eje X; la brújula del minimapa marca el norte real.

| Dato | Valor | Fuente |
|---|---|---|
| Contorno del edificio | 206,5 × 153,2 m, 24.761 m² | OpenStreetMap, way 744520551 |
| Estanque de la Rain Vortex | Ø 21,6 m | OpenStreetMap, way 720156415 |
| Trazado del Skytrain | a 14 m del eje de la cascada | OpenStreetMap, ways 1391092317 y 173016139 |
| Altura del edificio | 37 m | OpenStreetMap (`height=37`) |
| Cascada | 40 m, del óculo al sótano B2 | Ficha oficial de Jewel (abr. 2026) |
| Puente Canopy | 50 m de largo, a 23 m de altura | Ficha oficial de Jewel |
| Cubierta | 9.304 paneles, ~14.000 barras, ~5.000 nodos | Buro Happold / STRUCTURE magazine |
| Tiendas con nombre | 126, niveles L1 a L5 | OpenStreetMap (tiendas y locales dentro del contorno) |
| Aeropuerto | pistas, rodajes, plataformas, puestos, terminales, hangares y torre | OpenStreetMap (Overpass, 27/12/2026) |

### Lo que es aproximado (para decirlo en la defensa)

- **Pisos y óculo**: no hay planos públicos con estas medidas. Cada piso mide 6 m de alto, el óculo 6 m de radio y la vía está a 10 m.
- **Lugar de cada tienda**: OSM da el nombre y el nivel, pero no la posición exacta de la vidriera. Cada tienda real ocupa el local libre más cercano a su punto de OSM en su nivel. Los locales tienen 7 m de frente, y la numeración (`L2-085`) es propia.
- **Tiendas inventadas**: hay 74, con nombres propios (palabras del jardín y la selva: «Atelier Musgo», «Tinta Manglar»), no marcas reales. Su ficha dice «Tienda propia (inventada)». Junto con los 10 cerrados completan los 84 locales que OSM deja vacíos.
- **10 locales cerrados**: dos por nivel. Hay 4 con persiana metálica, 3 con cartel de próxima apertura y 3 en remodelación. Fuera de horario, las tiendas apagan la luz, y las de moda, calzado, joyería y electrónica además bajan la reja.
- **Canopy Park**: las atracciones están en el sector que indica OSM, pero comprimidas para caber en la losa del Nivel 5 (unos 12 m de ancho).
- **Alrededores**: el área pavimentada alrededor de Jewel es una elipse de 165 × 150 m, porque OSM no la tiene como polígono. La terminal T1 se separó 4 m de la fachada de Jewel porque en OSM se superponen.
- **Aviones**: modelos genéricos sin librea de ninguna aerolínea, en el 72 % de los puestos. Si el puesto vecino está a más de 62 m, el avión es de fuselaje ancho.

## Organización del código

| Archivo | Responsable | Contenido |
|---|---|---|
| `src/comun.js` | Todos | Medidas reales, contorno en polares, perfil de la cubierta, terrazas, sectores del Canopy, utilidades |
| `src/datos/*.js` | — | Generados desde OpenStreetMap (no editar a mano) |
| `src/scene/atrio.js` | Integrante 1 | Cubierta, columnas, pisos, galerías, jardineras, puente |
| `src/scene/tiendas.js` | Integrante 1 | Locales, asignación de tiendas reales, horarios, atlas de fachadas y letreros, entrar y salir |
| `src/scene/interiores.js` | Integrante 1 | Interior de cada rubro: cafetería, restaurante, moda, calzado, joyería, belleza, electrónica, juguetes, regalos, libros |
| `src/scene/canopy.js` | Integrante 2 | Atracciones del Canopy Park y redes |
| `src/environment/jardin.js` | Integrante 2 | Terrazas, árboles instanciados, palmeras y arbustos |
| `src/effects/agua.js` | Integrante 2 | Cortina de agua, embudo de acrílico, gotas recicladas |
| `src/effects/haces.js` | Integrante 2 | Haz de luz del óculo y polvo |
| `src/effects/reflejo.js` | Integrante 2 | Piso pulido con Reflector |
| `src/objects/tren.js` | Integrante 3 | Viga, pilares y convoy de 3 vagones con ida y vuelta |
| `src/objects/aeropuerto.js` | Integrante 3 | Suelo, pistas, terminales, torre, aviones y luces nocturnas |
| `src/effects/sol.js` | Integrante 3 | Posición del sol y hora local de Singapur |
| `src/effects/iluminacion.js` | Integrante 3 | Cielo con shader, sol y luna con sombra, luces nocturnas, entorno PMREM |
| `src/effects/postproceso.js` | Integrante 3 | Compositor, bloom y FXAA |
| `src/controls/camara.js` | Integrante 3 | Cámara de 55°, OrbitControls, 5 vistas, viaje en el tren, cámara dentro de una tienda |
| `src/controls/seleccion.js` | Integrante 3 | Raycaster, fichas y botones de acción |
| `src/ui/minimapa.js`, `src/ui/directorio.js` | Integrante 3 | Minimapa con la planta real; directorio de tiendas |
| `src/effects/sonido.js` | Opcional | Rumor de agua sintetizado (Web Audio) |
| `src/main.js` | Todos | Integración, reloj, teclado, calidad automática y bucle de animación |

## Parámetros para la defensa

| Qué cambiar | Dónde |
|---|---|
| Velocidad y aceleración del tren | `VMAX` y `ACEL` en `src/objects/tren.js` |
| Cantidad de gotas, salpicaduras y bruma | `nube(1600, …)`, `nube(1000, …)`, `nube(140, …)` en `src/effects/agua.js` |
| Número de árboles y arbustos | `ARBOLES` y `ARBUSTOS` en `src/environment/jardin.js` |
| Resolución de la sombra | `sol.shadow.mapSize` en `src/effects/iluminacion.js` (4096) |
| Fuerza y umbral del brillo | `render()` en `src/effects/postproceso.js` (día 0,22 / 1,6; noche 0,7 / 0,75) |
| Resolución del reflejo | `ESCALA` en `src/effects/reflejo.js` (0,45 de la pantalla) |
| Frente de cada local | `ANCHO` en `src/scene/tiendas.js` (7 m) |
| Estilo de los locales cerrados | lista `estilos` en `src/scene/tiendas.js` |
| Aviones estacionados | `R() > 0.72` en `src/objects/aeropuerto.js` |
| Posición de las vistas | `VISTAS` en `src/controls/camara.js` |

## Rendimiento

El contador de FPS está en el minimapa. Medido en la laptop del equipo (Intel UHD, Chrome con ANGLE / Direct3D 11, ventana de 1400 × 820, calidad alta con brillo):

| Vista | Día (13:00) | Noche (21:00) |
|---|---|---|
| 1 Paseo | 40-42 | 29-31 |
| 2 Elevada (con reflejo) | 36-40 | 30-34 |
| 3 General | 43-45 | 38-40 |
| 4 Aeropuerto | 51-55 | 43-47 |
| 5 Canopy Park | 37-38 | 31-33 |
| Dentro de una tienda | 39-51 | — |
| Viaje en el Skytrain | 38-41 | — |

La calidad baja (`Q`) gana unos 10 FPS: resolución 1:1, sin brillo y sin reflejo. Si en los primeros segundos del recorrido la calidad alta no llega a 28 FPS, la escena pasa sola a calidad baja una vez; `Q` vuelve a alta.

Lo que más costaba era el antialiasing MSAA: con 4 muestras en el compositor la escena caía a 20 FPS. Ahora el canvas no usa antialias y FXAA suaviza los bordes al final, casi sin costo. Si aun así hace falta más velocidad, bajar `sol.shadow.mapSize` a 2048, después las partículas del agua y después `ARBOLES`.

## Regenerar los datos de OpenStreetMap

Los datos ya generados están en `src/datos/`, así que este paso no hace falta para ejecutar el proyecto. Los scripts y los datos de origen están en `Requisitos/plano_real/`, que no se incluye en el repositorio. Con esa carpeta, desde la raíz del proyecto:

```bash
python Requisitos/plano_real/osm_a_plano.py Requisitos/plano_real/jewel_osm.json src/datos/plano_jewel.js Requisitos/plano_real/plano_jewel_1a1.svg
python -X utf8 Requisitos/plano_real/osm_extra.py Requisitos/plano_real/changi_aeropuerto_osm.json Requisitos/plano_real/tiendas_jewel_osm.json src/datos
```

## Correcciones respecto a la primera versión

- La escena empezaba en la vista elevada y `R` iba a la vista 2. Ahora empieza y vuelve a la vista de paseo de la propuesta (55°, (0, 4, 28) → (0, 15, 0)).
- La transición de cámara no terminaba si el destino quedaba fuera de `maxDistance`. Ahora se liberan los límites durante el movimiento y se restauran al llegar.
- La sombra quedaba congelada con el tren en su posición inicial. Ahora el tren no proyecta sombra, y la del edificio solo se recalcula cuando el sol se mueve más de 0,25°.
- El aro del estanque flotaba 0,8 m sobre el borde, y las vitrinas de las galerías quedaban enterradas bajo la última terraza.
- La selección ignoraba lo que tapaba al objeto.
- `THREE.Clock` (obsoleto en r188) se cambió por `THREE.Timer`, y `PCFSoftShadowMap` (eliminado) por `PCFShadowMap`.
- El código estaba minificado. Ahora está separado y comentado para poder explicarlo.

Datos de mapa © colaboradores de OpenStreetMap, licencia ODbL (https://www.openstreetmap.org/copyright).

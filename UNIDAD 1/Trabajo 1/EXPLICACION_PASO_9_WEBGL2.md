# Guía Magistral: Paso 9 – Esfera 3D, Normales, Iluminación de Lambert y Textura Procedural UV en WebGL2

**Cátedra:** Computación Gráfica (Nivel Bajo Nivel / Arquitectura de GPU)  
**Entorno:** WebGL2 (OpenGL ES 3.0) + Vanilla JavaScript (Arquitectura de Renderizado sin bibliotecas externas)  
**Archivos bajo estudio:** `index.html` y `js/main.js`

---

## Introducción y Relación entre `index.html` y `js/main.js`

En la arquitectura web para gráficos interactivos, el archivo `index.html` actúa como el **anfitrión de superficie de dibujo y contexto de presentación**, mientras que `js/main.js` asume el rol del **motor de renderizado (Graphics Engine)**.

### Análisis de `index.html`:
```html
<canvas id="glCanvas" width="900" height="600"></canvas>
<script src="js/main.js"></script>
```

1. **Resolución de Backbuffer vs. Resolución CSS:**  
   Los atributos `width="900"` y `height="600"` del elemento `<canvas>` determinan el tamaño real del **Default Framebuffer** (el búfer de dibujo en la VRAM de la GPU). Si se modificara el tamaño del canvas mediante CSS (`canvas { width: 100vw; height: 100vh; }`) sin actualizar los atributos del elemento DOM, la GPU dibujaría sobre una cuadrícula de $900 \times 600$ píxeles que luego el compositor del navegador estiraría por interpolación bilineal, provocando distorsión o pérdida de nitidez.
2. **Carga síncrona/secuencial:**  
   La etiqueta `<script src="js/main.js">` se ejecuta tras instanciarse el DOM del canvas, garantizando que `document.getElementById("glCanvas")` no sea nulo.

---

## 1. Mapa Conceptual y Flujo del Pipeline Gráfico

El pipeline programable de WebGL2 es una máquina de estados determinista donde los datos geométricos y de control viajan desde el espacio de usuario en la CPU hasta los transistores de renderizado de la GPU.

### Diagrama del Flujo de Datos (Dataflow Pipeline)

```
[CPU: JavaScript en main.js]
  │
  ├── 1. Generación Paramétrica: crearEsfera()
  │      -> Posiciones (x,y,z), Normales (nx,ny,nz), Coordenadas UV (u, 1-v)
  │      -> Índices de triangulación (p1, p2, ...)
  │
  ├── 2. Transferencia a VRAM (Host -> Device Memory Bus):
  │      -> gl.bufferData(gl.ARRAY_BUFFER, Float32Array, gl.STATIC_DRAW)
  │      -> gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint16Array, gl.STATIC_DRAW)
  │      -> gl.texImage2D(..., Uint8Array)
  │
  ├── 3. Enlace de Estados (State Capture):
  │      -> Vertex Array Object (VAO) memoriza punteros, strides y offsets
  │
  └── 4. Bucle por Cuadro (Render Loop - requestAnimationFrame):
         -> Calcula Matrices (M, V, P), Dirección de Luz, Timer
         -> gl.uniformMatrix4fv, gl.uniform3fv
         -> gl.drawElements(gl.TRIANGLES, ...)
                    │
════════════════════╪═══════════════════════════════════════════════════════
[GPU: Hardware de Renderizado]
                    ▼
     [1. Input Assembler / Vertex Puller]
         Lee VBO e IBO según el VAO activo (32 bytes de stride).
                    │
                    ▼
     [2. Vertex Shader (por cada vértice)]
         Transforma posición: gl_Position = P * V * M * Pos
         Transforma normal:   vNormal = normalize(mat3(M) * aNormal)
         Pasa coordenadas:   vTexCoord = aTexCoord
                    │
                    ▼
     [3. Ensamblado de Primitivas y Recorte (Clipping & Culling)]
         Construye triángulos en Espacio Canónico (NDC: [-1, 1]^3).
                    │
                    ▼
     [4. Rasterizador (Rasterization & Interpolator)]
         Convierte triángulos en fragmentos (candidatos a píxel).
         Interpola barycéntricamente vNormal y vTexCoord.
                    │
                    ▼
     [5. Fragment Shader (por cada fragmento)]
         Lee textura con sampler2D mediante texture(uTexture, vTexCoord).
         Calcula Lambert: diffuse = max(dot(normalize(vNormal), L), 0.0).
         Combina: color = texel.rgb * (ambient + (1 - ambient) * diffuse).
                    │
                    ▼
     [6. Per-Fragment Operations (Depth Test & Stencil)]
         gl.DEPTH_TEST compara el valor z del fragmento con el Depth Buffer.
         Si pasa la prueba, sobreescribe Color y Profundidad.
                    │
                    ▼
     [7. Framebuffer / Swapchain] -> Píxel visible en pantalla.
```

---

## 2. Desglose Bloque por Bloque

---

### Bloque 1: Inicialización del Contexto

```javascript
const canvas = document.getElementById("glCanvas");
const gl = canvas.getContext("webgl2");
if (!gl) throw new Error("WebGL2 no está disponible en este navegador.");

gl.viewport(0, 0, canvas.width, canvas.height);
gl.clearColor(0.0, 0.0, 0.0, 1.0);
gl.enable(gl.DEPTH_TEST);
```

#### Variables y Funciones Clave:
- **`canvas.getContext("webgl2")`**: Inicializa la máquina de estados de WebGL2 basada en **OpenGL ES 3.0**. Otorga acceso a las características modernas: Vertex Array Objects (VAO) nativos, GLSL ES 3.00, texturas de punto flotante y buffers uniformes (UBO).
- **`gl.viewport(x, y, width, height)`**: Define la **Transformación de Viewport**. Especifica la correspondencia afín que proyecta las *Normalized Device Coordinates* (NDC), comprendidas en el rango $[-1, 1]$ para $X$ e $Y$, a las coordenadas de ventana en píxeles físicos del canvas: $[0, 900] \times [0, 600]$.
- **`gl.clearColor(R, G, B, A)`**: Establece el valor con el que se rellenará el búfer de color cada vez que se ejecute `gl.clear(gl.COLOR_BUFFER_BIT)`. En este caso, negro puro y opaco (`0.0, 0.0, 0.0, 1.0`).
- **`gl.enable(gl.DEPTH_TEST)`**: Habilita la **Prueba de Profundidad (Z-buffering)**. Sin esta directiva, los fragmentos se pintarían según el orden en que fueron emitidos los triángulos (algoritmo del pintor), provocando que caras posteriores sobreescriban a las delanteras. Con el Depth Test activo, la GPU consulta el **Depth Buffer**; si el fragmento actual está más cerca de la cámara que el valor existente, se actualiza el píxel; si está detrás, es descartado inmediatamente.

---

### Bloque 2: Generación Paramétrica de la Esfera (`crearEsfera`)

```javascript
function crearEsfera(radio, segmentosLatitud, segmentosLongitud) {
    const vertices = [];
    const indices = [];

    for (let lat = 0; lat <= segmentosLatitud; lat++) {
        const v = lat / segmentosLatitud;
        const phi = v * Math.PI;

        for (let lon = 0; lon <= segmentosLongitud; lon++) {
            const u = lon / segmentosLongitud;
            const theta = u * Math.PI * 2;

            const nx = Math.sin(phi) * Math.cos(theta);
            const ny = Math.cos(phi);
            const nz = Math.sin(phi) * Math.sin(theta);

            const x = radio * nx;
            const y = radio * ny;
            const z = radio * nz;

            vertices.push(x, y, z, nx, ny, nz, u, 1.0 - v);
        }
    }
...
```

#### Fundamentos Matemáticos:
1. **Coordenadas Esféricas ($\phi, \theta$):**
   - **Ángulo de Latitud o Cenit ($\phi \in [0, \pi]$):**  
     $v = \frac{\text{lat}}{\text{segmentosLatitud}} \in [0, 1]$.  
     $\phi = v \cdot \pi$.  
     Cuando $\phi = 0$, nos ubicamos en el polo norte ($+Y$). Cuando $\phi = \pi$, en el polo sur ($-Y$).
   - **Ángulo de Longitud o Azimut ($\theta \in [0, 2\pi]$):**  
     $u = \frac{\text{lon}}{\text{segmentosLongitud}} \in [0, 1]$.  
     $\theta = u \cdot 2\pi$.  
     Gira una vuelta completa alrededor del eje vertical $Y$.

2. **Cálculo de la Normal Unitaria $(nx, ny, nz)$ y Posición $(x, y, z)$:**
   En una esfera centrada en el origen, el vector normal en cualquier punto de la superficie es el vector director que parte del centro hacia la superficie con magnitud 1:
   $$\mathbf{N} = \begin{pmatrix} \sin(\phi)\cos(\theta) \\ \cos(\phi) \\ \sin(\phi)\sin(\theta) \end{pmatrix}$$
   Dado que $\sin^2(\phi)\cos^2(\theta) + \cos^2(\phi) + \sin^2(\phi)\sin^2(\theta) = \sin^2(\phi)(\cos^2(\theta)+\sin^2(\theta)) + \cos^2(\phi) = \sin^2(\phi) + \cos^2(\phi) = 1$, la norma $\|\mathbf{N}\| = 1$ de manera analítica.  
   Por tanto, la posición en el espacio es simplemente la normal escalada por el radio:
   $$\mathbf{P} = r \cdot \mathbf{N} = (r \cdot nx, \, r \cdot ny, \, r \cdot nz)$$

3. **Mapeo UV e Inversión de $V$ (`1.0 - v`):**
   - $u$ mapea de $0$ a $1$ horizontalmente a lo largo de la textura.
   - En el estándar de texturas de WebGL/OpenGL, el origen $(0,0)$ de las coordenadas de textura reside en la **esquina inferior izquierda**. Sin embargo, el bucle de latitud inicia en el polo norte ($\text{lat}=0, v=0$). Si usáramos $v$ directo, la textura se renderizaría invertida de cabeza respecto a la esfera. La transformación `1.0 - v` alinea el polo norte con la parte superior de la imagen ($V=1.0$).

4. **Construcción Topológica de Triángulos (Indexación):**
```javascript
for (let lat = 0; lat < segmentosLatitud; lat++) {
    for (let lon = 0; lon < segmentosLongitud; lon++) {
        const p1 = lat * (segmentosLongitud + 1) + lon;
        const p2 = p1 + (segmentosLongitud + 1);

        indices.push(p1, p2, p1 + 1);
        indices.push(p1 + 1, p2, p2 + 1);
    }
}
```
- Cada celda de la cuadrícula esférica (quad) está delimitada por 4 vértices:
  - `p1`: Vértice superior izquierdo.
  - `p1 + 1`: Vértice superior derecho.
  - `p2`: Vértice inferior izquierdo (en la fila $\text{lat}+1$).
  - `p2 + 1`: Vértice inferior derecho.
- Cada celda se divide en 2 triángulos: $\triangle(p1, p2, p1+1)$ y $\triangle(p1+1, p2, p2+1)$.
- El orden de los vértices sigue la regla de la mano derecha (**Counter-Clockwise / CCW**), garantizando que las caras frontales apunten hacia el exterior de la esfera.

---

### Bloque 3: Pipeline de Shaders (GLSL ES 3.00)

```glsl
#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aTexCoord;

uniform mat4 uModelMatrix;
uniform mat4 uViewMatrix;
uniform mat4 uProjectionMatrix;

out vec3 vNormal;
out vec2 vTexCoord;

void main() {
    gl_Position = uProjectionMatrix * uViewMatrix * uModelMatrix * vec4(aPosition, 1.0);
    vNormal = normalize(mat3(uModelMatrix) * aNormal);
    vTexCoord = aTexCoord;
}
```

#### Vertex Shader:
- **`#version 300 es`**: Declara formalmente que el shader compila bajo especificación GLSL ES 3.00 (WebGL2). Debe ser siempre la primera línea sin espacios en blanco previos.
- **`in`**: Define variables de atributos por vértice que se extraen secuencialmente de los búferes de memoria GPU (`aPosition`, `aNormal`, `aTexCoord`).
- **`uniform`**: Variables globales constantes para todos los vértices de una llamada de dibujo, alimentadas por la CPU (`uModelMatrix`, `uViewMatrix`, `uProjectionMatrix`).
- **`out`**: Variables de salida que serán interpoladas suavemente por el rasterizador a lo largo de la superficie del triángulo antes de llegar al Fragment Shader.
- **Transformación de Posición:**
  $$\mathbf{P}_{\text{clip}} = \mathbf{M}_{\text{proj}} \cdot \mathbf{M}_{\text{view}} \cdot \mathbf{M}_{\text{model}} \cdot \begin{pmatrix} x \\ y \\ z \\ 1 \end{pmatrix}$$
  Esta multiplicación de matrices transforma el vértice desde el **Espacio Local** $\rightarrow$ **Espacio de Mundo** $\rightarrow$ **Espacio de Vista/Cámara** $\rightarrow$ **Espacio de Recorte (Clip Space)**.
- **Transformación de la Normal:**
  `vNormal = normalize(mat3(uModelMatrix) * aNormal);`  
  ¿Por qué `mat3(uModelMatrix)`? La traslación de la matriz $4 \times 4$ (fila 4 / columna 4) no debe alterar la dirección de un vector direccional. Al recortar a la submatriz $3 \times 3$, conservamos solo la rotación y la escala. Dado que en este ejercicio la esfera solo sufre rotaciones puras (matrices ortogonales donde $\mathbf{R}^{-T} = \mathbf{R}$), multiplicar directamente por $\text{mat3}(\mathbf{M})$ preserva la ortogonalidad de la normal.

---

```glsl
#version 300 es
precision highp float;

in vec3 vNormal;
in vec2 vTexCoord;

uniform vec3 uLightDirection;
uniform float uAmbientStrength;
uniform sampler2D uTexture;

out vec4 outColor;

void main() {
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uLightDirection);
    float diffuse = max(dot(N, L), 0.0);
    float illumination = uAmbientStrength + (1.0 - uAmbientStrength) * diffuse;
    vec4 texel = texture(uTexture, vTexCoord);
    vec3 finalColor = texel.rgb * illumination;
    outColor = vec4(finalColor, texel.a);
}
```

#### Fragment Shader:
- **`precision highp float;`**: Obligatorio en fragment shaders de GLSL ES 3.00; define precisión de punto flotante de 32 bits (evita artefactos visuales en cálculos de iluminación y coordenadas de textura).
- **`sampler2D uTexture`**: Tipo opaco que representa la unidad de texturizado a la cual el shader accede mediante coordenadas UV.
- **`texture(uTexture, vTexCoord)`**: Función intrínseca de GLSL ES 3.00 que efectúa el muestreo y filtrado del texel correspondiente en las coordenadas $(u, v)$.
- **Modelo de Iluminación Difusa de Lambert:**
  $$\text{diffuse} = \max(\mathbf{N} \cdot \mathbf{L}, 0.0)$$
  El producto punto $\mathbf{N} \cdot \mathbf{L} = \|\mathbf{N}\|\|\mathbf{L}\|\cos(\alpha)$. Dado que $\mathbf{N}$ y $\mathbf{L}$ están normalizados ($\|\mathbf{N}\| = \|\mathbf{L}\| = 1$), el producto escalar representa el coseno del ángulo de incidencia de la luz:
  - Si la luz incide perpendicular ($\alpha = 0^\circ$), $\cos(0) = 1.0$ (máximo brillo).
  - Si incide rasante ($\alpha = 90^\circ$), $\cos(90) = 0.0$.
  - Si la superficie da la espalda a la luz ($\alpha > 90^\circ$), el coseno es negativo; la función `max(..., 0.0)` corta el valor a 0 para impedir sombras negativas físicamente imposibles.
- **Factor de Iluminación Global:**
  $$\text{illumination} = I_{\text{ambient}} + (1.0 - I_{\text{ambient}}) \cdot \text{diffuse}$$
  Garantiza que las caras en penumbra total conserven al menos el 20% de iluminación base (`uAmbientStrength = 0.20`), evitando zonas negras no iluminadas por la dispersión ambiental.
- **Color Final:** El color del texel se modula multiplicativamente por el escalar de iluminación: $\mathbf{C} = \mathbf{T}_{\text{rgb}} \cdot \text{illumination}$.

---

#### Compilación, Enlace y Manejo de Errores:
```javascript
function compShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw new Error("Error al compilar shader:\n" + gl.getShaderInfoLog(s));
    }
    return s;
}
```
1. `gl.createShader(type)`: Instancia un objeto shader en el driver de la GPU (`VERTEX_SHADER` o `FRAGMENT_SHADER`).
2. `gl.shaderSource(s, src)`: Sube el código fuente en texto plano a la GPU.
3. `gl.compileShader(s)`: El compilador de la GPU traduce el código GLSL a microcódigo binario específico de la arquitectura del procesador gráfico.
4. `gl.getShaderParameter(s, gl.COMPILE_STATUS)`: Verifica si hubo errores de sintaxis o tipos. Si falla, `gl.getShaderInfoLog(s)` extrae la traza de diagnóstico de la GPU.
5. `gl.createProgram()`, `gl.attachShader()`, `gl.linkProgram()`: Une el Vertex Shader y el Fragment Shader en un ejecutable unificado (**Program Object**), resolviendo las interfaces de entrada/salida entre ambas etapas.

---

### Bloque 4: Configuración de Memoria en GPU (VAO y VBOs)

```javascript
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);

gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iBuffer);

const stride = 8 * Float32Array.BYTES_PER_ELEMENT; // 8 * 4 = 32 bytes

// aPosition
const locPos = gl.getAttribLocation(prog, "aPosition");
gl.enableVertexAttribArray(locPos);
gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, stride, 0);

// aNormal
const locNorm = gl.getAttribLocation(prog, "aNormal");
gl.enableVertexAttribArray(locNorm);
gl.vertexAttribPointer(locNorm, 3, gl.FLOAT, false, stride, 3 * Float32Array.BYTES_PER_ELEMENT); // offset: 12 bytes

// aTexCoord
const locTexCoord = gl.getAttribLocation(prog, "aTexCoord");
gl.enableVertexAttribArray(locTexCoord);
gl.vertexAttribPointer(locTexCoord, 2, gl.FLOAT, false, stride, 6 * Float32Array.BYTES_PER_ELEMENT); // offset: 24 bytes
```

#### Anatomía del Búfer Intercalado (*Interleaved Buffer*):
Cada vértice en el arreglo `vertices` está empaquetado en una estructura contigua en memoria:

| Atributo | Componentes | Tipo | Tamaño (Bytes) | Desplazamiento (*Offset*) |
|---|---|---|---|---|
| **`aPosition`** | $X, Y, Z$ | `gl.FLOAT` (32-bit) | $3 \times 4 = 12$ bytes | **`0` bytes** |
| **`aNormal`** | $NX, NY, NZ$ | `gl.FLOAT` (32-bit) | $3 \times 4 = 12$ bytes | **`12` bytes** (`3 * 4`) |
| **`aTexCoord`** | $U, V$ | `gl.FLOAT` (32-bit) | $2 \times 4 = 8$ bytes | **`24` bytes** (`6 * 4`) |
| **TOTAL (STRIDE)** | **8 floats** | — | **32 bytes** | — |

```
Dirección de Memoria del Buffer:
|--------- Vértice 0 (32 bytes) ---------|--------- Vértice 1 (32 bytes) ---------|
[ X  Y  Z ][ NX NY NZ ][ U  V ]          [ X  Y  Z ][ NX NY NZ ][ U  V ]
|<--12b-->||<--12b--->||<-8b->|          |<--12b-->||<--12b--->||<-8b->|
^          ^           ^                 ^
Offset 0   Offset 12   Offset 24         Offset 32 (Próximo vértice)
```

- **¿Qué es un VAO (Vertex Array Object)?**  
  Es un contenedor de estados en la GPU que memoriza todas las asociaciones de buffers (`gl.bindBuffer`), punteros de atributos (`gl.vertexAttribPointer`) y la habilitación de índices (`gl.enableVertexAttribArray`). Al dibujar en el render loop, solo se necesita invocar `gl.bindVertexArray(vao)` en lugar de reconfigurar decenas de estados por llamada de dibujo.
- **`gl.ARRAY_BUFFER` vs `gl.ELEMENT_ARRAY_BUFFER`:**
  - `gl.ARRAY_BUFFER`: Almacena datos crudos de vértices (posiciones, normales, UVs).
  - `gl.ELEMENT_ARRAY_BUFFER`: Almacena la lista de índices que definen la conectividad de los triángulos. Cuando un VAO está activo, este buffer queda registrado internamente en el VAO.

---

### Bloque 5: Texturizado en Memoria (`crearTexturaProcedural`)

```javascript
function crearTexturaProcedural(gl) {
    const ancho = 8;
    const alto = 4;
    const data = new Uint8Array(ancho * alto * 4); // 8 * 4 * 4 = 128 bytes

    for (let y = 0; y < alto; y++) {
        for (let x = 0; x < ancho; x++) {
            const index = (y * ancho + x) * 4;
            const esNaranja = (x + y) % 2 === 0;

            if (esNaranja) {
                data[index] = 245; data[index + 1] = 125; data[index + 2] = 30; data[index + 3] = 255;
            } else {
                data[index] = 30; data[index + 1] = 120; data[index + 2] = 220; data[index + 3] = 255;
            }
        }
    }
...
```

1. **Estructura en Memoria del `Uint8Array`:**
   Se genera un patrón de tablero de ajedrez (*checkerboard*) de $8 \times 4$ texels. Cada texel ocupa 4 bytes contiguos sin signo (`Uint8Array`): $[R, G, B, A]$ en el rango entero $[0, 255]$.
2. **Subida a la VRAM con `gl.texImage2D`:**
   ```javascript
   gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ancho, alto, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
   ```
   - Nivel de Mipmap `0` (base).
   - Formato interno y formato de datos: `gl.RGBA`.
   - Tipo de datos: `gl.UNSIGNED_BYTE`.
3. **Parámetros de Filtrado y Modos de Envoltura (Wrapping):**
   - **`gl.TEXTURE_MIN_FILTER` y `gl.TEXTURE_MAG_FILTER` (`gl.LINEAR`):**  
     `gl.LINEAR` aplica interpolación bilineal entre los 4 texels circundantes más próximos. A diferencia de `gl.NEAREST` (que produce píxeles duros y pixelados), `gl.LINEAR` suaviza la transición entre los cuadros naranja y azul.
   - **`gl.TEXTURE_WRAP_S` (`gl.REPEAT`):**  
     En el eje horizontal $U$, si la coordenada excede el rango $[0, 1]$, la textura se repite cíclicamente.
   - **`gl.TEXTURE_WRAP_T` (`gl.CLAMP_TO_EDGE`):**  
     En el eje vertical $V$, cualquier valor menor que 0 o mayor que 1 queda restringido al color del texel del borde exacto. Esto previene costuras y artefactos visuales en los polos norte y sur de la esfera.
4. **Activación y Enlace en el Pipeline:**
   ```javascript
   gl.activeTexture(gl.TEXTURE0);
   gl.bindTexture(gl.TEXTURE_2D, textura);
   gl.uniform1i(locTexture, 0);
   ```
   Activa la **Unidad de Textura 0** del hardware, asocia la textura en memoria a dicha ranura, y le indica al uniform `uTexture` (del tipo `sampler2D`) en el fragment shader que lea desde la ranura de hardware `0`.

---

### Bloque 6: Módulo Matemático Manual

El script no utiliza bibliotecas externas como `gl-matrix` o `Three.js`; implementa la matemática de transformaciones de forma nativa.

#### Orden Columna-Mayor (*Column-Major Order*)
WebGL y OpenGL almacenan las matrices en memoria por columnas. Un arreglo plano de 16 elementos se mapea como:

$$\begin{bmatrix}
m_0 & m_4 & m_8 & m_{12} \\
m_1 & m_5 & m_9 & m_{13} \\
m_2 & m_6 & m_{10} & m_{14} \\
m_3 & m_7 & m_{11} & m_{15}
\end{bmatrix}$$

#### Traslación y Rotaciones:
- **`matTrans4(tx, ty, tz)`**: Los componentes de traslación ocupan los índices $12, 13, 14$ (la cuarta columna).
- **`matRotX(ang)`**: Rota alrededor del eje $X$:
  $$R_x(\theta) = \begin{bmatrix} 1 & 0 & 0 & 0 \\ 0 & \cos\theta & \sin\theta & 0 \\ 0 & -\sin\theta & \cos\theta & 0 \\ 0 & 0 & 0 & 1 \end{bmatrix}$$
- **`matRotY(ang)`**: Rota alrededor del eje $Y$:
  $$R_y(\theta) = \begin{bmatrix} \cos\theta & 0 & -\sin\theta & 0 \\ 0 & 1 & 0 & 0 \\ \sin\theta & 0 & \cos\theta & 0 \\ 0 & 0 & 0 & 1 \end{bmatrix}$$
- **`multMat4(a, b)`**: Multiplica dos matrices de $4 \times 4$ mediante la regla del producto punto entre filas de $\mathbf{A}$ y columnas de $\mathbf{B}$ respetando el almacenamiento por columnas:
  $$\text{out}[\text{col} \cdot 4 + \text{row}] = \sum_{i=0}^3 a[i \cdot 4 + \text{row}] \cdot b[\text{col} \cdot 4 + i]$$

---

#### Cámara Sintética (`matLookAt`):
Construye una matriz de transformación de vista para situar un observador en `eye = [0, 1.5, 4.5]`, mirando hacia `target = [0, 0, 0]`, con orientación vertical `up = [0, 1, 0]`:

1. **Eje Z de la cámara (Dirección hacia atrás):**
   $$\mathbf{z} = \text{normalize}(\mathbf{eye} - \mathbf{target})$$
2. **Eje X de la cámara (Vector derecha):**
   $$\mathbf{x} = \text{normalize}(\mathbf{up} \times \mathbf{z})$$
3. **Eje Y de la cámara (Vector arriba corregido ortogonalmente):**
   $$\mathbf{y} = \text{normalize}(\mathbf{z} \times \mathbf{x})$$
4. **Matriz de Vista Resultante:**
   $$\mathbf{V} = \begin{bmatrix}
   x_0 & y_0 & z_0 & 0 \\
   x_1 & y_1 & z_1 & 0 \\
   x_2 & y_2 & z_2 & 0 \\
   -(\mathbf{x} \cdot \mathbf{eye}) & -(\mathbf{y} \cdot \mathbf{eye}) & -(\mathbf{z} \cdot \mathbf{eye}) & 1
   \end{bmatrix}$$
   Esta matriz combina la rotación hacia los nuevos ejes coordenados y la traslación negativa de la posición de la cámara en el mundo.

---

#### Proyección Perspectiva (`matPersp`):
```javascript
function matPersp(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, (2 * far * near) * nf, 0
    ]);
}
```
- **$f = \frac{1}{\tan(\text{fov} / 2)}$**: Determina la distancia focal en función del campo de visión vertical ($\text{FOV} = 60^\circ$).
- **$\text{aspect} = \frac{\text{width}}{\text{height}} = \frac{900}{600} = 1.5$**: Escala el eje $X$ para evitar que la esfera se comprima u ovalice.
- **Término $-1$ en la posición $(3, 2)$ (índice 11 en memoria column-major):** Al multiplicarse por un vector $(x, y, z, 1)^T$, copia $-z$ en la coordenada homogénea $w_{\text{clip}}$. Durante la etapa de **División de Perspectiva** realizada por el hardware de la GPU:
  $$x_{\text{ndc}} = \frac{x_{\text{clip}}}{-z}, \quad y_{\text{ndc}} = \frac{y_{\text{clip}}}{-z}$$
  Cuanto más lejos esté un objeto (mayor sea $|z|$), mayor será el divisor y más pequeño se proyectará en la pantalla.
- **Planos `near` ($0.1$) y `far` ($100.0$):** Definen el frustum truncado y mapean el rango de profundidad a $[-1, 1]$ en NDC.

---

### Bloque 7: El Ciclo de Renderizado (Render Loop)

```javascript
let anguloX = 0.0;
let anguloY = 0.0;
let tiempoAnterior = 0.0;
const velocidadX = 0.15;
const velocidadY = 0.45;

function render(tiempoActual) {
    tiempoActual *= 0.001; // Milisegundos a segundos
    let deltaTime = tiempoActual - tiempoAnterior;
    tiempoAnterior = tiempoActual;

    if (deltaTime > 0.1) {
        deltaTime = 0.0;
    }

    anguloX += velocidadX * deltaTime;
    anguloY += velocidadY * deltaTime;

    const Rx = matRotX(anguloX);
    const Ry = matRotY(anguloY);
    const M = multMat4(Ry, Rx);

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.uniformMatrix4fv(locMat, false, M);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);

    requestAnimationFrame(render);
}
requestAnimationFrame(render);
```

1. **`requestAnimationFrame(callback)`:**  
   Sincroniza la ejecución del cuadro con la tasa de refresco del monitor (por ejemplo, 60 Hz o 144 Hz). Si el usuario cambia de pestaña, el navegador pausa automáticamente las llamadas para ahorrar batería y ciclos de GPU.
2. **`deltaTime` e Independencia de la Tasa de Cuadros:**  
   El tiempo transcurrido entre cuadros (`deltaTime`) asegura que la velocidad angular de rotación (`0.15 rad/s` y `0.45 rad/s`) sea constante e idéntica en cualquier monitor, independientemente de si corre a 30 FPS o a 240 FPS.
3. **El Guardián `if (deltaTime > 0.1) deltaTime = 0.0;`:**  
   Es una técnica clásica de arquitectura de motores gráficos (*Spiral of Death Prevention*). Si el usuario minimiza la ventana o el hilo principal de JavaScript se bloquea durante varios segundos, al retomar el control `deltaTime` sería un valor muy grande. Sin esta protección, la esfera rotaría abruptamente miles de grados de golpe. Al limitar los picos a $0.1$ segundos, se garantiza estabilidad visual.
4. **`gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)`:**  
   Limpia simultáneamente el búfer de color (al negro definido en `gl.clearColor`) y el búfer de profundidad (reseteando los valores Z a $1.0$).
5. **`gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)`:**  
   Es el disparador de ejecución (*Draw Call*). Le ordena a la GPU leer los índices de tipo `Uint16` (`gl.UNSIGNED_SHORT`) desde el `iBuffer` vinculado al VAO, ensamblar los triángulos y ejecutar el pipeline gráfico completo.

---

## 3. Tabla Exhaustiva de Métodos Nativos de WebGL2 (`gl.*`)

A continuación se detallan todas las funciones de la API nativa de WebGL2 utilizadas en el proyecto y su impacto directo en el hardware de la GPU:

| Método WebGL2 | Acción Exacta en el Hardware y Estado de la GPU |
|---|---|
| `gl.viewport(x, y, w, h)` | Configura la matriz de transformación afín que proyecta las coordenadas normalizadas NDC $[-1, 1]$ a píxeles en el Framebuffer. |
| `gl.clearColor(r, g, b, a)` | Establece el valor RGBA en el registro de color con el que se rellenará el búfer de color al limpiarlo. |
| `gl.enable(gl.DEPTH_TEST)` | Activa el comparador de profundidad por hardware antes de escribir fragmentos en el búfer de color. |
| `gl.createBuffer()` | Reserva un identificador para un bloque contiguo de memoria gráfica (VRAM) en la GPU. |
| `gl.bindBuffer(target, buffer)` | Conecta un búfer de memoria a un punto de enlace específico de la máquina de estados (`ARRAY_BUFFER` o `ELEMENT_ARRAY_BUFFER`). |
| `gl.bufferData(target, data, usage)` | Transfiere el bloque binario de bytes desde la memoria principal (CPU) hacia la memoria de video (VRAM) con la política de acceso indicada. |
| `gl.createShader(type)` | Crea un contenedor para un módulo de shader programable (`VERTEX_SHADER` o `FRAGMENT_SHADER`). |
| `gl.shaderSource(shader, source)` | Transfiere el texto plano con el código GLSL ES al contenedor del shader en el driver gráfico. |
| `gl.compileShader(shader)` | Invoca al compilador interno del driver de la GPU para generar código máquina binario a partir del código fuente GLSL. |
| `gl.getShaderParameter(shader, pname)` | Consulta variables de estado internas del shader, como el resultado booleano de la compilación (`COMPILE_STATUS`). |
| `gl.getShaderInfoLog(shader)` | Recupera los mensajes de error, advertencias y trazas de diagnóstico generadas por el compilador de la GPU. |
| `gl.createProgram()` | Instancia un objeto de programa de pipeline que enlaza los shaders de vértices y fragmentos en un único ejecutable GPU. |
| `gl.attachShader(program, shader)` | Asocia un shader compilado a un objeto de programa antes del proceso de enlace. |
| `gl.linkProgram(program)` | Resuelve símbolos, mapea entradas/salidas entre shaders y genera el ejecutable binario final para la GPU. |
| `gl.getProgramParameter(program, pname)` | Consulta si el enlazado del programa tuvo éxito (`LINK_STATUS`). |
| `gl.getProgramInfoLog(program)` | Recupera el reporte de diagnóstico generado por el enlazador en caso de errores de linking. |
| `gl.createVertexArray()` | Crea un Vertex Array Object (VAO) para almacenar la configuración de atributos de vértices en la GPU. |
| `gl.bindVertexArray(vao)` | Establece el VAO activo en la máquina de estados, capturando o restaurando toda la configuración de punteros y búferes. |
| `gl.getAttribLocation(program, name)` | Consulta el índice numérico que la GPU asignó a un atributo `in` en el Vertex Shader. |
| `gl.enableVertexAttribArray(index)` | Habilita la lectura del canal de datos para un atributo específico durante las llamadas de dibujo. |
| `gl.vertexAttribPointer(...)` | Especifica el formato, cantidad de componentes, tipo de dato, stride y offset en memoria para alimentar un atributo de vértice. |
| `gl.createTexture()` | Reserva un identificador para un recurso de textura bidimensional en la VRAM. |
| `gl.bindTexture(target, texture)` | Conecta la textura a la unidad de textura activa actual de la máquina de estados. |
| `gl.texImage2D(...)` | Asigna memoria de textura en la VRAM y carga el bloque de píxeles/texels desde la CPU. |
| `gl.texParameteri(target, pname, param)` | Modifica los registros de filtrado (MIN/MAG) y envoltura (WRAP S/T) del hardware de muestreo de texturas. |
| `gl.useProgram(program)` | Instala el programa ejecutable en el hardware de sombreado activo para las siguientes operaciones de dibujo. |
| `gl.getUniformLocation(program, name)` | Obtiene el identificador de dirección de memoria de una variable `uniform` dentro del programa compilado. |
| `gl.uniformMatrix4fv(loc, trans, data)` | Escribe una matriz de $4 \times 4$ de punto flotante en los registros uniformes del shader. |
| `gl.uniform3fv(loc, data)` | Escribe un vector de 3 componentes flotantes (`vec3`) en los registros uniformes del shader. |
| `gl.uniform1f(loc, v)` | Escribe un escalar flotante de 32 bits (`float`) en los registros uniformes del shader. |
| `gl.uniform1i(loc, v)` | Escribe un número entero (`int`) en el shader, comúnmente empleado para seleccionar ranuras de unidades de textura. |
| `gl.activeTexture(textureUnit)` | Selecciona la unidad de textura de hardware activa (`TEXTURE0`, `TEXTURE1`, etc.) a la que afectarán las llamadas posteriores de `bindTexture`. |
| `gl.clear(mask)` | Sobrescribe los búferes seleccionados (`COLOR_BUFFER_BIT`, `DEPTH_BUFFER_BIT`) con los valores preestablecidos. |
| `gl.drawElements(mode, count, type, offset)` | Dispara la llamada de dibujo por GPU indexada, leyendo los índices desde el `ELEMENT_ARRAY_BUFFER` activo. |

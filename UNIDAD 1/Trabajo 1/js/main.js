const canvas = document.getElementById("glCanvas");
const gl = canvas.getContext("webgl2");
if (!gl) throw new Error("WebGL2 no está disponible en este navegador.");

gl.viewport(0, 0, canvas.width, canvas.height);
gl.clearColor(0.0, 0.0, 0.0, 1.0);
gl.enable(gl.DEPTH_TEST);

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

    for (let lat = 0; lat < segmentosLatitud; lat++) {
        for (let lon = 0; lon < segmentosLongitud; lon++) {
            const p1 = lat * (segmentosLongitud + 1) + lon;
            const p2 = p1 + (segmentosLongitud + 1);

            indices.push(p1, p2, p1 + 1);
            indices.push(p1 + 1, p2, p2 + 1);
        }
    }

    return {
        vertices: new Float32Array(vertices),
        indices: new Uint16Array(indices)
    };
}

const esfera = crearEsfera(1.0, 32, 48);
const vertices = esfera.vertices;
const indices = esfera.indices;

const vBuffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

const iBuffer = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iBuffer);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

const vSource = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aTexCoord;

uniform mat4 uModelMatrix;
uniform mat4 uViewMatrix;
uniform mat4 uProjectionMatrix;

out vec3 vNormal;
out vec2 vTexCoord;

void main() {
    gl_Position = uProjectionMatrix * uViewMatrix * (uModelMatrix * vec4(aPosition, 1.0));
    vNormal = normalize(mat3(uModelMatrix) * aNormal);
    vTexCoord = aTexCoord;
}`;

const fSource = `#version 300 es
precision highp float;

in vec3 vNormal;
in vec2 vTexCoord;

uniform vec3 uLightDirection;
uniform sampler2D uTexture;
uniform bool uEmissive;

out vec4 outColor;

void main() {
    vec3 colorTextura = texture(uTexture, vTexCoord).rgb;

    if (uEmissive) {
        // Sol emisivo: no recibe sombras direccionales
        outColor = vec4(colorTextura, 1.0);
    } else {
        // Cuerpos no emisivos (Tierra): cálculo Lambert con luz ambiente
        vec3 N = normalize(vNormal);
        vec3 L = normalize(uLightDirection);
        float difusa = max(dot(N, L), 0.0);
        float ambiente = 0.15;
        outColor = vec4(colorTextura * (ambiente + difusa), 1.0);
    }
}`;

function compShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw new Error("Error al compilar shader:\n" + gl.getShaderInfoLog(s));
    }
    return s;
}

const vShader = compShader(gl, gl.VERTEX_SHADER, vSource);
const fShader = compShader(gl, gl.FRAGMENT_SHADER, fSource);

const prog = gl.createProgram();
gl.attachShader(prog, vShader);
gl.attachShader(prog, fShader);
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error("Error al enlazar programa:\n" + gl.getProgramInfoLog(prog));
}

// Configuración del VAO
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);

gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iBuffer);

const stride = 8 * Float32Array.BYTES_PER_ELEMENT;

const locPos = gl.getAttribLocation(prog, "aPosition");
gl.enableVertexAttribArray(locPos);
gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, stride, 0);

const locNorm = gl.getAttribLocation(prog, "aNormal");
gl.enableVertexAttribArray(locNorm);
gl.vertexAttribPointer(locNorm, 3, gl.FLOAT, false, stride, 3 * Float32Array.BYTES_PER_ELEMENT);

const locTexCoord = gl.getAttribLocation(prog, "aTexCoord");
gl.enableVertexAttribArray(locTexCoord);
gl.vertexAttribPointer(locTexCoord, 2, gl.FLOAT, false, stride, 6 * Float32Array.BYTES_PER_ELEMENT);

// --- 3. Carga de Texturas Reales ---
function cargarTextura(url) {
    const textura = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, textura);

    // Píxel blanco temporal 1x1 [255, 255, 255, 255] mientras la imagen se descarga
    const pixelBlanco = new Uint8Array([255, 255, 255, 255]);
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixelBlanco
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // Carga asíncrona de la imagen
    const imagen = new Image();
    imagen.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, textura);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            imagen
        );
        gl.generateMipmap(gl.TEXTURE_2D);

        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    imagen.src = url;

    return textura;
}

const texturaSol = cargarTextura("texturas/sol.jpg");
const texturaTierra = cargarTextura("texturas/tierra.jpg");

// --- 4. Funciones Matemáticas (Matrices y Vectores) ---
function matTrans4(tx, ty, tz) {
    return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        tx, ty, tz, 1
    ]);
}

function matScale4(sx, sy, sz) {
    return new Float32Array([
        sx, 0, 0, 0,
        0, sy, 0, 0,
        0, 0, sz, 0,
        0, 0, 0, 1
    ]);
}

function matRotX(ang) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    return new Float32Array([
        1, 0, 0, 0,
        0, c, s, 0,
        0, -s, c, 0,
        0, 0, 0, 1
    ]);
}

function matRotY(ang) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    return new Float32Array([
        c, 0, -s, 0,
        0, 1, 0, 0,
        s, 0, c, 0,
        0, 0, 0, 1
    ]);
}

function multMat4(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; ++col) {
        for (let row = 0; row < 4; ++row) {
            let sum = 0;
            for (let i = 0; i < 4; ++i) {
                sum += a[i * 4 + row] * b[col * 4 + i];
            }
            out[col * 4 + row] = sum;
        }
    }
    return out;
}

// Alias de conveniencia para la composición matricial
const traslacion = matTrans4;
const escala = matScale4;
const rotacionX = matRotX;
const rotacionY = matRotY;

function vec3Sub(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vec3Len(v) {
    return Math.hypot(v[0], v[1], v[2]);
}

function vec3Norm(v) {
    const len = vec3Len(v);
    if (len > 0.00001) {
        return [v[0] / len, v[1] / len, v[2] / len];
    }
    return [0, 0, 0];
}

function vec3Cross(a, b) {
    return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
    ];
}

function matLookAt(eye, target, up) {
    let z = vec3Sub(eye, target);
    z = vec3Norm(z);
    let x = vec3Cross(up, z);
    x = vec3Norm(x);
    let y = vec3Cross(z, x);
    y = vec3Norm(y);

    return new Float32Array([
        x[0], y[0], z[0], 0,
        x[1], y[1], z[1], 0,
        x[2], y[2], z[2], 0,
        -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
        -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
        -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]),
        1
    ]);
}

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

// --- 5. Configuración de Uniforms y Cámara ---
gl.useProgram(prog);
const locModel = gl.getUniformLocation(prog, "uModelMatrix");
const locView = gl.getUniformLocation(prog, "uViewMatrix");
const locProj = gl.getUniformLocation(prog, "uProjectionMatrix");
const lightLoc = gl.getUniformLocation(prog, "uLightDirection");
const locTexture = gl.getUniformLocation(prog, "uTexture");
const locEmissive = gl.getUniformLocation(prog, "uEmissive");

const eye = [0.0, 4.5, 10.0];
const target = [0.0, 0.0, 0.0];
const up = [0.0, 1.0, 0.0];
const viewMatrix = matLookAt(eye, target, up);

const fovRad = 60 * Math.PI / 180;
const aspect = canvas.width / canvas.height;
const near = 0.1;
const far = 100.0;
const projMatrix = matPersp(fovRad, aspect, near, far);

gl.uniformMatrix4fv(locView, false, viewMatrix);
gl.uniformMatrix4fv(locProj, false, projMatrix);
gl.uniform3f(lightLoc, -1.0, -0.3, -0.5);
gl.uniform1i(locTexture, 0);

// --- 6. Función Genérica de Dibujo ---
function dibujarCuerpo(textura, modelMatrix, emisivo) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textura);

    gl.uniformMatrix4fv(locModel, false, modelMatrix);
    gl.uniform1i(locEmissive, emisivo ? 1 : 0);

    gl.drawElements(gl.TRIANGLES, esfera.indices.length, gl.UNSIGNED_SHORT, 0);
}

// --- 7. Bucle de Animación y Renderizado ---
let giroSol = 0.0;
let giroTierra = 0.0;
let anguloOrbitaTierra = 0.0;
const velocidadGiroSol = 0.10;
const velocidadGiroTierra = 0.80;
const velocidadOrbitaTierra = 0.25;
const distanciaTierraSol = 4.0;

let tiempoAnterior = 0.0;

function render(tiempoActual) {
    tiempoActual *= 0.001;
    let dt = tiempoActual - tiempoAnterior;
    tiempoAnterior = tiempoActual;

    if (dt > 0.1) {
        dt = 0.0;
    }

    giroSol += velocidadGiroSol * dt;
    giroTierra += velocidadGiroTierra * dt;
    anguloOrbitaTierra += velocidadOrbitaTierra * dt;

    // Limpieza de color y profundidad
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Enlazar el VAO de la esfera una sola vez por frame
    gl.bindVertexArray(vao);

    // Matriz del Sol: rotación sobre su eje Y (giroSol) y escala de 1.35 en X, Y, Z
    const RSol = rotacionY(giroSol);
    const SSol = escala(1.35, 1.35, 1.35);
    const modelSol = multMat4(RSol, SSol);
    dibujarCuerpo(texturaSol, modelSol, true);

    // Matriz de la Tierra (Composición estricta: R_orbita * T_distancia * R_propia * S)
    const ROrbita = rotacionY(anguloOrbitaTierra);
    const TDistancia = traslacion(distanciaTierraSol, 0.0, 0.0);
    const RGiroTierra = rotacionY(giroTierra);
    const STierra = escala(0.55, 0.55, 0.55);

    const giroYEscala = multMat4(RGiroTierra, STierra);
    const tierraLocal = multMat4(TDistancia, giroYEscala);
    const modelTierra = multMat4(ROrbita, tierraLocal);

    dibujarCuerpo(texturaTierra, modelTierra, false);

    requestAnimationFrame(render);
}

requestAnimationFrame(render);
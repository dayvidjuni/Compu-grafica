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
    gl_Position = uProjectionMatrix * uViewMatrix * uModelMatrix * vec4(aPosition, 1.0);
    vNormal = normalize(mat3(uModelMatrix) * aNormal);
    vTexCoord = aTexCoord;
}`;

const fSource = `#version 300 es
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

function crearTexturaProcedural(gl) {
    const ancho = 8;
    const alto = 4;
    const data = new Uint8Array(ancho * alto * 4);

    for (let y = 0; y < alto; y++) {
        for (let x = 0; x < ancho; x++) {
            const index = (y * ancho + x) * 4;
            const esNaranja = (x + y) % 2 === 0;

            if (esNaranja) {
                data[index] = 245;     // R
                data[index + 1] = 125; // G
                data[index + 2] = 30;  // B
                data[index + 3] = 255; // A
            } else {
                data[index] = 30;      // R
                data[index + 1] = 120; // G
                data[index + 2] = 220; // B
                data[index + 3] = 255; // A
            }
        }
    }

    const textura = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, textura);

    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        ancho,
        alto,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        data
    );

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    return textura;
}

const textura = crearTexturaProcedural(gl);

function matTrans4(tx, ty, tz) {
    return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        tx, ty, tz, 1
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

gl.useProgram(prog);
const locMat = gl.getUniformLocation(prog, "uModelMatrix");
const locView = gl.getUniformLocation(prog, "uViewMatrix");
const locProj = gl.getUniformLocation(prog, "uProjectionMatrix");
const locLightDir = gl.getUniformLocation(prog, "uLightDirection");
const locAmbient = gl.getUniformLocation(prog, "uAmbientStrength");
const locTexture = gl.getUniformLocation(prog, "uTexture");

const eye = [0.0, 1.5, 4.5];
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
gl.uniform3fv(locLightDir, [1.0, 0.7, 1.0]);
gl.uniform1f(locAmbient, 0.20);

gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, textura);
gl.uniform1i(locTexture, 0);

let anguloX = 0.0;
let anguloY = 0.0;
let tiempoAnterior = 0.0;
const velocidadX = 0.15;
const velocidadY = 0.45;

function render(tiempoActual) {
    tiempoActual *= 0.001;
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
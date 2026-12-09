// GLSL для Земли, атмосферы и спутников.

export const earthVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vT;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    // касательная «на восток» для normal map (на полюсах вырождается — там и рельефа не видно)
    vec3 tObj = vec3(position.z, 0.0, -position.x);
    vT = normalize(mat3(modelMatrix) * (length(tObj) > 1e-5 ? tObj : vec3(1.0, 0.0, 0.0)));
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const earthFragment = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uSpec;
  uniform sampler2D uClouds;
  uniform sampler2D uNormal;
  uniform vec3 uSun;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vT;
  varying vec3 vPos;

  void main() {
    vec3 n = normalize(vN);
    vec3 V = normalize(cameraPosition - vPos);
    float d = dot(n, uSun);
    float dayMix = smoothstep(-0.12, 0.22, d);

    // рельеф: горы и хребты подсвечиваются косым солнцем у терминатора
    vec3 T = normalize(vT - n * dot(vT, n));
    vec3 B = cross(n, T);
    vec3 nm = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
    vec3 nb = normalize(T * nm.x * 1.6 + B * nm.y * 1.6 + n * nm.z);

    vec3 day = texture2D(uDay, vUv).rgb;
    vec2 drift = vec2(uTime * 0.0006, 0.0);
    vec4 cTex = texture2D(uClouds, vUv + drift);
    float cloud = clamp(cTex.r * cTex.a, 0.0, 1.0);
    cloud = smoothstep(0.08, 0.9, cloud);
    // тень облаков на поверхности — выборка, смещённая от Солнца
    vec3 sunT = vec3(dot(uSun, T), dot(uSun, B), 0.0);
    vec4 cSh = texture2D(uClouds, vUv + drift - sunT.xy * vec2(0.0035, 0.0025));
    float cloudShadow = smoothstep(0.08, 0.9, clamp(cSh.r * cSh.a, 0.0, 1.0));

    float lambert = clamp(dot(nb, uSun) * 1.1 + 0.06, 0.0, 1.0);
    vec3 dayCol = day * (1.0 - cloudShadow * 0.45);
    // облака освещаются по геометрической нормали — они выше рельефа
    float cl = clamp(d * 1.1 + 0.1, 0.0, 1.0);
    dayCol = mix(dayCol * lambert * 1.3, vec3(1.0) * cl * 1.15, cloud * 0.95);

    // блик Солнца на океане (+ широкий «туманный» ореол)
    float ocean = texture2D(uSpec, vUv).r;
    vec3 H = normalize(uSun + V);
    float nh = max(dot(n, H), 0.0);
    float spec = (pow(nh, 90.0) * 1.6 + pow(nh, 12.0) * 0.12) * ocean * (1.0 - cloud) * dayMix;
    dayCol += vec3(1.0, 0.9, 0.75) * spec;
    // океан чуть глубже и синее
    dayCol = mix(dayCol, dayCol * vec3(0.75, 0.9, 1.15), ocean * (1.0 - cloud) * 0.5);

    // огни городов на ночной стороне
    vec3 lights = texture2D(uNight, vUv).rgb;
    vec3 nightCol = lights * vec3(1.0, 0.78, 0.48) * 2.2 * (1.0 - cloud * 0.85);
    nightCol += vec3(0.008, 0.012, 0.03) + cloud * vec3(0.015, 0.02, 0.035);

    vec3 col = mix(nightCol, dayCol, dayMix);

    // полоса сумерек
    float dusk = exp(-d * d * 60.0);
    col += vec3(1.0, 0.42, 0.18) * dusk * 0.18 * (0.4 + cloud);

    // атмосфера по краю диска
    float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
    float atmLit = smoothstep(-0.35, 0.45, d);
    col += vec3(0.30, 0.58, 1.0) * fres * atmLit * 1.3;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const atmosphereVertex = /* glsl */ `
  varying vec3 vN;
  varying vec3 vPos;
  void main() {
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const atmosphereFragment = /* glsl */ `
  uniform vec3 uSun;
  varying vec3 vN;
  varying vec3 vPos;
  void main() {
    vec3 n = normalize(vN);
    vec3 V = normalize(cameraPosition - vPos);
    float rim = 1.0 - abs(dot(n, V));
    float glow = pow(smoothstep(0.0, 1.0, rim), 1.0) * pow(1.0 - rim, 0.6);
    float lit = smoothstep(-0.45, 0.5, dot(n, uSun));
    vec3 col = mix(vec3(0.06, 0.1, 0.35), vec3(0.35, 0.65, 1.0), lit);
    // красноватый ободок на терминаторе
    col += vec3(1.0, 0.4, 0.15) * exp(-pow(dot(n, uSun) * 5.0, 2.0)) * 0.35;
    gl_FragColor = vec4(col * glow * (0.25 + lit * 1.1), glow);
    #include <colorspace_fragment>
  }
`;

export const satVertex = /* glsl */ `
  attribute vec3 aVel;
  attribute float aGroup;
  uniform vec3 uColors[8];
  uniform float uMask[8];
  uniform float uDt;
  uniform float uSize;
  uniform float uPR;
  uniform float uTime;
  uniform vec3 uSun;
  varying float vLit;
  varying float vValid;
  varying float vGlint;
  varying vec3 vColor;
  varying float vBoost;
  varying float vPx;
  void main() {
    vec3 p = position + aVel * uDt;
    float r = length(p);
    int g = int(aGroup + 0.5);
    float on = 0.0;
    for (int k = 0; k < 8; k++) {
      if (k == g) { on = uMask[k]; vColor = uColors[k]; }
    }
    vValid = step(0.5, r) * on;
    float d = dot(p, uSun);
    vec3 perp = p - d * uSun;
    float lp = length(perp);
    // мягкая граница тени (полутень), а не резкий обрыв
    vLit = d > 0.0 ? 1.0 : smoothstep(0.995, 1.01, lp);
    // «вспышки» — солнечные панели иногда ловят отражение
    float id = float(gl_VertexID);
    float ph = fract(sin(id * 12.9898) * 43758.5453);
    vGlint = vLit * pow(max(0.0, sin(uTime * (0.35 + ph * 0.5) + ph * 6.2831)), 40.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    // станции крупнее; далёкие спутники (GEO) — у самой камеры гасим, чтобы не мельтешили
    float big = g == 5 ? 2.4 : 1.0;
    vValid *= smoothstep(0.15, 0.6, -mv.z);
    float s = uSize * big * uPR * (3.2 / -mv.z) * mix(0.75, 1.0, vLit) * (1.0 + vGlint * 1.8);
    // не-Starlink заметнее: их мало, и дальние орбиты иначе теряются среди звёзд
    float floorPx = g == 0 ? 1.6 : 2.8;
    vBoost = g == 0 ? 1.0 : 1.45;
    gl_PointSize = vValid * clamp(s, floorPx * uPR * big, 12.0 * uPR * big);
    vPx = gl_PointSize / uPR;
  }
`;

export const satFragment = /* glsl */ `
  varying float vLit;
  varying float vValid;
  varying float vGlint;
  varying vec3 vColor;
  varying float vBoost;
  varying float vPx;
  void main() {
    if (vValid < 0.05) discard;
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c) * 2.0;
    if (r > 1.0) discard;
    // маленькие точки — почти ровный диск, иначе от них остаётся бледный пиксель
    float core = exp(-r * r * mix(2.5, 14.0, smoothstep(3.0, 9.0, vPx)));
    float halo = exp(-r * r * 5.0) * 0.18;
    // лучи-крест для вспышки
    float rays = (exp(-abs(c.x) * 60.0) + exp(-abs(c.y) * 60.0)) * (1.0 - r) * vGlint;
    vec3 lit = vColor;
    vec3 dark = vColor * vec3(0.25, 0.3, 0.6);
    vec3 col = mix(dark, lit, vLit);
    float a = ((core + halo * vLit) * mix(0.35, 0.85, vLit) + rays * 0.9 + core * vGlint * 1.5) * vValid * vBoost;
    gl_FragColor = vec4(col * a, min(a, 1.0));
    #include <colorspace_fragment>
  }
`;

/**
 * Salar 3D Dusk Salt Flat + Interactive Water Ripples + Dot-by-Dot Light Ring Flight-Through
 * Pure WebGL2/WebGL1 GLSL ray-plane & projected light-ring renderer (zero external dependencies)
 */
(function () {
  const canvas = document.getElementById('salar-canvas');
  if (!canvas) return;

  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance'
  });

  if (!gl) {
    // Graceful CSS fallback if WebGL is unavailable
    canvas.style.background =
      'radial-gradient(ellipse at 50% 48%, #2a242c 0%, #101624 45%, #06090f 100%)';
    return;
  }

  const MAX_RIPPLES = 12;

  const vertexShaderSource = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const fragmentShaderSource = `
    precision highp float;

    varying vec2 v_uv;

    uniform vec2 u_resolution;
    uniform float u_time;
    uniform float u_scroll;       // 0.0 -> 1.0 through hero stage
    uniform vec2 u_mouse;         // normalized 0..1
    uniform vec4 u_ripples[${MAX_RIPPLES}]; // xy = world xz, z = startTime, w = strength

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    // Dusk sky palette inspired by Salar de Uyuni
    vec3 getSkyColor(vec3 rd) {
      float y = clamp(rd.y, 0.0, 1.0);
      vec3 zenith = vec3(0.024, 0.036, 0.068);
      vec3 midSky = vec3(0.075, 0.105, 0.165);
      vec3 horizonWarm = vec3(0.58, 0.41, 0.30);
      vec3 horizonGlow = vec3(0.86, 0.69, 0.50);

      vec3 col = mix(midSky, zenith, pow(y, 0.55));
      float hBand = exp(-y * 7.5);
      col = mix(col, horizonWarm, hBand * 0.78);

      // Subtle sun-set afterglow near center horizon
      float az = exp(-pow(rd.x * 2.2, 2.0));
      col += horizonGlow * exp(-y * 16.0) * az * 0.42;

      // Subtle twilight stars in upper sky
      if (y > 0.06) {
        vec2 starUv = rd.xz / (y + 0.25) * 42.0;
        vec2 id = floor(starUv);
        vec2 gv = fract(starUv) - 0.5;
        float rnd = hash(id);
        if (rnd > 0.965) {
          float d = length(gv);
          float twinkle = 0.65 + 0.35 * sin(u_time * 1.8 + rnd * 60.0);
          float star = smoothstep(0.11, 0.0, d) * twinkle * smoothstep(0.06, 0.28, y);
          col += vec3(0.95, 0.89, 0.80) * star * 0.65;
        }
      }

      return col;
    }

    // Evaluate the 3D dot-by-dot glowing ring along a ray
    vec3 evaluateRing(vec3 ro, vec3 rd, float ringZ, float ringRadius, float litProgress) {
      if (abs(rd.z) < 0.0005) return vec3(0.0);
      float t = (ringZ - ro.z) / rd.z;
      if (t <= 0.05) return vec3(0.0);

      vec3 hit = ro + rd * t;
      vec2 ringCenter = vec2(0.0, 2.35);
      vec2 rel = hit.xy - ringCenter;
      float r = length(rel);

      // Quick radial bound check
      if (abs(r - ringRadius) > 0.85) return vec3(0.0);

      float angle = atan(rel.x, rel.y); // 0 at top, clockwise
      float normAngle = mod(angle + 6.2831853, 6.2831853) / 6.2831853;

      // 72 discrete light dots around the ring
      float numDots = 72.0;
      float dotIndex = floor(normAngle * numDots + 0.5);
      float dotAngle = (dotIndex / numDots) * 6.2831853;
      vec2 dotPos = vec2(sin(dotAngle), cos(dotAngle)) * ringRadius;
      float dDot = length(rel - dotPos);

      // Symmetric illumination from top around both sides as scroll progresses
      float symProgress = abs(normAngle - 0.5) * 2.0; // 1.0 at top, 0.0 at bottom
      float order = 1.0 - symProgress; // 0.0 at top -> 1.0 at bottom
      float isLit = smoothstep(order - 0.04, order + 0.02, litProgress);

      // Base faint unlit halo + bright champagne-gold lit dot
      float core = exp(-dDot * 22.0);
      float halo = exp(-dDot * 5.2) * 0.45;
      float ringRibbon = exp(-abs(r - ringRadius) * 14.0) * 0.14 * litProgress;

      // Fade smoothly as camera flies right through the ring
      float nearFade = smoothstep(0.25, 2.2, t);
      float pulse = 0.92 + 0.08 * sin(u_time * 2.4 + dotIndex * 0.35);

      vec3 dotColor = mix(vec3(0.32, 0.38, 0.48), vec3(0.98, 0.85, 0.66), isLit);
      float intensity = mix(0.14, 1.35 * pulse, isLit);

      return dotColor * (core * intensity + halo * isLit + ringRibbon) * nearFade;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

      // Camera choreography: glides forward over salt flat and flies through the ring at z = 0
      float flight = smoothstep(0.35, 1.0, u_scroll);
      float camZ = mix(9.2, -3.6, flight);
      float camY = mix(1.45, 2.25, flight);
      float camX = (u_mouse.x - 0.5) * 0.55;

      vec3 ro = vec3(camX, camY, camZ);
      vec3 target = vec3(0.0, mix(1.75, 2.35, flight), camZ - 6.0);

      vec3 forward = normalize(target - ro);
      vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(right, forward);

      float fov = mix(1.15, 0.95, flight);
      vec3 rd = normalize(forward * fov + right * uv.x + up * uv.y);

      // Dot-by-dot illumination completes mostly before flight-through
      float litProgress = clamp(0.12 + u_scroll * 1.35, 0.0, 1.05);
      float ringZ = 0.0;
      float ringRadius = 2.05;

      vec3 col = getSkyColor(rd);

      // Add direct ring of light
      col += evaluateRing(ro, rd, ringZ, ringRadius, litProgress);

      // Salt flat mirror plane at y = 0
      if (rd.y < -0.001) {
        float tGround = -ro.y / rd.y;
        vec3 hit = ro + rd * tGround;

        // Subtle ambient salt-flat micro-ripples
        float n1 = noise(hit.xz * 0.65 + u_time * 0.08);
        float n2 = noise(hit.xz * 1.4 - u_time * 0.06);
        vec2 grad = vec2(n1 - 0.5, n2 - 0.5) * 0.018;

        // Interactive cursor water ripples
        for (int i = 0; i < ${MAX_RIPPLES}; i++) {
          vec4 rip = u_ripples[i];
          float age = u_time - rip.z;
          if (age > 0.0 && age < 4.5 && rip.w > 0.001) {
            vec2 diff = hit.xz - rip.xy;
            float dist = length(diff);
            float waveFront = age * 2.6;
            float envelope = exp(-abs(dist - waveFront) * 1.9) * exp(-age * 0.72) * rip.w;
            float wave = cos((dist - waveFront) * 7.5) * envelope;
            vec2 dir = diff / (dist + 0.0001);
            grad += dir * wave * 0.14;
          }
        }

        // Attenuate ripples smoothly in the far distance
        float distFade = exp(-tGround * 0.045);
        vec3 normal = normalize(vec3(grad.x * distFade, 1.0, grad.y * distFade));

        vec3 reflRd = reflect(rd, normal);
        reflRd.y = max(reflRd.y, 0.001);

        vec3 reflCol = getSkyColor(reflRd);
        reflCol += evaluateRing(hit, reflRd, ringZ, ringRadius, litProgress) * 0.78;

        // Fresnel reflectivity + shallow mineral salt water tint
        float fresnel = pow(1.0 - max(dot(-rd, normal), 0.0), 3.2);
        vec3 waterBase = vec3(0.035, 0.048, 0.072);
        vec3 groundCol = mix(waterBase, reflCol, clamp(0.42 + fresnel * 0.58, 0.0, 1.0));

        // Atmospheric horizon fog blend
        float fog = 1.0 - exp(-tGround * 0.032);
        vec3 fogCol = getSkyColor(vec3(rd.x, 0.01, rd.z));
        col = mix(groundCol, fogCol, clamp(fog, 0.0, 1.0));
      }

      // Subtle cinematic tone mapping
      col = col / (col + vec3(0.85));
      col = pow(col, vec3(0.92));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  const vs = compileShader(gl.VERTEX_SHADER, vertexShaderSource);
  const fs = compileShader(gl.FRAGMENT_SHADER, fragmentShaderSource);
  if (!vs || !fs) return;

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const posLoc = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(program, 'u_resolution');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uScroll = gl.getUniformLocation(program, 'u_scroll');
  const uMouse = gl.getUniformLocation(program, 'u_mouse');
  const uRipples = gl.getUniformLocation(program, 'u_ripples');

  // Ripple ring buffer: [x, z, startTime, strength] * MAX_RIPPLES
  const ripples = new Float32Array(MAX_RIPPLES * 4);
  let rippleIdx = 0;
  let lastRippleTime = 0;

  let mouseX = 0.5;
  let mouseY = 0.5;
  let targetMouseX = 0.5;
  let targetMouseY = 0.5;
  let scrollProgress = 0;
  let targetScroll = 0;

  const startTime = performance.now();

  function addRipple(clientX, clientY, strength) {
    const now = (performance.now() - startTime) * 0.001;
    if (now - lastRippleTime < 0.09) return;
    lastRippleTime = now;

    const nx = clientX / window.innerWidth;
    const ny = clientY / window.innerHeight;

    // Map screen point to approximate salt-flat world XZ coordinates
    const flight = Math.min(1, Math.max(0, (scrollProgress - 0.35) / 0.65));
    const camZ = 9.2 + (-3.6 - 9.2) * flight;
    const worldX = (nx - 0.5) * 14.0;
    const depthFactor = Math.max(0.18, ny - 0.38);
    const worldZ = camZ - 2.2 / depthFactor;

    const base = rippleIdx * 4;
    ripples[base] = worldX;
    ripples[base + 1] = Math.max(camZ - 18.0, Math.min(camZ - 1.2, worldZ));
    ripples[base + 2] = now;
    ripples[base + 3] = strength;
    rippleIdx = (rippleIdx + 1) % MAX_RIPPLES;
  }

  window.addEventListener('pointermove', (e) => {
    targetMouseX = e.clientX / window.innerWidth;
    targetMouseY = e.clientY / window.innerHeight;
    if (e.clientY > window.innerHeight * 0.32) {
      addRipple(e.clientX, e.clientY, 0.85);
    }
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    addRipple(e.clientX, e.clientY, 1.25);
  }, { passive: true });

  function updateScroll() {
    const hero = document.getElementById('hero-stage');
    if (!hero) return;
    const maxScroll = Math.max(1, hero.offsetHeight - window.innerHeight);
    targetScroll = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  }

  window.addEventListener('scroll', updateScroll, { passive: true });
  updateScroll();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  window.addEventListener('resize', resize);
  resize();

  function render() {
    const elapsed = (performance.now() - startTime) * 0.001;
    mouseX += (targetMouseX - mouseX) * 0.06;
    mouseY += (targetMouseY - mouseY) * 0.06;
    scrollProgress += (targetScroll - scrollProgress) * 0.08;

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, elapsed);
    gl.uniform1f(uScroll, scrollProgress);
    gl.uniform2f(uMouse, mouseX, mouseY);
    gl.uniform4fv(uRipples, ripples);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
})();

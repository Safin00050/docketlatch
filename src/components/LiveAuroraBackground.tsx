"use client";

import { useEffect, useRef } from "react";

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec2 u_mouse;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.03;
      a *= 0.5;
    }
    return v;
  }

  // Soft volumetric shaft radiating from a source, with a slowly swaying direction.
  float shaft(vec2 p, vec2 src, float angle, float spread, float softness) {
    vec2 d = p - src;
    float dist = length(d);
    float a = atan(d.x, -d.y);
    float diff = a - angle;
    diff = atan(sin(diff), cos(diff));
    float beam = exp(-(diff * diff) / (spread * spread));
    float falloff = exp(-dist * softness);
    return beam * falloff;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = uv * 2.0 - 1.0;
    p.x *= aspect;

    vec2 m = u_mouse * 2.0 - 1.0;
    m.x *= aspect;

    float t = u_time;

    // Rich deep velvet midnight plum base
    vec3 plumDeep = vec3(0.0353, 0.0235, 0.0863);
    vec3 plumLift = vec3(0.0627, 0.0431, 0.1412);
    vec3 col = mix(plumDeep, plumLift, smoothstep(-0.1, 1.05, uv.y));
    float haze = fbm(p * 0.9 + vec2(t * 0.02, -t * 0.015));
    col += vec3(0.030, 0.016, 0.060) * haze;

    vec3 violet = vec3(0.486, 0.227, 0.929);
    vec3 indigo = vec3(0.388, 0.400, 0.945);
    vec3 magenta = vec3(0.910, 0.475, 0.976);
    vec3 rose = vec3(0.925, 0.282, 0.600);
    vec3 pearl = vec3(0.996, 0.953, 0.780);

    // Sweeping volumetric light rays from above
    vec2 srcA = vec2(-0.55 * aspect + sin(t * 0.07) * 0.25, 1.25);
    vec2 srcB = vec2(0.70 * aspect + cos(t * 0.06) * 0.22, 1.30);
    float raysA = 0.0;
    float raysB = 0.0;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float angA = -0.42 + fi * 0.17 + sin(t * 0.16 + fi * 0.9) * 0.07;
      float angB = 0.38 - fi * 0.16 + cos(t * 0.13 + fi * 0.7) * 0.06;
      float wA = 0.035 + 0.020 * (0.5 + 0.5 * sin(t * 0.35 + fi * 1.3));
      float wB = 0.030 + 0.018 * (0.5 + 0.5 * cos(t * 0.30 + fi * 1.1));
      raysA += shaft(p, srcA, angA, wA, 0.42) * (0.55 + 0.45 * sin(fi * 2.1 + t * 0.25) * sin(fi * 2.1 + t * 0.25));
      raysB += shaft(p, srcB, angB, wB, 0.48) * (0.55 + 0.45 * cos(fi * 1.7 - t * 0.22) * cos(fi * 1.7 - t * 0.22));
    }
    float dust = 0.65 + 0.35 * fbm(p * 2.2 + vec2(t * 0.05, t * 0.03));
    col += mix(indigo, violet, 0.55) * raysA * dust * 0.34;
    col += mix(magenta, rose, 0.35) * raysB * dust * 0.26;
    col += pearl * pow(raysA, 2.0) * 0.05;

    // Soft prismatic caustic light curtains
    float warpC = fbm(vec2(p.x * 0.8 + t * 0.06, p.y * 0.5 - t * 0.04));
    float curtain1 = 0.0;
    float curtain2 = 0.0;
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      float cx1 = -0.55 + fk * 0.28 + sin(p.y * 1.3 + t * 0.22 + fk * 1.9 + warpC * 2.4) * 0.22;
      float cx2 = 0.45 - fk * 0.24 + cos(p.y * 1.1 - t * 0.18 + fk * 1.4 + warpC * 2.0) * 0.26;
      curtain1 += exp(-abs(p.x - cx1) * (5.5 + fk * 1.5)) * (0.55 - fk * 0.12);
      curtain2 += exp(-abs(p.x - cx2) * (6.0 + fk * 1.2)) * (0.50 - fk * 0.11);
    }
    float verticalFade1 = smoothstep(-1.2, 0.9, p.y) * (1.0 - smoothstep(0.9, 1.4, p.y));
    float verticalFade2 = smoothstep(-1.3, 0.6, -p.y * 0.4 + 0.8);
    col += mix(violet, magenta, 0.35 + 0.3 * warpC) * curtain1 * verticalFade1 * 0.30;
    col += mix(indigo, rose, 0.30 + 0.3 * warpC) * curtain2 * verticalFade2 * 0.24;

    // Prismatic caustic shimmer
    float cw = fbm(p * 1.6 + vec2(t * 0.07, -t * 0.05));
    float caustic = sin(p.x * 5.0 + cw * 4.5 + t * 0.30) * sin(p.y * 3.4 - cw * 3.0 - t * 0.21);
    caustic = pow(max(caustic, 0.0), 3.0);
    col += mix(magenta, indigo, cw) * caustic * 0.16;

    // Gently pulsing luminous orbs
    vec2 o1 = vec2(sin(t * 0.11) * 0.70 * aspect, cos(t * 0.09) * 0.35 + 0.25);
    vec2 o2 = vec2(cos(t * 0.08) * 0.80 * aspect, sin(t * 0.10) * 0.30 - 0.35);
    vec2 o3 = vec2(sin(t * 0.07 + 2.1) * 0.55 * aspect, cos(t * 0.12 + 1.2) * 0.40);
    float p1 = 0.72 + 0.28 * sin(t * 0.55);
    float p2 = 0.72 + 0.28 * sin(t * 0.47 + 1.7);
    float p3 = 0.72 + 0.28 * sin(t * 0.62 + 3.1);
    float orb1 = exp(-dot(p - o1, p - o1) * 1.7);
    float orb2 = exp(-dot(p - o2, p - o2) * 1.5);
    float orb3 = exp(-dot(p - o3, p - o3) * 2.3);
    col += violet * orb1 * 0.34 * p1;
    col += indigo * orb2 * 0.30 * p2;
    col += mix(magenta, rose, 0.4) * orb3 * 0.24 * p3;
    col += pearl * pow(orb1, 4.0) * 0.06 * p1;

    // Mouse following soft light bloom
    vec2 dm = p - m;
    float bloom = exp(-dot(dm, dm) * 2.4);
    float bloomCore = exp(-dot(dm, dm) * 9.0);
    col += mix(indigo, magenta, 0.5 + 0.5 * sin(t * 0.4)) * bloom * 0.26;
    col += pearl * bloomCore * 0.10;

    // Gentle vignette to keep text crisp
    float vig = 1.0 - smoothstep(0.55, 1.60, length(uv - 0.5) * 1.35);
    col *= (0.78 + 0.22 * vig);

    // Subtle dither to avoid banding in dark gradients
    col += (hash(gl_FragCoord.xy) - 0.5) * 0.006;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function LiveAuroraBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rafId = 0;
    let running = true;
    const pointer = { x: 0.5, y: 0.55, tx: 0.5, ty: 0.55 };

    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = e.clientX / Math.max(window.innerWidth, 1);
      pointer.ty = 1.0 - e.clientY / Math.max(window.innerHeight, 1);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: true,
      powerPreference: "high-performance",
    });

    if (gl) {
      const compile = (type: number, src: string) => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };

      const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      const prog = gl.createProgram();

      if (vs && fs && prog) {
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);

        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          gl.useProgram(prog);
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );
          const posLoc = gl.getAttribLocation(prog, "a_position");
          gl.enableVertexAttribArray(posLoc);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

          const resLoc = gl.getUniformLocation(prog, "u_resolution");
          const timeLoc = gl.getUniformLocation(prog, "u_time");
          const mouseLoc = gl.getUniformLocation(prog, "u_mouse");

          const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            const w = Math.floor(window.innerWidth * dpr);
            const h = Math.floor(window.innerHeight * dpr);
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
              gl.viewport(0, 0, w, h);
            }
          };
          resize();
          window.addEventListener("resize", resize);

          const start = performance.now();
          const render = (now: number) => {
            if (!running) return;
            pointer.x += (pointer.tx - pointer.x) * 0.05;
            pointer.y += (pointer.ty - pointer.y) * 0.05;
            const elapsed = (now - start) / 1000;
            gl.uniform2f(resLoc, canvas.width, canvas.height);
            gl.uniform1f(timeLoc, elapsed);
            gl.uniform2f(mouseLoc, pointer.x, pointer.y);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
            rafId = requestAnimationFrame(render);
          };
          rafId = requestAnimationFrame(render);

          return () => {
            running = false;
            cancelAnimationFrame(rafId);
            window.removeEventListener("resize", resize);
            window.removeEventListener("pointermove", onPointerMove);
          };
        }
      }
    }

    // High craft Canvas 2D volumetric lighting fallback
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize2d = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
    };
    resize2d();
    window.addEventListener("resize", resize2d);

    const start2d = performance.now();
    const render2d = (now: number) => {
      if (!running) return;
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      const t = (now - start2d) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      const span = Math.max(w, h);

      const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
      baseGrad.addColorStop(0, "#100B24");
      baseGrad.addColorStop(0.55, "#0C081D");
      baseGrad.addColorStop(1, "#090616");
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "screen";

      // Sweeping volumetric light rays
      const drawRays = (
        sx: number,
        sy: number,
        baseAngle: number,
        dir: number,
        rgb: string,
        alpha: number
      ) => {
        for (let i = 0; i < 6; i++) {
          const angle = baseAngle + dir * i * 0.16 + Math.sin(t * 0.16 + i * 0.9) * 0.07;
          const width = 0.05 + 0.025 * (0.5 + 0.5 * Math.sin(t * 0.35 + i * 1.3));
          const len = span * 1.8;
          const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, len);
          g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
          g.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + Math.sin(angle - width) * len, sy + Math.cos(angle - width) * len);
          ctx.lineTo(sx + Math.sin(angle + width) * len, sy + Math.cos(angle + width) * len);
          ctx.closePath();
          ctx.fill();
        }
      };
      drawRays(w * (0.25 + Math.sin(t * 0.07) * 0.06), -h * 0.15, -0.35, 1, "124, 58, 237", 0.30);
      drawRays(w * (0.82 + Math.cos(t * 0.06) * 0.05), -h * 0.18, 0.35, -1, "232, 121, 249", 0.20);

      // Soft prismatic caustic light curtains
      for (let k = 0; k < 3; k++) {
        const cx = w * (0.22 + k * 0.12);
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        for (let y = 0; y <= h; y += Math.max(16, Math.floor(h / 40))) {
          const ny = y / h;
          ctx.lineTo(cx + Math.sin(ny * 4.2 + t * 0.22 + k * 1.9) * w * 0.06, y);
        }
        for (let y = h; y >= 0; y -= Math.max(16, Math.floor(h / 40))) {
          const ny = y / h;
          ctx.lineTo(cx + w * (0.05 + k * 0.01) + Math.sin(ny * 4.2 + t * 0.22 + k * 1.9 + 0.6) * w * 0.06, y);
        }
        ctx.closePath();
        const cg = ctx.createLinearGradient(0, 0, 0, h);
        cg.addColorStop(0, "rgba(139, 92, 246, 0.20)");
        cg.addColorStop(0.6, "rgba(232, 121, 249, 0.08)");
        cg.addColorStop(1, "rgba(139, 92, 246, 0)");
        ctx.fillStyle = cg;
        ctx.fill();
      }

      // Gently pulsing luminous orbs
      const orbs = [
        {
          x: w * (0.5 + Math.sin(t * 0.11) * 0.25),
          y: h * (0.35 + Math.cos(t * 0.09) * 0.12),
          r: span * 0.42,
          c: "124, 58, 237",
          a: 0.34 * (0.72 + 0.28 * Math.sin(t * 0.55)),
        },
        {
          x: w * (0.5 + Math.cos(t * 0.08) * 0.32),
          y: h * (0.68 + Math.sin(t * 0.10) * 0.1),
          r: span * 0.46,
          c: "99, 102, 241",
          a: 0.30 * (0.72 + 0.28 * Math.sin(t * 0.47 + 1.7)),
        },
        {
          x: w * (0.5 + Math.sin(t * 0.07 + 2.1) * 0.22),
          y: h * (0.5 + Math.cos(t * 0.12 + 1.2) * 0.16),
          r: span * 0.34,
          c: "236, 72, 153",
          a: 0.22 * (0.72 + 0.28 * Math.sin(t * 0.62 + 3.1)),
        },
      ];
      for (const o of orbs) {
        const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
        g.addColorStop(0, `rgba(${o.c}, ${o.a.toFixed(3)})`);
        g.addColorStop(1, `rgba(${o.c}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      // Mouse following soft light bloom
      const mx = pointer.x * w;
      const my = (1 - pointer.y) * h;
      const mg = ctx.createRadialGradient(mx, my, 0, mx, my, span * 0.32);
      mg.addColorStop(0, "rgba(254, 243, 199, 0.10)");
      mg.addColorStop(0.25, "rgba(196, 132, 252, 0.20)");
      mg.addColorStop(1, "rgba(99, 102, 241, 0)");
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "source-over";
      rafId = requestAnimationFrame(render2d);
    };

    rafId = requestAnimationFrame(render2d);

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize2d);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#090616]"
    >
      <canvas ref={canvasRef} className="h-full w-full block" />
      <div
        className="ambient-aurora-a absolute -top-32 -left-24 h-[520px] w-[520px] rounded-full opacity-30 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(124,58,237,0.50) 0%, rgba(99,102,241,0.18) 55%, transparent 75%)",
        }}
      />
      <div
        className="ambient-aurora-b absolute top-1/4 -right-24 h-[560px] w-[560px] rounded-full opacity-25 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(232,121,249,0.42) 0%, rgba(236,72,153,0.14) 55%, transparent 75%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(216,180,254,0.45) 1px, transparent 1px), linear-gradient(90deg, rgba(216,180,254,0.45) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />
    </div>
  );
}

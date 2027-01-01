"use client";

import { motionQuery } from "@/lib/motion-pref";
import { useEffect, useRef } from "react";

const fragment = `
precision highp float;
uniform sampler2D reef;
uniform float time, aspect;
uniform vec3 pointer;
varying vec2 uv;

void main() {
  float x = uv.x * aspect;
  float t = time;
  vec2 delta = (uv - pointer.xy) * vec2(aspect, 1.);
  float d = length(delta);
  float ripple = pointer.z * exp(-4. * d) * sin(42. * d - 7. * t);
  float crest = .08 + .022*sin(7.*x + t*1.6) + .014*sin(16.*x - t*2.)
              + .009*sin(35.*x + t*2.7) + .004*sin(82.*x - t*4.)
              + .038*pointer.z*exp(-30.*delta.x*delta.x)*cos(19.*delta.x);
  float y = uv.y - .08;
  float depth = uv.y - max(.003,crest);
  if (depth < 0.) discard;

  // Refraction is strongest near the surface. Keep the rocks almost still.
  float surface = 1. - smoothstep(.0, .41, y);
  float wave = sin(x*18.+t*1.7 + sin(y*43.-t*2.)) + .5*sin(43.*x-3.*t+y*74.);
  vec2 sampleUV = vec2(.03+.94*uv.x, mix(y,depth,surface)/.92);
  sampleUV.x += (.002 + .013*surface)*sin(y*52.+wave+t*2.) + .01*sin(t*.65);
  sampleUV.y += (.002+.012*surface)*wave;
  sampleUV += .046*ripple*delta/(d+.01);
  vec3 color = texture2D(reef, abs(sampleUV)).rgb;

  // Sunbeams fan out from above the surface.
  float angle = (x - aspect*.5) / (y+.62);
  float ray = sin(angle*27. + sin(angle*13.+t)*1.6+t*.7);
  float glow = pow(.5+.5*ray, 16.) * (.5+.5*sin(11.*angle-t*2.));
  color += vec3(.68,.95,1.) * glow * (1.-smoothstep(.1,.83,y)) * .68;
  color += .42 * max(0.,ripple);
  color += (1.-smoothstep(.0,.014,depth))*(.55+.24*wave);

  // Drifting specks of light, one per staggered cell.
  vec2 cell = vec2(x, y + t*.044)*10.;
  vec2 id = floor(cell);
  vec2 seed = fract(sin(vec2(dot(id,vec2(13.,71.)),dot(id,vec2(37.,51.))))*4375.);
  vec2 p = fract(cell) - (.15 + .7*seed);
  p.x += .08*sin(t*1.4 + id.y);
  float pulse = .5+.5*sin(seed.x*60.+t*2.);
  color += pulse*(1.-smoothstep(.0,.036,length(p)));
  color += pow(pulse, 6.)*.63*(1.-smoothstep(.0,.012,abs(p.x*p.y)*6.+dot(p,p)*.45));
  gl_FragColor = vec4(color,1.);
}`;

function renderer(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false });
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  function attach(type: number, source: string) {
    const shader = gl!.createShader(type);
    if (!shader) return;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    gl!.attachShader(program!, shader);
    gl!.deleteShader(shader);
  }
  attach(
    gl.VERTEX_SHADER,
    `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = position * vec2(.5,-.5) + .5;
      gl_Position = vec4(position,0.,1.);
    }`,
  );
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  const time = gl.getUniformLocation(program, "time");
  const aspect = gl.getUniformLocation(program, "aspect");
  const pointer = gl.getUniformLocation(program, "pointer");
  return {
    resize(width: number, height: number, quality: number) {
      const scale = Math.min(
        devicePixelRatio,
        2,
        Math.sqrt(900000 / (width * height)),
      );
      canvas.width = Math.round(width * scale * quality);
      canvas.height = Math.round(height * scale * quality);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(aspect, width / height);
    },
    draw(t: number, x: number, y: number, strength: number) {
      gl.uniform1f(time, t);
      gl.uniform3f(pointer, x, y, strength);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

export function Ocean() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scene = root.current!;
    const canvas = scene.querySelector("canvas")!;
    const image = scene.querySelector("img")!;
    const ripple = scene.querySelector("span")!;
    const motion = motionQuery();
    let lastRipple = 0;
    let contextLost = false;
    let water: ReturnType<typeof renderer>;
    let visible = false,
      frame = 0,
      previous = 0,
      time = 0;
    let x = 0.5,
      y = 0.5,
      targetX = x,
      targetY = y,
      strength = 0,
      impulse = 0;

    let quality = 1;
    let slowFrames = 0;
    function tick(now: number) {
      const dt = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      // Ignore isolated stalls. On sustained slow frames, reduce fill cost.
      slowFrames = dt > 0.025 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames >= 24 && quality > 0.6) {
        quality *= 0.75;
        slowFrames = 0;
        resize();
      }
      time += dt;
      const ease = 1 - Math.exp(-12 * dt);
      x += (targetX - x) * ease;
      y += (targetY - y) * ease;
      strength += (impulse - strength) * ease;
      impulse *= Math.exp(-2 * dt);
      water?.draw(time, x, y, strength);
      frame = requestAnimationFrame(tick);
    }
    function resize() {
      water?.resize(canvas.clientWidth, canvas.clientHeight, quality);
    }
    function fallback(animate: boolean) {
      image.hidden = false;
      canvas.style.visibility = "hidden";
      scene.classList.toggle("ql-ocean-swell", animate);
      if (!animate) ripple.getAnimations().forEach((a) => a.cancel());
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (!image.naturalWidth) return;
      scene.classList.add("ql-ocean-ready");
      if (!visible || document.hidden || motion.matches) {
        return fallback(false);
      }
      if (contextLost) return fallback(true);
      if (!water) {
        water = renderer(canvas, image);
        if (!water) return fallback(true);
        resize();
      }
      scene.classList.remove("ql-ocean-swell");
      image.hidden = true;
      canvas.style.visibility = "visible";
      previous = performance.now();
      tick(previous);
    }
    function lost(event: Event) {
      event.preventDefault();
      cancelAnimationFrame(frame);
      water = undefined;
      contextLost = true;
      sync();
    }
    function restored() {
      contextLost = false;
      sync();
    }
    function touch(event: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      if (scene.classList.contains("ql-ocean-swell")) {
        const now = performance.now();
        if (
          event.clientY < rect.top + rect.height * 0.12 ||
          (event.type === "pointermove" && now - lastRipple < 450)
        )
          return;
        lastRipple = now;
        ripple.style.left = event.clientX - rect.left + "px";
        ripple.style.top = event.clientY - rect.top + "px";
        ripple.animate(
          [
            { transform: "scale(.15)", opacity: 0.9 },
            { transform: "scale(1)", opacity: 0 },
          ],
          { duration: 700, easing: "ease-out" },
        );
        return;
      }
      targetX = (event.clientX - rect.left) / rect.width;
      targetY = Math.max(0.08, (event.clientY - rect.top) / rect.height);
      impulse = event.type === "pointerdown" ? 1.8 : 1;
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      sync();
    });
    const size = new ResizeObserver(resize);
    size.observe(canvas);
    observer.observe(scene);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    image.addEventListener("load", sync);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    scene.addEventListener("pointermove", touch);
    scene.addEventListener("pointerdown", touch);
    return () => {
      observer.disconnect();
      size.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      image.removeEventListener("load", sync);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
      scene.removeEventListener("pointermove", touch);
      scene.removeEventListener("pointerdown", touch);
      water?.dispose();
    };
  }, []);

  return (
    <div ref={root} className="ql-ocean" aria-hidden="true">
      <div className="ql-ocean-title">Quicklee</div>
      <div className="ql-ocean-water">
        <img src="/landing/reef.webp" alt="" loading="lazy" decoding="async" />
        <canvas />
        <span className="ql-ocean-ripple" />
      </div>
    </div>
  );
}

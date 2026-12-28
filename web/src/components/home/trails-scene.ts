import type { Trail } from "@/lib/trails"

const VERTEX = `
attribute vec2 place;
attribute vec4 look; // side, along, real, number
uniform vec2 size;
varying vec4 vLook;
void main() {
  vLook = look;
  vec2 p = place / size * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
}`

const FRAGMENT = `
precision highp float;
uniform float time;
uniform float shown;
varying vec4 vLook;
void main() {
  float side = abs(vLook.x);
  float along = vLook.y;
  float real = vLook.z;
  float number = vLook.w;
  float core = exp(-side * side * 90.0);
  float halo = exp(-side * 5.5) * (1.0 - side);
  // Light runs along each line, at its own pace.
  float pace = 0.055 + fract(number * 0.618) * 0.05;
  float run = fract(along - time * pace - fract(number * 0.377));
  float pulse = pow(run, 14.0) * (1.0 - smoothstep(0.985, 1.0, run));
  vec3 cold = mix(vec3(0.10, 0.16, 0.34), vec3(0.26, 0.38, 0.72), along);
  vec3 warm = mix(vec3(0.05, 0.42, 0.34), vec3(0.22, 0.95, 0.66), along);
  vec3 tone = mix(cold, warm, real);
  float line = core * mix(0.55, 1.0, real) + halo * mix(0.10, 0.26, real);
  vec3 light = tone * line * (0.55 + 0.6 * along);
  light += mix(cold, vec3(0.75, 1.0, 0.9), real) * (core * 0.9 + halo * 0.35) * pulse * mix(0.6, 1.0, real);
  float drawn = smoothstep(along - 0.06, along, shown);
  light *= drawn * smoothstep(0.0, 0.10, along);
  // Colour without alpha is dropped by some graphics cards, and the picture stays empty.
  light = min(light, 1.0);
  gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)));
}`

const DRAW_SECONDS = 1.8

function compile(gl: WebGLRenderingContext, kind: number, source: string) {
  const shader = gl.createShader(kind)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(shader) ?? "The picture did not build")
  return shader
}

export interface View {
  width: number
  height: number
  /** Where every line starts, in pixels. */
  from: [x: number, y: number]
  /** Pixels for one unit of profit at the right edge. */
  scale: number
  /** How wide the light is at the right edge, in pixels. */
  glow: number
}

type Point = [x: number, y: number]

/** Where each value of a line stands. The right edge is nearer to you, so lines spread on the way. */
function spotsOf(values: number[], { width, from: [x0, y0], scale }: View) {
  return values.map((v, i): Point => {
    const along = i / (values.length - 1)
    return [
      x0 + (width * 1.03 - x0) * along ** 1.25,
      y0 - v * scale * (0.35 + 0.65 * along),
    ]
  })
}

/** The same lines, standing still, for a browser without WebGL. */
export function plainTrails(canvas: HTMLCanvasElement, trails: Trail[]) {
  const pen = canvas.getContext("2d")
  if (!pen) return null
  return {
    fit(view: View) {
      const ratio = Math.min(window.devicePixelRatio, 2)
      canvas.width = view.width * ratio
      canvas.height = view.height * ratio
      pen.scale(ratio, ratio)
      for (const { values, real } of trails) {
        const light = pen.createLinearGradient(view.from[0], 0, view.width, 0)
        light.addColorStop(0, real ? "#2fc58d00" : "#4a68b800")
        light.addColorStop(0.2, real ? "#2fc58d99" : "#4a68b866")
        light.addColorStop(1, real ? "#38f2a8" : "#4a68b8")
        pen.strokeStyle = light
        pen.lineWidth = real ? 2.5 : 1.25
        pen.beginPath()
        for (const [x, y] of spotsOf(values, view)) pen.lineTo(x, y)
        pen.stroke()
      }
    },
    watch() {},
    stop() {},
  }
}

/** Lines of light from one point. Null where there is no WebGL. */
export function trailsScene(
  canvas: HTMLCanvasElement,
  trails: Trail[],
  still: boolean
) {
  const gl = canvas.getContext("webgl", {
    premultipliedAlpha: true,
    antialias: true,
  })
  if (!gl) return null
  const program = gl.createProgram()!
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT))
  gl.linkProgram(program)
  gl.useProgram(program)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  const place = gl.getAttribLocation(program, "place")
  const look = gl.getAttribLocation(program, "look")
  gl.enableVertexAttribArray(place)
  gl.enableVertexAttribArray(look)
  gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 24, 0)
  gl.vertexAttribPointer(look, 4, gl.FLOAT, false, 24, 8)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const [size, time, shown] = ["size", "time", "shown"].map(uniform)

  const points = trails[0]?.values.length ?? 0
  const started = performance.now()
  let frame = 0
  let visible = true
  let ready = false

  function draw() {
    frame = 0
    if (!ready || !gl) return
    const seconds = (performance.now() - started) / 1000
    const part = still ? 1 : Math.min(1, seconds / DRAW_SECONDS)
    gl.uniform1f(time, still ? 4 : seconds)
    gl.uniform1f(shown, (1 - (1 - part) ** 3) * 1.08)
    gl.clear(gl.COLOR_BUFFER_BIT)
    trails.forEach((_, i) =>
      gl.drawArrays(gl.TRIANGLE_STRIP, i * points * 2, points * 2)
    )
    if (!still && visible) wake()
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(draw)
  }

  return {
    fit(view: View) {
      const { width, height, glow } = view
      const ratio = Math.min(window.devicePixelRatio, 2)
      canvas.width = width * ratio
      canvas.height = height * ratio
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(size, width, height)
      const data = new Float32Array(trails.length * points * 12)
      let at = 0
      trails.forEach(({ values, real }, number) => {
        const spots = spotsOf(values, view)
        spots.forEach(([x, y], i) => {
          const along = i / (points - 1)
          const [ax, ay] = spots[Math.max(0, i - 4)]
          const [bx, by] = spots[Math.min(points - 1, i + 4)]
          const long = Math.hypot(bx - ax, by - ay) || 1
          const wide = (real ? glow : glow * 0.58) * (0.3 + 0.9 * along)
          const nx = (-(by - ay) / long) * wide
          const ny = ((bx - ax) / long) * wide
          for (const side of [-1, 1]) {
            data.set(
              [x + nx * side, y + ny * side, side, along, +real, number + 1],
              at
            )
            at += 6
          }
        })
      })
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      ready = true
      wake()
    },
    watch(on: boolean) {
      visible = on
      if (on) wake()
    },
    stop() {
      visible = false
      cancelAnimationFrame(frame)
      frame = -1
    },
  }
}

import * as shaders from '../shaders/programs';
export interface EffectOptions {
  density: number;
  size: number;
  wind: number;
  turbulence: number;
  direction: string;
  quality: string;
}
export class Compositor {
  readonly gl: WebGL2RenderingContext;
  private programs: WebGLProgram[];
  private quad: WebGLVertexArrayObject;
  private particles: WebGLVertexArrayObject;
  private buffers: WebGLBuffer[] = [];
  private textures: WebGLTexture[];
  private framebuffers: WebGLFramebuffer[];
  private bgIndex = 0;
  private maskWidth = 1;
  private maskHeight = 1;
  private captureFrames = 0;
  private calibrationStart = 0;
  private calibrating = false;
  ready = false;
  gpuMs = 0;
  private timerExtension: any;
  private query: WebGLQuery | null = null;
  particleBudget = 30000;
  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly width = 1280,
    readonly height = 720,
  ) {
    canvas.width = width;
    canvas.height = height;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('WebGL2 is unavailable. Check hardware acceleration.');
    this.gl = gl;
    this.timerExtension = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.programs = [
      this.program(shaders.vertex, shaders.composite),
      this.program(shaders.vertex, shaders.background),
      this.program(shaders.particleVertex, shaders.particleFragment),
    ];
    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    const q = gl.createBuffer()!;
    this.buffers.push(q);
    gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    for (const program of this.programs.slice(0, 2)) {
      const location = gl.getAttribLocation(program, 'aPosition');
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    }
    this.particles = gl.createVertexArray()!;
    gl.bindVertexArray(this.particles);
    const p = gl.createBuffer()!;
    this.buffers.push(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, p);
    const points = new Float32Array(60000);
    // Deterministic shuffled distribution avoids rows when an adaptive budget shrinks.
    for (let i = 0; i < 30000; i++) {
      points[i * 2] = (i * 0.754877666) % 1;
      points[i * 2 + 1] = (i * 0.569840296) % 1;
    }
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.programs[2], 'origin');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(loc, 1);
    const corners = gl.createBuffer()!;
    this.buffers.push(corners);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]),
      gl.STATIC_DRAW,
    );
    const corner = gl.getAttribLocation(this.programs[2], 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    this.textures = Array.from({ length: 4 }, () => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });
    for (let i = 0; i < 3; i++) {
      gl.bindTexture(gl.TEXTURE_2D, this.textures[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.textures[3]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]));
    this.framebuffers = [1, 2].map((i) => {
      const f = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        this.textures[i],
        0,
      );
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw new Error('GPU background allocation failed');
      return f;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  private program(v: string, f: string) {
    const gl = this.gl;
    const program = gl.createProgram()!;
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s) ?? 'Shader compile failed');
      gl.attachShader(program, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program) ?? 'Shader link failed');
    return program;
  }
  private uniform(p: WebGLProgram, name: string) {
    return this.gl.getUniformLocation(p, name);
  }
  private bind(p: WebGLProgram) {
    const gl = this.gl;
    gl.useProgram(p);
    for (const [i, t] of [
      this.textures[0],
      this.textures[1 + this.bgIndex],
      this.textures[3],
    ].entries()) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(this.uniform(p, ['liveFrame', 'room', 'mask'][i]), i);
    }
  }
  mask(data: Uint8Array, width: number, height: number) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + 2);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[3]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (width !== this.maskWidth || height !== this.maskHeight) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      this.maskWidth = width;
      this.maskHeight = height;
    } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RED, gl.UNSIGNED_BYTE, data);
  }
  calibrate(now: number) {
    this.calibrating = true;
    this.calibrationStart = now;
    this.captureFrames = 0;
    this.ready = false;
  }
  get gpuTimingAvailable() {
    return !!this.timerExtension;
  }
  calibrationProgress(now: number) {
    return this.calibrating
      ? Math.min(1, (now - this.calibrationStart) / 3000)
      : this.ready
        ? 1
        : 0;
  }
  draw(
    video: HTMLVideoElement | HTMLCanvasElement,
    progress: number,
    safe: boolean,
    now: number,
    options: EffectOptions,
  ) {
    const gl = this.gl;
    if (gl.isContextLost()) throw new Error('GPU context lost. Restart the engine.');
    if (this.query && gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(this.timerExtension.GPU_DISJOINT_EXT)) {
        this.gpuMs = gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6;
        if (this.gpuMs > 16) this.particleBudget = Math.max(6000, this.particleBudget - 1000);
      }
      gl.deleteQuery(this.query);
      this.query = null;
    }
    const timed = !!this.timerExtension && !this.query;
    if (timed) {
      this.query = gl.createQuery();
      gl.beginQuery(this.timerExtension.TIME_ELAPSED_EXT, this.query);
    }
    // Invisible output is a static clean plate; hand tracking uses the original video directly.
    if (!safe && (!this.ready || this.calibrating || progress < 1)) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[0]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, video);
    }
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.BLEND);
    if (this.calibrating || (this.ready && progress === 0)) {
      const p = this.programs[1];
      this.bind(p);
      gl.bindVertexArray(this.quad);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffers[1 - this.bgIndex]);
      gl.uniform1f(
        this.uniform(p, 'blendAmount'),
        this.calibrating ? 1 / ++this.captureFrames : 0.0015,
      );
      gl.uniform1i(this.uniform(p, 'adaptive'), this.calibrating ? 0 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.bgIndex = 1 - this.bgIndex;
      if (this.calibrating && now - this.calibrationStart >= 3000) {
        this.calibrating = false;
        this.ready = true;
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const c = this.programs[0];
    this.bind(c);
    gl.bindVertexArray(this.quad);
    gl.uniform1f(this.uniform(c, 'progress'), progress);
    gl.uniform1i(this.uniform(c, 'ready'), this.ready ? 1 : 0);
    gl.uniform1i(this.uniform(c, 'safe'), safe ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!safe && this.ready && progress > 0 && progress < 1) {
      const p = this.programs[2];
      this.bind(p);
      gl.bindVertexArray(this.particles);
      gl.uniform1f(this.uniform(p, 'progress'), progress);
      gl.uniform1f(this.uniform(p, 'size'), options.size);
      gl.uniform1f(this.uniform(p, 'density'), options.density);
      gl.uniform1f(this.uniform(p, 'wind'), options.wind);
      gl.uniform1f(this.uniform(p, 'turbulence'), options.turbulence);
      const directions: Record<string, number[]> = { right: [1, 0.3], left: [-1, 0.3], up: [0, 1] };
      const d = directions[options.direction] ?? directions.right;
      gl.uniform2f(this.uniform(p, 'direction'), d[0], d[1]);
      gl.uniform2f(this.uniform(p, 'resolution'), this.width, this.height);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(
        gl.TRIANGLE_STRIP,
        0,
        4,
        options.quality === 'low'
          ? 6000
          : options.quality === 'balanced'
            ? Math.min(18000, this.particleBudget)
            : this.particleBudget,
      );
      gl.disable(gl.BLEND);
    }
    if (timed) gl.endQuery(this.timerExtension.TIME_ELAPSED_EXT);
  }
  dispose() {
    const gl = this.gl;
    this.textures.forEach((t) => gl.deleteTexture(t));
    this.framebuffers.forEach((f) => gl.deleteFramebuffer(f));
    this.programs.forEach((p) => gl.deleteProgram(p));
    this.buffers.forEach((b) => gl.deleteBuffer(b));
    gl.deleteVertexArray(this.quad);
    gl.deleteVertexArray(this.particles);
    if (this.query) gl.deleteQuery(this.query);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0.025, 0.025, 0.035, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
}

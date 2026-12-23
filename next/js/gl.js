// The smallest WebGL2 layer the site needs: programs, textures, targets, meshes.
export function program(gl, vs, fs, defs = '') {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(
      s,
      '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n' +
        defs +
        src,
    );
    gl.compileShader(s);
    return s;
  };
  const p = gl.createProgram(),
    v = make(gl.VERTEX_SHADER, vs),
    f = make(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  // Asked for the first time it is used, so that the driver can compile them all at once meanwhile.
  let u = null;
  return {
    p,
    get u() {
      if (u) return u;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS))
        throw new Error(
          [gl.getShaderInfoLog(v), gl.getShaderInfoLog(f), gl.getProgramInfoLog(p)].join('\n'),
        );
      u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
        u[name] = gl.getUniformLocation(p, name);
      }
      return u;
    },
  };
}

export function texture(gl, w, h, data, { format = 'RGBA8', linear = false, repeat = false } = {}) {
  const [int, fmt, type] = {
    RGBA8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
    R8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE],
    RGBA16F: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT],
    DEPTH: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT],
  }[format];
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, type, data);
  const f = linear ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}
/** Something to draw into. */
export function target(
  gl,
  w,
  h,
  { format = 'RGBA8', linear = false, depth = false, color = true } = {},
) {
  const t = { w, h, fbo: gl.createFramebuffer() };
  if (color) t.tex = texture(gl, w, h, null, { format, linear });
  if (depth) t.depth = texture(gl, w, h, null, { format: 'DEPTH' });
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
  if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  else gl.drawBuffers([gl.NONE]);
  if (depth)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.depth, 0);
  t.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return t;
}
export function dropTarget(gl, t) {
  if (!t) return;
  gl.deleteFramebuffer(t.fbo);
  if (t.tex) gl.deleteTexture(t.tex);
  if (t.depth) gl.deleteTexture(t.depth);
}

/** Upload a Mesh (mesh.js). Attributes: 0 position, 1 normal, 2 material, tone, glow, sway. */
export function upload(gl, mesh) {
  const vao = gl.createVertexArray(),
    b = gl.createBuffer(),
    e = gl.createBuffer(),
    d = mesh.pack();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, d.vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.index, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 20, 16);
  gl.bindVertexArray(null);
  return { vao, b, e, n: d.index.length, type: gl.UNSIGNED_INT };
}
export function dropMesh(gl, m) {
  gl.deleteVertexArray(m.vao);
  gl.deleteBuffer(m.b);
  gl.deleteBuffer(m.e);
}

export const FULLSCREEN = `
out vec2 v;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  v = p;
  gl_Position = vec4(p * 2.0 - 1.0, 1.0, 1.0);
}`;

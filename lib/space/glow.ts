import {
  AdditiveBlending,
  Color,
  HalfFloatType,
  type Camera,
  type Scene,
  Mesh,
  MeshBasicMaterial,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  Scene as ThreeScene,
  ShaderMaterial,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

/** Objects on this layer glow: engines, eyes and light strips. Nothing else. */
export const GLOW_LAYER = 1;
/** Solid bodies on this layer hide the glow behind them. */
export const SOLID_LAYER = 2;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const blurFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (float i = -9.0; i <= 9.0; i += 1.0) {
      float weight = exp(-i * i / 26.0);
      sum += texture2D(uMap, vUv + uStep * i * 0.5).rgb * weight;
      total += weight;
    }
    sum /= total;
    gl_FragColor = vec4(sum, 1.0);
  }
`;

const addFragment = /* glsl */ `
  uniform sampler2D uSmall;
  uniform sampler2D uWide;
  varying vec2 vUv;
  void main() {
    vec3 light = texture2D(uSmall, vUv).rgb * 0.22 + texture2D(uWide, vUv).rgb * 0.2;
    gl_FragColor = vec4(1.0 - exp(-light), 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * Soft bloom for the glow layer only. Bright metal never blooms, because the
 * glowing parts are drawn on their own into small buffers, blurred, and added.
 */
export function createGlow() {
  const buffer = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType });
  const source = buffer();
  const small = [buffer(), buffer()];
  const wide = [buffer(), buffer()];
  const depthOnly = new MeshBasicMaterial({ color: "black" });
  const flat = new OrthographicCamera();
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const stage = new ThreeScene();
  stage.add(quad);

  const blur = new ShaderMaterial({
    vertexShader,
    fragmentShader: blurFragment,
    uniforms: { uMap: { value: null }, uStep: { value: new Vector2() } },
    blending: NoBlending,
    depthTest: false,
  });
  const add = new ShaderMaterial({
    vertexShader,
    fragmentShader: addFragment,
    uniforms: { uSmall: { value: small[1].texture }, uWide: { value: wide[1].texture } },
    blending: AdditiveBlending,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const black = new Color("black");
  const clear = new Color();

  const pass = (
    gl: WebGLRenderer,
    from: WebGLRenderTarget,
    to: WebGLRenderTarget,
    horizontal: boolean
  ) => {
    blur.uniforms.uMap.value = from.texture;
    blur.uniforms.uStep.value.set(horizontal ? 1 / to.width : 0, horizontal ? 0 : 1 / to.height);
    quad.material = blur;
    gl.setRenderTarget(to);
    gl.render(stage, flat);
  };

  return {
    setSize(width: number, height: number) {
      const fit = (target: WebGLRenderTarget, divide: number) =>
        target.setSize(Math.max(2, Math.ceil(width / divide)), Math.max(2, Math.ceil(height / divide)));
      fit(source, 2);
      small.forEach((target) => fit(target, 3));
      wide.forEach((target) => fit(target, 9));
    },
    /** Call right after the scene itself has been drawn to the screen. */
    render(gl: WebGLRenderer, scene: Scene, camera: Camera) {
      const mask = camera.layers.mask;
      const alpha = gl.getClearAlpha();
      const { autoClear } = gl;
      const { autoUpdate } = gl.shadowMap;
      const { background, environment } = scene;
      gl.getClearColor(clear);
      gl.shadowMap.autoUpdate = false;
      gl.setClearColor(black, 1);
      scene.background = null;

      gl.setRenderTarget(source);
      gl.autoClear = true;
      scene.overrideMaterial = depthOnly;
      camera.layers.set(SOLID_LAYER);
      gl.render(scene, camera);
      scene.overrideMaterial = null;
      gl.autoClear = false;
      camera.layers.set(GLOW_LAYER);
      gl.render(scene, camera);

      pass(gl, source, small[0], true);
      pass(gl, small[0], small[1], false);
      pass(gl, small[1], wide[0], true);
      pass(gl, wide[0], wide[1], false);

      gl.setRenderTarget(null);
      quad.material = add;
      gl.render(stage, flat);

      camera.layers.mask = mask;
      scene.background = background;
      scene.environment = environment;
      gl.setClearColor(clear, alpha);
      gl.autoClear = autoClear;
      gl.shadowMap.autoUpdate = autoUpdate;
    },
    dispose() {
      [source, ...small, ...wide].forEach((target) => target.dispose());
      [blur, add, depthOnly, quad.geometry].forEach((item) => item.dispose());
    },
  };
}

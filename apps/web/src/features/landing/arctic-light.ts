import * as THREE from "three";

// Two crossing wave fields, evaluated in model space so the highlights travel with the water.
export const caustics = `
  float caustic(vec2 p, float t) {
    vec2 ripple = p + .58 * sin(p.yx * 1.24 + vec2(t, -t));
    float fold = sin(ripple.x + t) + cos(ripple.y * 1.13 - t)
               + .62 * sin(ripple.x - ripple.y + .7 * t);
    return 1. - smoothstep(.01, .19, abs(fold));
  }
`;

export function animateOcean(mesh: THREE.Mesh, time: THREE.IUniform<number>) {
  const material = mesh.material;
  if (!(material instanceof THREE.MeshPhysicalMaterial)) return;
  material.roughness = .28;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = `uniform float uTime; varying vec3 vSea;\n` +
      shader.vertexShader.replace("#include <begin_vertex>", `
        #include <begin_vertex>
        vSea = position;
        transformed += normalize(position) * .016 * sin(position.x * 4. + uTime)
                      * cos(position.y * 3.7 + position.z + uTime * .72);
      `);
    shader.fragmentShader = `uniform float uTime; varying vec3 vSea; ${caustics}\n` +
      shader.fragmentShader.replace("#include <map_fragment>", `
        #ifdef USE_MAP
          vec2 uv = vMapUv + .002 * sin(vMapUv.yx * 48. + uTime * .66);
          diffuseColor *= texture2D(map, uv);
        #endif
        float glint = caustic((vSea.xy + vSea.z * .41) * 7., uTime * .6);
        diffuseColor.rgb *= vec3(.54,.88,.99);
        diffuseColor.rgb += vec3(.12,.18,.16) * glint;
        diffuseColor.a += .055 * glint;
      `);
  };
}

/** One draw for the snow and underwater suspended particles, with stable spacing when paused. */
export function driftingSnow(time: THREE.IUniform<number>, dive: THREE.IUniform<number>) {
  const positions = new Float32Array(132 * 3);
  for (let i = 0; i < positions.length; i++) positions[i] = Math.abs(Math.sin(i * 781.43 + 13.7) * 4172) % 1;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uDive: dive, uPixel: { value: 1 } },
    depthWrite: false, transparent: true,
    vertexShader: `
      uniform float uTime, uDive, uPixel;
      varying float alpha;
      void main() {
        float z = position.z;
        float fall = uTime * (.036 + .056*z);
        vec2 uv = fract(position.xy + vec2(.022*sin(fall*6.+position.x*40.), -fall));
        gl_Position = vec4(uv*2.-1., .2, 1.);
        gl_PointSize = uPixel * (1.6 + 3.8*z*z) * (1.-.42*uDive);
        alpha = (.26+.55*z) * smoothstep(.0,.08,min(uv.y,1.-uv.y)) * (1.-.7*uDive);
      }`,
    fragmentShader: `
      varying float alpha;
      void main() {
        float a = 1.-smoothstep(.2,.5,length(gl_PointCoord-.5));
        gl_FragColor = vec4(.92,.99,1.,alpha*a);
      }`,
  });
  const snow = new THREE.Points(geometry, material);
  snow.frustumCulled = false;
  snow.renderOrder = 2;
  return snow;
}

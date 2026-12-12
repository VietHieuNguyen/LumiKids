import * as THREE from "three";
import { STORY } from "./camera-path";
import { seg, smooth } from "./scroll-math";

/** One distant silhouette, repeated with different profiles in a single draw. */
export function snowRidge(peak: THREE.Mesh) {
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, fog: false,
  });
  const heights = [0.88, 1.08, 0.71, 0.82, 0.91, 0.76, 1.12];
  const ridge = new THREE.InstancedMesh(peak.geometry, material, heights.length);
  const instance = new THREE.Object3D();
  heights.forEach((height, i) => {
    instance.position.set((i - 3) * 0.96, 0, 0);
    instance.rotation.y = i * Math.PI + Math.sin(i * 4) * 0.45;
    instance.scale.set(1.64, height, 0.86);
    instance.updateMatrix();
    ridge.setMatrixAt(i, instance.matrix);
  });
  ridge.renderOrder = -2;
  return ridge;
}

export function frameRidge(ridge: ReturnType<typeof snowRidge>, camera: THREE.PerspectiveCamera, p: number) {
  // Only the close surface views have a horizon. Keep the globe silhouette clear on wide shots.
  const camp = smooth(seg(p, 0.105, STORY.pondHold[0])) * (1 - smooth(seg(p, STORY.pondHold[1], 0.23)));
  const shore = smooth(seg(p, 0.31, STORY.charactersHold[0])) * (1 - smooth(seg(p, STORY.cabinHold[1], 0.71)));
  ridge.material.opacity = 0.48 * (camp + shore);
  ridge.visible = ridge.material.opacity > 0.002;
  if (!ridge.visible) return;
  const distance = 38;
  const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  ridge.quaternion.copy(camera.quaternion);
  ridge.position.copy(camera.position);
  ridge.translateZ(-distance);
  ridge.translateX(halfHeight * ((p - 0.4) * 1.7 - 0.18));
  ridge.translateY(-halfHeight * 0.56);
  ridge.scale.set(halfHeight * Math.max(0.52, camera.aspect / 1.94), halfHeight, 2);
}

/** The source birds face +X with their wings spread along Z. Circle above the ice
 * in the local tangent plane, banking into the turn between short bursts of flapping. */
export function flyingBird(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>, phase: number) {
  const origin = mesh.position.clone();
  const up = origin.clone().normalize();
  const along = new THREE.Vector3(1, 0, 0).applyQuaternion(mesh.quaternion).projectOnPlane(up).normalize();
  const across = new THREE.Vector3().crossVectors(along, up);
  const heading = new THREE.Vector3();
  const wingAxis = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const flap = { value: 0 };
  mesh.material = mesh.material.clone();
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.uFlap = flap;
    shader.vertexShader = "uniform float uFlap;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      float wing = max(0., abs(position.z) - .18);
      float angle = uFlap * smoothstep(.0, .52, wing);
      transformed.y += wing * sin(angle);
      transformed.z += sign(position.z) * wing * (cos(angle) - 1.);
    `);
  };
  return (time: number) => {
    const t = time * 0.46 + phase;
    const x = Math.sin(t), z = Math.cos(t);
    mesh.position.copy(origin).addScaledVector(along, 0.61 * x)
      .addScaledVector(across, -0.37 * z).addScaledVector(up, 0.38 + 0.07 * Math.sin(2 * t));
    heading.copy(along).multiplyScalar(0.61 * z).addScaledVector(across, 0.37 * x).normalize();
    basis.makeBasis(heading, up, wingAxis.crossVectors(heading, up));
    mesh.quaternion.setFromRotationMatrix(basis);
    mesh.rotateX(0.14 + 0.17 * x * x);
    flap.value = (0.22 * Math.sin(7.2 * time + phase) - 0.14) * smooth(seg(Math.cos(t * 2), -0.45, 0.35));
  };
}

import * as THREE from 'three';

const COLLISION_RADIUS = 0.45;
const RAY_HEIGHT = 1.2;

/**
 * Create a collision checker against walls, pillars, and benches.
 * Casts 12 horizontal rays at torso height for smooth corner sliding.
 * @param {THREE.Object3D[]} colliders - wall, pillar, and bench collider meshes
 * @returns {function} collisionCheck(position: Vector3) => boolean
 */
export function createCollisionChecker(colliders) {
  const raycaster = new THREE.Raycaster();
  raycaster.far = COLLISION_RADIUS;

  const directions = [];
  const rayCount = 12;
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    directions.push(new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)));
  }

  const origin = new THREE.Vector3();

  return function collisionCheck(position) {
    origin.set(position.x, RAY_HEIGHT, position.z);
    for (const dir of directions) {
      raycaster.set(origin, dir);
      const hits = raycaster.intersectObjects(colliders, false);
      if (hits.length > 0) return true;
    }
    return false;
  };
}

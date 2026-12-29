import * as THREE from 'three';

/**
 * Add warm luxury ambient + hemisphere + soft directional skylighting to the scene.
 */
export function createAmbientLighting(parent) {
  // Calmer warm ambient base so walls stay rich sandstone-cream and photos pop clearly
  const ambient = new THREE.AmbientLight(0xfff4e4, 0.26);
  parent.add(ambient);

  // Hemisphere light: soft warm ceiling bounce, muted champagne-walnut ground bounce
  const hemi = new THREE.HemisphereLight(0xfff4e2, 0x7d684f, 0.48);
  hemi.position.set(0, 12, 0);
  parent.add(hemi);

  // Gentle angled warm gallery skylight casting soft shadows without blowing out walls
  const key = new THREE.DirectionalLight(0xffeed0, 0.46);
  key.position.set(6, 18, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 55;
  const d = 24;
  key.shadow.camera.left = -d;
  key.shadow.camera.right = d;
  key.shadow.camera.top = d;
  key.shadow.camera.bottom = -d;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  parent.add(key);
}

/**
 * Create a warm golden chandelier point light for the foyer.
 */
export function createFoyerLight(foyerGroup, height) {
  const light = new THREE.PointLight(0xffe1ad, 22, 30, 1.5);
  light.position.set(0, height - 2.6, 0);
  foyerGroup.add(light);
  return light;
}

/**
 * Create a soft overhead gallery room light.
 */
export function createRoomLight(roomGroup, height, intensity = 16, color = 0xffe8c2) {
  const light = new THREE.PointLight(color, intensity, 22, 1.6);
  light.position.set(0, height - 1.4, 0);
  roomGroup.add(light);
  return light;
}

/**
 * Create a subtle warm accent spot light aimed at a photo frame.
 * Kept conservative for laptop GPU performance.
 */
export function createFrameSpotlight(framePosition, wallDirection, ceilingHeight) {
  const light = new THREE.SpotLight(0xfff0d2, 14, 11, Math.PI / 6.5, 0.65, 1.5);

  const offset = 1.6;
  const lightPos = framePosition.clone();
  lightPos.y = ceilingHeight - 0.15;

  switch (wallDirection) {
    case 'north': lightPos.z += offset; break;
    case 'south': lightPos.z -= offset; break;
    case 'east':  lightPos.x -= offset; break;
    case 'west':  lightPos.x += offset; break;
  }

  light.position.copy(lightPos);
  light.target.position.copy(framePosition);

  return light;
}

import * as THREE from 'three';
import { createPictureLight } from './decor.js';
import { createFramePlacard } from './signage.js';
import { formatPhotoDateAge } from '../data/sections.js';

const FRAME_DEPTH = 0.08;
const MAT_WIDTH = 0.09;     // cream museum mat border
const GOLD_LIP = 0.028;     // inner antique gold fillet
const FRAME_BORDER = 0.1;   // rich dark walnut molding

/**
 * Create a luxury museum photo frame (dark walnut outer molding,
 * antique gold inner lip, cream museum mat, brass picture light, optional museum placard).
 */
export function createFrame({
  textureUrl,
  photoWidth = 1200,
  photoHeight = 900,
  maxFrameWidth = 4.0,
  maxFrameHeight = 3.0,
  mats = null,
  includePictureLight = true,
  photoMeta = null,
  viewIndex = null,
  lazyLoader = null,
  roomIndex = 0,
}) {
  const group = new THREE.Group();

  // Preserve aspect ratio within max bounds
  const safeW = photoWidth || 1200;
  const safeH = photoHeight || 900;
  const aspect = safeW / safeH;
  let w, h;
  if (aspect > maxFrameWidth / maxFrameHeight) {
    w = maxFrameWidth;
    h = maxFrameWidth / aspect;
  } else {
    h = maxFrameHeight;
    w = maxFrameHeight * aspect;
  }

  // Photo plane (uses lazy distance-based loader when supplied, warm placeholder until loaded)
  const photoMat = lazyLoader
    ? new THREE.MeshStandardMaterial({ color: 0xeae1d0, roughness: 0.48, metalness: 0.02 })
    : (() => {
        const texture = new THREE.TextureLoader().load(textureUrl);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45, metalness: 0.02 });
      })();

  const photoMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), photoMat);
  photoMesh.position.z = FRAME_DEPTH / 2 + 0.004;
  photoMesh.userData.isPhoto = true;
  photoMesh.userData.roomIndex = roomIndex;
  if (photoMeta) photoMesh.userData.photoMeta = photoMeta;
  if (viewIndex !== null) photoMesh.userData.viewIndex = viewIndex;
  photoMesh.userData.textureUrl = textureUrl;
  group.add(photoMesh);

  // Soft-blur overlay plane shown when viewing this photograph from another room
  let blurMesh = null;
  if (lazyLoader) {
    const blurMat = new THREE.MeshBasicMaterial({
      color: 0xeae1d0,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    blurMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), blurMat);
    blurMesh.position.z = FRAME_DEPTH / 2 + 0.008;
    blurMesh.visible = false;
    group.add(blurMesh);

    lazyLoader.register(photoMesh, textureUrl, { blurMesh, roomIndex });
  }

  // Warm ivory museum mat
  const matW = w + MAT_WIDTH * 2;
  const matH = h + MAT_WIDTH * 2;
  const matMat = new THREE.MeshStandardMaterial({ color: 0xf8f3ea, roughness: 0.92 });
  const matMesh = new THREE.Mesh(new THREE.PlaneGeometry(matW, matH), matMat);
  matMesh.position.z = FRAME_DEPTH / 2 + 0.001;
  group.add(matMesh);

  const goldMat = mats
    ? mats.goldMat
    : new THREE.MeshStandardMaterial({ color: 0xc9a54e, metalness: 0.88, roughness: 0.28 });

  const frameMat = mats
    ? mats.walnutMat
    : new THREE.MeshStandardMaterial({ color: 0x3a2719, roughness: 0.48, metalness: 0.06 });

  // Inner antique gold fillet border around the mat
  const lipD = FRAME_DEPTH + 0.012;
  const lipTop = new THREE.Mesh(new THREE.BoxGeometry(matW + GOLD_LIP * 2, GOLD_LIP, lipD), goldMat);
  lipTop.position.set(0, matH / 2 + GOLD_LIP / 2, 0);
  group.add(lipTop);

  const lipBot = lipTop.clone();
  lipBot.position.y = -(matH / 2 + GOLD_LIP / 2);
  group.add(lipBot);

  const lipLeft = new THREE.Mesh(new THREE.BoxGeometry(GOLD_LIP, matH, lipD), goldMat);
  lipLeft.position.set(-(matW / 2 + GOLD_LIP / 2), 0, 0);
  group.add(lipLeft);

  const lipRight = lipLeft.clone();
  lipRight.position.x = matW / 2 + GOLD_LIP / 2;
  group.add(lipRight);

  // Outer dark walnut molding
  const outerInnerW = matW + GOLD_LIP * 2;
  const outerInnerH = matH + GOLD_LIP * 2;
  const frameW = outerInnerW + FRAME_BORDER * 2;
  const frameH = outerInnerH + FRAME_BORDER * 2;

  const top = new THREE.Mesh(new THREE.BoxGeometry(frameW, FRAME_BORDER, FRAME_DEPTH), frameMat);
  top.position.set(0, outerInnerH / 2 + FRAME_BORDER / 2, 0);
  top.castShadow = true;
  group.add(top);

  const bottom = top.clone();
  bottom.position.y = -(outerInnerH / 2 + FRAME_BORDER / 2);
  group.add(bottom);

  const left = new THREE.Mesh(new THREE.BoxGeometry(FRAME_BORDER, outerInnerH, FRAME_DEPTH), frameMat);
  left.position.set(-(outerInnerW / 2 + FRAME_BORDER / 2), 0, 0);
  left.castShadow = true;
  group.add(left);

  const right = left.clone();
  right.position.x = outerInnerW / 2 + FRAME_BORDER / 2;
  group.add(right);

  // Outer delicate gold pinstripe trim
  const trimD = FRAME_DEPTH + 0.008;
  const trimT = 0.016;
  const trTop = new THREE.Mesh(new THREE.BoxGeometry(frameW + trimT, trimT, trimD), goldMat);
  trTop.position.set(0, frameH / 2, 0);
  group.add(trTop);

  const trBot = trTop.clone();
  trBot.position.y = -frameH / 2;
  group.add(trBot);

  // Back panel
  const backMat = new THREE.MeshStandardMaterial({ color: 0x1f1914 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(frameW, frameH), backMat);
  back.position.z = -FRAME_DEPTH / 2;
  back.rotation.y = Math.PI;
  group.add(back);

  // Brass picture light bar above frame
  if (includePictureLight && mats) {
    const picLight = createPictureLight(mats, Math.min(w * 0.65, 1.35));
    picLight.position.set(0, frameH / 2 + 0.24, -0.02);
    group.add(picLight);
  }

  // Subtle brass & enamel museum placard underneath frame (only when caption/year/age is present)
  if (photoMeta) {
    const title = (photoMeta.caption || '').trim();
    const metaLine = formatPhotoDateAge(photoMeta);
    if (title || metaLine) {
      const placard = createFramePlacard(mats, {
        title: title || metaLine,
        metaLine: title ? metaLine : '',
      });
      placard.position.set(0, -frameH / 2 - 0.24, 0.01);
      group.add(placard);
    }
  }

  group.userData.frameWidth = frameW;
  group.userData.frameHeight = frameH;
  if (photoMeta) group.userData.photoMeta = photoMeta;

  return group;
}

import * as THREE from 'three/webgpu';
import {
  pass,
  uniform,
  screenUV,
  length,
  smoothstep,
  mix,
  vec3,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export function createPostProcessing(renderer, scene, camera) {
  const postProcessing = new THREE.RenderPipeline(renderer);

  // Pass 1: HDR scene render
  const scenePass = pass(scene, camera);
  const sceneColor = scenePass.getTextureNode('output');

  // Pass 2: Selective Bloom (strength, radius, threshold)
  const bloomPass = bloom(sceneColor, 0.6, 0.4, 0.65);

  // Pass 3: Composite + Vignette + Red Hit Flash
  const hitFlash = uniform(0.0);

  const distFromCenter = length(screenUV.sub(0.5));
  const vignette = smoothstep(0.95, 0.35, distFromCenter);

  const combined = sceneColor.add(bloomPass);
  const vignetted = combined.mul(mix(0.65, 1.0, vignette));
  const finalColor = mix(vignetted, vec3(0.9, 0.1, 0.1), hitFlash.mul(0.45));

  postProcessing.outputNode = finalColor;

  let flashValue = 0;

  function triggerHitFlash() {
    flashValue = 1.0;
  }

  function update(dt) {
    if (flashValue > 0) {
      flashValue = Math.max(0, flashValue - dt * 3.0);
      hitFlash.value = flashValue;
    }
  }

  function render() {
    postProcessing.render();
  }

  return { triggerHitFlash, update, render };
}
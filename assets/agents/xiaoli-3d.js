import * as THREE from '../vendor/three/build/three.module.js';

export function createXiaoli3D(container, options = {}) {
  const { modelPath = new URL('../models/xiaoli_split.glb', import.meta.url).href, reducedMotion = false } = options;

  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.classList.add('xiaoli-3d-canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const w = container.clientWidth || 300;
  const h = container.clientHeight || 400;

  const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
  camera.position.set(0, 1.2, 3.5);
  camera.lookAt(0, 0.8, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const dirLight = new THREE.DirectionalLight(0xfff4e0, 0.8);
  dirLight.position.set(2, 4, 3);
  scene.add(dirLight);

  const modelGroup = new THREE.Group();
  scene.add(modelGroup);

  let rafId = 0;
  let disposed = false;

  function resize() {
    if (!container || disposed) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (!cw || !ch) return;
    renderer.setSize(cw, ch, false);
    camera.aspect = cw / ch;
    camera.updateProjectionMatrix();
  }

  resize();

  const resizeObserver = ('ResizeObserver' in window)
    ? new ResizeObserver(resize)
    : null;
  if (resizeObserver) resizeObserver.observe(container);
  window.addEventListener('resize', resize);

  function applyShadowFlags(obj) {
    obj.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
  }

  function centerAndScale(gltfScene) {
    const box = new THREE.Box3().setFromObject(gltfScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetHeight = 2;
    const scale = targetHeight / size.y;
    gltfScene.scale.setScalar(scale);
    const box2 = new THREE.Box3().setFromObject(gltfScene);
    const center2 = new THREE.Vector3();
    box2.getCenter(center2);
    gltfScene.position.x -= center.x;
    gltfScene.position.z -= center.z;
    gltfScene.position.y -= box.min.y;
  }

  function addFallbackModel() {
    const geo = new THREE.CapsuleGeometry(0.4, 1.2, 8, 16);
    const mat = new THREE.MeshStandardMaterial({ color: 0xf5f0e8, roughness: 0.7 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.y = 0;
    modelGroup.add(mesh);
  }

  async function loadModel() {
    let GLTFLoader;
    try {
      const mod = await import('../vendor/three/examples/jsm/loaders/GLTFLoader.js');
      GLTFLoader = mod.GLTFLoader;
    } catch (e) {
      console.warn('[xiaoli-3d] GLTFLoader 动态导入失败，回退占位:', e.message);
      addFallbackModel();
      if (reducedMotion) renderer.render(scene, camera);
      return;
    }

    const loader = new GLTFLoader();

    // 尝试加载 meshopt 解码器，支持压缩的 GLB
    try {
      const meshoptMod = await import('../vendor/three/examples/jsm/libs/meshopt_decoder.module.js');
      loader.setMeshoptDecoder(meshoptMod.MeshoptDecoder);
    } catch {
      // meshopt 不存在，GLB 若无压缩则仍可加载
    }

    loader.load(
      modelPath,
      (gltf) => {
        const gltfScene = gltf.scene || gltf.scenes?.[0];
        if (!gltfScene) {
          console.warn('[xiaoli-3d] GLB 场景为空，回退占位');
          addFallbackModel();
        } else {
          applyShadowFlags(gltfScene);
          centerAndScale(gltfScene);
          modelGroup.add(gltfScene);
        }
        if (reducedMotion) renderer.render(scene, camera);
      },
      undefined,
      (error) => {
        console.warn('[xiaoli-3d] GLB 加载失败，已回退到占位几何体:', error.message);
        addFallbackModel();
        if (reducedMotion) renderer.render(scene, camera);
      }
    );
  }

  loadModel();

  const clock = new THREE.Clock();

  function tick() {
    if (disposed) return;
    const time = clock.getElapsedTime();
    modelGroup.position.y = Math.sin(time * 1.5) * 0.05;
    modelGroup.rotation.y += 0.002;
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  }

  if (reducedMotion) {
    renderer.render(scene, camera);
  } else {
    rafId = requestAnimationFrame(tick);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    if (resizeObserver) resizeObserver.disconnect();

    scene.traverse((node) => {
      if (node.isMesh) {
        if (node.geometry) node.geometry.dispose();
        if (Array.isArray(node.material)) {
          node.material.forEach((m) => m.dispose());
        } else if (node.material) {
          node.material.dispose();
        }
      }
    });

    renderer.dispose();
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }

  return dispose;
}

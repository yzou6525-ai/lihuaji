/**
 * libao-pet.js —— 全局悬浮灵宠（梨宝）
 *
 * 挂在所有页面右下角的轻量 Three.js 悬浮灵宠。
 * - 自注入：DOMContentLoaded 后自动执行
 * - 也可手动调用 mountLibaoPet(options)
 * - dispose: unmountLibaoPet()
 *
 * 约定：纯静态站，无 npm 依赖，ES module 语法。
 */

import * as THREE from '../vendor/three/build/three.module.js';

// ---------------------------------------------------------------------------
// 模块级闭包状态，防止全局污染，支持重复挂载检测
// ---------------------------------------------------------------------------
const _STATE = {
  mounted: false,
  container: null,
  canvas: null,
  bubble: null,

  renderer: null,
  scene: null,
  camera: null,
  mesh: null,       // 当前显示的模型（球体或 GLB）
  targetScale: 1,   // lerp 目标

  rafId: 0,
  state: 'idle',    // idle | hover | expanded

  reducedMotion: false,
  isMobile: false,

  // 事件引用，方便卸载
  _onMatchMediaChange: null,
  _onPointerDownGlobal: null,
  _onKeyEsc: null,
  _onResize: null,
  _onResizeObserver: null,
};

// 默认导航项
const DEFAULT_NAV_LINKS = [
  { icon: '🏠', label: '首页',    href: '#home' },
  { icon: '📖', label: 'AR 教程', href: '#ar' },
  { icon: '🎨', label: '配色档案馆', href: '#palette' },
  { icon: '🎮', label: '游戏',    href: '#game' },
  { icon: '📚', label: '知识库',  href: '#guide' },
];

// ---------------------------------------------------------------------------
// 内部工具
// ---------------------------------------------------------------------------
function isPointerInsidePet(target) {
  if (!_STATE.container || !(target instanceof Node)) return false;
  return _STATE.container.contains(target);
}

function computeContainerSize() {
  // 桌面 140x140，移动 90x90
  return _STATE.isMobile ? 90 : 140;
}

function computeBottomOffset() {
  // 确保不遮挡 #bottom-nav
  const nav = document.getElementById('bottom-nav');
  if (nav) {
    const rect = nav.getBoundingClientRect();
    return Math.max(12, window.innerHeight - rect.top + 8);
  }
  return 12;
}

function loadAgentsCss() {
  // 动态插入 style，用 import.meta.url 解析 agents.css 相对路径
  if (document.getElementById('libao-pet-style')) return;
  const style = document.createElement('link');
  style.id = 'libao-pet-style';
  style.rel = 'stylesheet';
  // libao-pet.js 位于 assets/agents/，agents.css 也在同目录
  const url = new URL('./agents.css', import.meta.url).href;
  style.href = url;
  document.head.appendChild(style);
}

function createContainer() {
  const container = document.createElement('div');
  container.id = 'libao-pet-container';
  container.className = 'libao-pet';

  const canvas = document.createElement('canvas');
  canvas.className = 'libao-pet-canvas';

  const bubble = document.createElement('div');
  bubble.className = 'libao-pet-bubble';
  bubble.hidden = true;

  container.appendChild(canvas);
  container.appendChild(bubble);
  document.body.appendChild(container);

  _STATE.container = container;
  _STATE.canvas = canvas;
  _STATE.bubble = bubble;
}

function applyContainerStyle() {
  if (!_STATE.container) return;
  const size = computeContainerSize();
  _STATE.container.style.width = size + 'px';
  _STATE.container.style.height = size + 'px';
  _STATE.container.style.bottom = computeBottomOffset() + 'px';
}

function buildBubbleContent(navLinks) {
  const bubble = _STATE.bubble;
  if (!bubble) return;
  bubble.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'libao-pet-bubble-header';
  header.innerHTML = `
    <div class="libao-pet-bubble-title">梨宝 · 梨花季灵宠</div>
    <button class="libao-pet-bubble-close" aria-label="关闭" title="关闭">✕</button>
  `;

  const body = document.createElement('div');
  body.className = 'libao-pet-bubble-body';
  body.textContent = '嗨～欢迎回到梨花季！去看看你喜欢的？';

  const nav = document.createElement('nav');
  nav.className = 'libao-pet-bubble-nav';

  const links = navLinks && navLinks.length ? navLinks : DEFAULT_NAV_LINKS;
  for (const item of links) {
    const a = document.createElement('a');
    a.className = 'libao-pet-bubble-link';
    a.href = item.href;
    a.innerHTML = `<span class="libao-pet-bubble-icon">${item.icon || ''}</span><span>${item.label}</span>`;
    a.addEventListener('click', () => closeBubble());
    nav.appendChild(a);
  }

  bubble.appendChild(header);
  bubble.appendChild(body);
  bubble.appendChild(nav);

  // 关闭按钮
  const closeBtn = header.querySelector('.libao-pet-bubble-close');
  closeBtn && closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeBubble();
  });
}

function openBubble() {
  if (!_STATE.bubble) return;
  _STATE.bubble.hidden = false;
  _STATE.state = 'expanded';
  _STATE.targetScale = 1.0; // expanded 时模型恢复原始大小
}

function closeBubble() {
  if (!_STATE.bubble) return;
  _STATE.bubble.hidden = true;
  _STATE.state = 'idle';
  _STATE.targetScale = 1.0;
}

// ---------------------------------------------------------------------------
// Three.js 场景
// ---------------------------------------------------------------------------
function createScene() {
  const container = _STATE.container;
  const canvas = _STATE.canvas;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    premultipliedAlpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
  camera.position.set(0, 0, 1.8);

  const ambient = new THREE.AmbientLight(0xffffff, 0.8);
  scene.add(ambient);

  const point = new THREE.PointLight(0xbde5c0, 0.6, 0);
  point.position.set(1, 2, 2);
  scene.add(point);

  // 占位模型：球体
  const geometry = new THREE.SphereGeometry(0.5, 32, 32);
  const material = new THREE.MeshStandardMaterial({
    color: 0xbde5c0,
    roughness: 0.4,
    metalness: 0.1,
  });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  _STATE.renderer = renderer;
  _STATE.scene = scene;
  _STATE.camera = camera;
  _STATE.mesh = mesh;

  // 尝试加载 GLB，失败则使用占位球体
  tryLoadGLTF();
}

function tryLoadGLTF() {
  // 动态导入 GLTFLoader，避免静态路径问题
  import('../vendor/three/examples/jsm/loaders/GLTFLoader.js')
    .then(async (module) => {
      const { GLTFLoader } = module;
      const loader = new GLTFLoader();
      // 尝试加载 meshopt 解码器，支持压缩的 GLB
      try {
        const meshoptMod = await import('../vendor/three/examples/jsm/libs/meshopt_decoder.module.js');
        loader.setMeshoptDecoder(meshoptMod.MeshoptDecoder);
      } catch {
        // meshopt 不存在则跳过
      }
      // 加载合并体 xiaoli.glb，运行时用 clipping plane 切出梨宝部分（下半部）
      const url = new URL('../models/xiaoli.glb', import.meta.url).href;
      loader.load(
        url,
        (gltf) => {
          // 移除占位球体
          if (_STATE.mesh && _STATE.scene) {
            _STATE.scene.remove(_STATE.mesh);
            disposeObject(_STATE.mesh);
          }
          const model = gltf.scene;

          // 先拿原始 bbox 用来算 clipping plane
          const origBox = new THREE.Box3().setFromObject(model);
          const origSize = new THREE.Vector3();
          origBox.getSize(origSize);
          const origMinY = origBox.min.y;
          const origMaxY = origBox.max.y;

          // 归一化尺寸 + 居中
          const maxDim = Math.max(origSize.x, origSize.y, origSize.z) || 1;
          const scale = 1.0 / maxDim;
          model.scale.setScalar(scale);
          const center = new THREE.Vector3();
          origBox.getCenter(center);
          model.position.sub(center.clone().multiplyScalar(scale));

          // 切出梨宝 = 保留切面以下（原始切面 Y = 0.05，位于 [-0.49, +0.49] 相对位置 0.551）
          const cutFrac = (0.05 - origMinY) / (origMaxY - origMinY);
          const newBox = new THREE.Box3().setFromObject(model);
          const newSize = new THREE.Vector3();
          newBox.getSize(newSize);
          const finalCutY = newBox.min.y + cutFrac * newSize.y;
          // normal 指向下方 → 保留 y < finalCutY 的部分
          const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0).normalize(), finalCutY);
          model.traverse((node) => {
            if (node.isMesh && node.material) {
              node.material = node.material.clone();
              node.material.clippingPlanes = [plane];
            }
          });

          _STATE.scene.add(model);
          _STATE.mesh = model;
        },
        undefined,
        (err) => {
          console.warn('[libao-pet] GLB 加载失败，降级为占位球体：', err);
        },
      );
    })
    .catch((err) => {
      console.warn('[libao-pet] GLTFLoader 导入失败，降级为占位球体：', err);
    });
}

function disposeObject(obj) {
  obj.traverse && obj.traverse((child) => {
    if (child.isMesh) {
      child.geometry && child.geometry.dispose();
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => m.dispose && m.dispose());
      }
    }
  });
}

function resizeRenderer() {
  const container = _STATE.container;
  const renderer = _STATE.renderer;
  const camera = _STATE.camera;
  if (!container || !renderer || !camera) return;

  const rect = container.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));

  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// 动画循环
// ---------------------------------------------------------------------------
let _startTime = 0;

function animate() {
  _STATE.rafId = 0;
  const renderer = _STATE.renderer;
  const scene = _STATE.scene;
  const camera = _STATE.camera;
  const mesh = _STATE.mesh;
  if (!renderer || !scene || !camera || !mesh) return;

  const now = performance.now() / 1000;
  if (!_startTime) _startTime = now;
  const t = now - _startTime;

  // --- 呼吸浮动 ---
  let breathAmp = 0.08;
  if (_STATE.state === 'hover') breathAmp = 0.04;
  if (_STATE.state === 'expanded') breathAmp = 0.02;
  mesh.position.y = Math.sin(t * 2) * breathAmp;

  // --- 自转（hover / expanded 时停止）---
  if (_STATE.state === 'idle') {
    mesh.rotation.y += 0.008;
  }

  // --- scale 平滑过渡 ---
  const curScale = mesh.scale.x;
  const desired = _STATE.targetScale;
  const next = curScale + (desired - curScale) * 0.15;
  mesh.scale.setScalar(next);

  renderer.render(scene, camera);

  if (!_STATE.reducedMotion) {
    _STATE.rafId = requestAnimationFrame(animate);
  }
}

function renderOnce() {
  const renderer = _STATE.renderer;
  const scene = _STATE.scene;
  const camera = _STATE.camera;
  if (renderer && scene && camera) {
    renderer.render(scene, camera);
  }
}

// ---------------------------------------------------------------------------
// 交互绑定
// ---------------------------------------------------------------------------
function bindInteractions() {
  const container = _STATE.container;
  if (!container) return;

  const isTouch = window.matchMedia('(pointer: coarse)').matches;

  // hover / expanded 切换
  const enter = () => {
    if (_STATE.state === 'expanded') return;
    _STATE.state = 'hover';
    _STATE.targetScale = 1.1;
  };
  const leave = () => {
    if (_STATE.state === 'expanded') return;
    _STATE.state = 'idle';
    _STATE.targetScale = 1.0;
  };
  const toggleExpand = () => {
    if (_STATE.state === 'expanded') {
      closeBubble();
    } else {
      openBubble();
    }
  };

  container.addEventListener('mouseenter', enter);
  container.addEventListener('mouseleave', leave);
  container.addEventListener('click', toggleExpand);

  if (isTouch) {
    container.addEventListener('touchstart', enter, { passive: true });
    container.addEventListener('touchend', leave, { passive: true });
  }

  // 点击外部关闭
  _STATE._onPointerDownGlobal = (e) => {
    if (_STATE.state !== 'expanded') return;
    if (!isPointerInsidePet(e.target)) {
      closeBubble();
    }
  };
  document.addEventListener('pointerdown', _STATE._onPointerDownGlobal, true);

  // ESC 关闭
  _STATE._onKeyEsc = (e) => {
    if (e.key === 'Escape' && _STATE.state === 'expanded') closeBubble();
  };
  document.addEventListener('keydown', _STATE._onKeyEsc);

  // 响应式尺寸
  const mql = window.matchMedia('(max-width: 768px)');
  _STATE.isMobile = mql.matches;
  _STATE._onMatchMediaChange = (e) => {
    _STATE.isMobile = e.matches;
    applyContainerStyle();
    resizeRenderer();
  };
  if (mql.addEventListener) mql.addEventListener('change', _STATE._onMatchMediaChange);
  else mql.addListener && mql.addListener(_STATE._onMatchMediaChange);

  // 监听 reduced motion
  const mqlMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  _STATE.reducedMotion = mqlMotion.matches;
  if (mqlMotion.addEventListener) {
    mqlMotion.addEventListener('change', (e) => {
      _STATE.reducedMotion = e.matches;
      if (!_STATE.reducedMotion && !_STATE.rafId) _STATE.rafId = requestAnimationFrame(animate);
      else if (_STATE.reducedMotion && _STATE.rafId) {
        cancelAnimationFrame(_STATE.rafId);
        _STATE.rafId = 0;
        renderOnce();
      }
    });
  }

  // 窗口变化
  _STATE._onResize = () => {
    applyContainerStyle();
    resizeRenderer();
  };
  window.addEventListener('resize', _STATE._onResize);

  // ResizeObserver 读容器实际尺寸
  if (typeof ResizeObserver !== 'undefined') {
    _STATE._onResizeObserver = new ResizeObserver(() => {
      resizeRenderer();
    });
    _STATE._onResizeObserver.observe(container);
  }
}

function unbindInteractions() {
  if (_STATE._onPointerDownGlobal) {
    document.removeEventListener('pointerdown', _STATE._onPointerDownGlobal, true);
    _STATE._onPointerDownGlobal = null;
  }
  if (_STATE._onKeyEsc) {
    document.removeEventListener('keydown', _STATE._onKeyEsc);
    _STATE._onKeyEsc = null;
  }
  if (_STATE._onMatchMediaChange) {
    const mql = window.matchMedia('(max-width: 768px)');
    if (mql.removeEventListener) mql.removeEventListener('change', _STATE._onMatchMediaChange);
    else mql.removeListener && mql.removeListener(_STATE._onMatchMediaChange);
    _STATE._onMatchMediaChange = null;
  }
  if (_STATE._onResize) {
    window.removeEventListener('resize', _STATE._onResize);
    _STATE._onResize = null;
  }
  if (_STATE._onResizeObserver) {
    _STATE._onResizeObserver.disconnect();
    _STATE._onResizeObserver = null;
  }
}

// ---------------------------------------------------------------------------
// 公开 API
// ---------------------------------------------------------------------------

/**
 * 挂载梨宝灵宠。可重复调用（内部会检测已挂载）。
 * @param {{ navLinks?: Array<{icon:string,label:string,href:string}> }} [options]
 */
export function mountLibaoPet(options) {
  if (_STATE.mounted) return;
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const navLinks = (options && options.navLinks) || DEFAULT_NAV_LINKS;

  // 1) 动态注入 agents.css
  loadAgentsCss();

  // 2) 创建 DOM
  createContainer();
  applyContainerStyle();
  buildBubbleContent(navLinks);

  // 3) Three.js 场景
  createScene();
  // 延迟一帧让容器先布局
  requestAnimationFrame(() => {
    resizeRenderer();
    renderOnce();
  });

  // 4) 交互
  bindInteractions();

  // 5) 动画循环
  if (!_STATE.reducedMotion) {
    _STATE.rafId = requestAnimationFrame(animate);
  } else {
    renderOnce();
  }

  _STATE.mounted = true;
}

/**
 * 卸载梨宝灵宠：移除 DOM、RAF、渲染器，防止 SPA 路由重复注入。
 */
export function unmountLibaoPet() {
  if (!_STATE.mounted) return;

  if (_STATE.rafId) {
    cancelAnimationFrame(_STATE.rafId);
    _STATE.rafId = 0;
  }

  unbindInteractions();

  if (_STATE.mesh) {
    disposeObject(_STATE.mesh);
    if (_STATE.scene && _STATE.mesh.parent === _STATE.scene) {
      _STATE.scene.remove(_STATE.mesh);
    }
    _STATE.mesh = null;
  }

  if (_STATE.renderer) {
    _STATE.renderer.dispose();
    _STATE.renderer.forceContextLoss && _STATE.renderer.forceContextLoss();
    _STATE.renderer = null;
  }

  _STATE.scene = null;
  _STATE.camera = null;

  if (_STATE.container && _STATE.container.parentNode) {
    _STATE.container.parentNode.removeChild(_STATE.container);
  }
  _STATE.container = null;
  _STATE.canvas = null;
  _STATE.bubble = null;

  // 移除 style 标签（可选：如果其它 agents 也共用，则勿移除）
  // const style = document.getElementById('libao-pet-style');
  // if (style) style.remove();

  _STATE.mounted = false;
  _STATE.state = 'idle';
}

// ---------------------------------------------------------------------------
// 自注入：DOMContentLoaded 后自动挂载
// ---------------------------------------------------------------------------
function _autoMountIfReady() {
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountLibaoPet(), { once: true });
  } else {
    // 已经 ready，立即挂载
    mountLibaoPet();
  }
}

_autoMountIfReady();

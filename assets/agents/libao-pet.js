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
import { askLibao, WELCOME_MSG, speechRecognitionAvailable, createSpeechRecognizer, renderMarkdown } from './libao-knowledge.js';

// ---------------------------------------------------------------------------
// 模块级闭包状态，防止全局污染，支持重复挂载检测
// ---------------------------------------------------------------------------
const STORAGE_KEY = 'lihuaji-libao-chat-history';
const POSITION_KEY = 'lihuaji-libao-position';
const IDLE_MS = 15000;
const DRAG_THRESHOLD = 5;   // 位移小于 5px 仍算 click
const EDGE_MARGIN = 12;      // 吸附到边缘时的间距

const _STATE = {
  mounted: false,
  container: null,
  canvas: null,
  bubble: null,

  renderer: null,
  scene: null,
  camera: null,
  mesh: null,
  targetScale: 1,

  rafId: 0,
  state: 'idle',

  reducedMotion: false,
  isMobile: false,

  _onMatchMediaChange: null,
  _onPointerDownGlobal: null,
  _onKeyEsc: null,
  _onResize: null,
  _onResizeObserver: null,

  // 聊天面板状态
  chatHistory: [],   // [{role:'user'|'libao', text}]
  welcomeShown: false,
  recognizing: false,
  recognizer: null,

  // 拖拽相关
  dragState: null,   // { startX, startY, startRight, startBottom, moved, pointerId }
  savedRight: null,
  savedBottom: null,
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
  if (nav && nav.getClientRects().length && getComputedStyle(nav).visibility !== 'hidden') {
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

// ---------------------------------------------------------------------------
// 聊天面板 UI 构建
// ---------------------------------------------------------------------------
function buildBubbleContent() {
  const bubble = _STATE.bubble;
  if (!bubble) return;
  bubble.innerHTML = '';

  // 容器类名切换，配合 CSS 动画
  bubble.classList.add('libao-chat-bubble');

  // === Header ===
  const header = document.createElement('div');
  header.className = 'libao-chat-header';
  header.innerHTML = `
    <div class="libao-chat-title">🍐 梨宝 · 梨花季灵宠</div>
    <div class="libao-chat-header-actions">
      <button class="libao-chat-export" title="导出对话" aria-label="导出对话">📤</button>
      <button class="libao-chat-clear" title="清空对话" aria-label="清空对话">🧹</button>
      <button class="libao-chat-min" aria-label="最小化" title="最小化">—</button>
      <button class="libao-chat-close" aria-label="关闭" title="关闭">✕</button>
    </div>
    <div class="libao-chat-export-menu" hidden>
      <button class="libao-chat-export-item" data-format="clipboard">📋 复制到剪贴板</button>
      <button class="libao-chat-export-item" data-format="markdown">📄 下载 Markdown</button>
      <button class="libao-chat-export-item" data-format="json">💾 下载 JSON</button>
    </div>
  `;
  const closeBtn = header.querySelector('.libao-chat-close');
  closeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeBubble(); });
  const minBtn = header.querySelector('.libao-chat-min');
  minBtn.addEventListener('click', (e) => { e.stopPropagation(); minimizeBubble(); });
  const clearBtn = header.querySelector('.libao-chat-clear');
  clearBtn.addEventListener('click', () => {
    clearHistory();
    renderHistory();
    // 重新显示欢迎语（带 suggest 标签）
    appendLibaoMsg(WELCOME_MSG, true);
    _STATE.welcomeShown = true;
  });
  // 导出菜单
  const exportBtn = header.querySelector('.libao-chat-export');
  const exportMenu = header.querySelector('.libao-chat-export-menu');
  exportBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = exportMenu.hidden;
    // 关闭其他（点击外部自动关由 document handler 负责）
    if (open) {
      exportMenu.hidden = false;
      requestAnimationFrame(() => exportMenu.classList.add('is-open'));
    } else {
      exportMenu.hidden = true;
      exportMenu.classList.remove('is-open');
    }
  });
  exportMenu.addEventListener('click', (e) => e.stopPropagation());
  exportMenu.querySelectorAll('.libao-chat-export-item').forEach((item) => {
    item.addEventListener('click', () => {
      const fmt = item.dataset.format;
      doExport(fmt);
      exportMenu.hidden = true;
      exportMenu.classList.remove('is-open');
    });
  });
  bubble.appendChild(header);

  // === 消息流 ===
  const messages = document.createElement('div');
  messages.className = 'libao-chat-messages';
  messages.id = 'libao-chat-messages';
  bubble.appendChild(messages);

  // === 输入区 ===
  const inputWrap = document.createElement('div');
  inputWrap.className = 'libao-chat-input-wrap';

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'libao-chat-input';
  input.placeholder = '问问梨宝…（回车发送）';
  input.setAttribute('aria-label', '输入问题');
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleUserSend(input.value);
      input.value = '';
    }
  });
  input.addEventListener('input', resetIdle);
  input.addEventListener('focus', resetIdle);

  // 语音按钮
  const micBtn = document.createElement('button');
  micBtn.className = 'libao-chat-mic';
  micBtn.type = 'button';
  micBtn.title = '语音输入';
  micBtn.setAttribute('aria-label', '语音输入');
  const micAvailable = speechRecognitionAvailable();
  if (micAvailable) {
    micBtn.innerHTML = '🎤';
    micBtn.addEventListener('click', () => toggleVoice(micBtn, input));
  } else {
    micBtn.innerHTML = '🔇';
    micBtn.title = '当前浏览器不支持语音输入';
    micBtn.disabled = true;
  }

  // 发送按钮
  const sendBtn = document.createElement('button');
  sendBtn.className = 'libao-chat-send';
  sendBtn.type = 'button';
  sendBtn.textContent = '发送';
  sendBtn.addEventListener('click', () => {
    handleUserSend(input.value);
    input.value = '';
    input.focus();
  });

  inputWrap.appendChild(input);
  inputWrap.appendChild(micBtn);
  inputWrap.appendChild(sendBtn);
  bubble.appendChild(inputWrap);

  // 保存引用
  _STATE.chatMessagesEl = messages;
  _STATE.chatInputEl = input;

  // 从 localStorage 恢复历史；否则首次欢迎
  _STATE.chatHistory = loadHistory();
  if (_STATE.chatHistory.length > 0) {
    renderHistory();
    _STATE.welcomeShown = true;
  } else {
    appendLibaoMsg(WELCOME_MSG, true);
    _STATE.welcomeShown = true;
  }
}

function renderHistory() {
  const el = _STATE.chatMessagesEl;
  if (!el) return;
  el.innerHTML = '';
  for (const m of _STATE.chatHistory) {
    appendMsgBubble(m.role, m.text, false);
  }
  scrollChatToBottom();
}

function appendUserMsg(text) {
  const t = (text || '').trim();
  if (!t) return;
  _STATE.chatHistory.push({ role: 'user', text: t });
  appendMsgBubble('user', t);
  saveHistory();
  resetIdle();
  // 打字指示器
  appendTypingIndicator();
  const delay = 500 + Math.random() * 600;
  setTimeout(() => {
    removeTypingIndicator();
    const result = askLibao(t);
    _STATE.chatHistory.push({ role: 'libao', text: result.answer });
    saveHistory();
    // 面板开着就直接显示；关着就显示红点
    if (_STATE.state === 'expanded') {
      appendMsgBubble('libao', result.answer);
    } else {
      showUnreadDot(1);
    }
    resetIdle();
  }, delay);
}

function appendLibaoMsg(markdown, isWelcome = false) {
  _STATE.chatHistory.push({ role: 'libao', text: markdown });
  saveHistory();
  appendMsgBubble('libao', markdown, true, isWelcome);
}

function appendMsgBubble(role, content, doScroll = true, isWelcome = false) {
  const el = _STATE.chatMessagesEl;
  if (!el) return;
  const wrap = document.createElement('div');
  wrap.className = 'libao-chat-msg libao-chat-msg-' + role;
  const bubble = document.createElement('div');
  bubble.className = 'libao-chat-bubble-' + role;
  if (role === 'libao') {
    // Markdown → HTML
    bubble.innerHTML = renderMarkdown(content);
    // 欢迎语末尾追加可点击的 suggest 标签
    if (isWelcome) {
      const suggestContainer = document.createElement('div');
      suggestContainer.className = 'libao-welcome-suggest-wrap';
      [
        '怎么生成绣稿？',
        'AR 怎么玩？',
        '你是谁？',
      ].forEach((txt) => {
        const s = document.createElement('span');
        s.className = 'libao-welcome-suggest';
        s.textContent = txt;
        s.addEventListener('click', () => {
          handleUserSend(txt);
          _STATE.chatInputEl && _STATE.chatInputEl.focus();
        });
        suggestContainer.appendChild(s);
      });
      bubble.appendChild(suggestContainer);
    }
  } else {
    bubble.textContent = content;
  }
  // 绑定站内链接 → 关闭后跳转
  bubble.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (href && href.startsWith('#')) {
        e.preventDefault();
        closeBubble();
        setTimeout(() => { location.hash = href.slice(1); }, 200);
      }
    });
  });
  wrap.appendChild(bubble);
  el.appendChild(wrap);
  if (doScroll) scrollChatToBottom();
}

function scrollChatToBottom() {
  const el = _STATE.chatMessagesEl;
  if (el) el.scrollTop = el.scrollHeight;
}

// ---------------------------------------------------------------------------
// localStorage 持久化
// ---------------------------------------------------------------------------
function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function saveHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(_STATE.chatHistory.slice(-50)));
  } catch {}
}

function clearHistory() {
  _STATE.chatHistory = [];
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
}

// ---------------------------------------------------------------------------
// 位置持久化（拖拽后记住用户偏好的停靠位置）
// ---------------------------------------------------------------------------
function loadPosition() {
  try {
    const raw = localStorage.getItem(POSITION_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p.right === 'number' && typeof p.bottom === 'number') return p;
    return null;
  } catch { return null; }
}

function savePosition(right, bottom) {
  try {
    localStorage.setItem(POSITION_KEY, JSON.stringify({ right, bottom }));
  } catch {}
}

function applyPosition() {
  const container = _STATE.container;
  if (!container) return;
  const saved = loadPosition();
  if (saved) {
    container.style.right = Math.max(8, Math.min(saved.right, innerWidth - computeContainerSize() - 8)) + 'px';
    container.style.bottom = Math.max(computeBottomOffset(), Math.min(saved.bottom, innerHeight - computeContainerSize() - 8)) + 'px';
    _STATE.savedRight = saved.right;
    _STATE.savedBottom = saved.bottom;
  } else {
    applyContainerStyle();
  }
}

// ---------------------------------------------------------------------------
// 拖拽停靠：按住梨宝拖到任意位置，自动吸附左/右边缘
// 仅在面板未展开时激活（展开时期望是点击交互）
// ---------------------------------------------------------------------------
function initDrag() {
  const container = _STATE.container;
  if (!container) return;

  let moved = false;

  const onPointerDown = (e) => {
    // 面板展开时不进入拖拽模式
    if (_STATE.state === 'expanded') return;
    // 排除 bubble 区域（用户可能在面板上操作）
    if (_STATE.bubble && _STATE.bubble.contains(e.target)) return;
    // 排除红点（避免红点按钮也能被拖）
    if (_STATE.dotEl && _STATE.dotEl.contains(e.target)) return;

    const rect = container.getBoundingClientRect();
    _STATE.dragState = {
      startX: e.clientX,
      startY: e.clientY,
      startRight: rect.right,  // 视口右侧距离 container 右缘
      startBottom: window.innerHeight - rect.bottom, // container 底缘距视口底
      pointerId: e.pointerId,
    };
    moved = false;
    try { container.setPointerCapture?.(e.pointerId); } catch {}
    // 拖拽时隐藏面板（如果刚好展开的话）
    if (_STATE.bubble && !_STATE.bubble.hidden) {
      _STATE.bubble.hidden = true;
    }
    e.preventDefault();
  };

  const onPointerMove = (e) => {
    const d = _STATE.dragState;
    if (!d || d.pointerId !== e.pointerId) return;

    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;

    if (!moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      moved = true;
      container.classList.add('is-dragging');
      // 拖动过程中移除 transform 过渡，防止卡顿
      container.style.transition = 'none';
    }

    if (moved) {
      // 新的 right / bottom 值
      const newRight = d.startRight - dx;
      const newBottom = d.startBottom + dy;

      // 限制 bottom 在视口范围内
      const h = container.offsetHeight;
      const maxBottom = window.innerHeight - h - EDGE_MARGIN;
      const clampBottom = Math.max(EDGE_MARGIN, Math.min(newBottom, maxBottom));

      container.style.right = newRight + 'px';
      container.style.bottom = clampBottom + 'px';
    }
    e.preventDefault();
  };

  const onPointerUp = (e) => {
    const d = _STATE.dragState;
    if (!d || d.pointerId !== e.pointerId) {
      // 如果 pointerId 不匹配（可能是浏览器行为），但仍关闭 dragState
      if (d && d.pointerId !== e.pointerId) _STATE.dragState = null;
      return;
    }
    _STATE.dragState = null;
    try { container.releasePointerCapture?.(e.pointerId); } catch {}
    container.classList.remove('is-dragging');
    container.style.transition = '';

    if (moved) {
      // 吸附到最近的边缘（左或右）
      const rect = container.getBoundingClientRect();
      const size = container.offsetWidth;
      const centerX = rect.left + size / 2;

      let finalRight;
      if (centerX < window.innerWidth / 2) {
        // 吸附到左边缘
        finalRight = window.innerWidth - size - EDGE_MARGIN;
      } else {
        // 吸附到右边缘
        finalRight = EDGE_MARGIN;
      }
      const finalBottom = parseFloat(container.style.bottom || EDGE_MARGIN);

      container.style.transition = 'right 0.25s ease, bottom 0.25s ease';
      container.style.right = finalRight + 'px';
      container.style.bottom = finalBottom + 'px';

      savePosition(finalRight, finalBottom);
      _STATE.savedRight = finalRight;
      _STATE.savedBottom = finalBottom;

      // 过渡结束后恢复正常 transition
      setTimeout(() => {
        container.style.transition = '';
      }, 260);

      // 移动后不要触发 click
      e.stopImmediatePropagation();
      e.preventDefault();
    } else {
      // 没移动 → 算普通点击 → toggleExpand
      if (_STATE.state === 'expanded') closeBubble();
      else openBubble();
    }
  };

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointercancel', onPointerUp);

  _STATE._dragCleanup = () => {
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerup', onPointerUp);
    container.removeEventListener('pointercancel', onPointerUp);
  };
}

// ---------------------------------------------------------------------------
// 闲置检测：15 秒无交互自动收起面板
// ---------------------------------------------------------------------------
function resetIdle() {
  clearTimeout(_STATE.idleTimer);
  if (_STATE.state === 'expanded') {
    _STATE.idleTimer = setTimeout(() => {
      // 空闲收起，但不清除对话历史
      closeBubble();
    }, IDLE_MS);
  }
}

// ---------------------------------------------------------------------------
// 未读红点
// ---------------------------------------------------------------------------
function ensureUnreadDot() {
  if (!_STATE.container) return;
  if (!_STATE.dotEl) {
    const dot = document.createElement('div');
    dot.className = 'libao-pet-dot';
    dot.setAttribute('aria-hidden', 'true');
    _STATE.container.appendChild(dot);
    _STATE.dotEl = dot;
  }
}

function showUnreadDot(count = 1) {
  ensureUnreadDot();
  _STATE.unreadCount += count;
  if (_STATE.dotEl) {
    _STATE.dotEl.textContent = _STATE.unreadCount > 9 ? '9+' : String(_STATE.unreadCount);
    _STATE.dotEl.classList.add('is-visible');
  }
}

function clearUnreadDot() {
  _STATE.unreadCount = 0;
  if (_STATE.dotEl) {
    _STATE.dotEl.classList.remove('is-visible');
    _STATE.dotEl.textContent = '';
  }
}

// ---------------------------------------------------------------------------
// 打字动画（三个跳动圆点）
// ---------------------------------------------------------------------------
function appendTypingIndicator() {
  const el = _STATE.chatMessagesEl;
  if (!el) return null;
  const wrap = document.createElement('div');
  wrap.className = 'libao-chat-msg libao-chat-msg-libao';
  wrap.setAttribute('data-typing', '1');
  const bubble = document.createElement('div');
  bubble.className = 'libao-chat-bubble-libao libao-typing';
  bubble.innerHTML = `<span></span><span></span><span></span>`;
  wrap.appendChild(bubble);
  el.appendChild(wrap);
  scrollChatToBottom();
  _STATE.typingEl = wrap;
  return wrap;
}

function removeTypingIndicator() {
  if (_STATE.typingEl && _STATE.typingEl.parentNode) {
    _STATE.typingEl.parentNode.removeChild(_STATE.typingEl);
  }
  _STATE.typingEl = null;
}

function handleUserSend(val) {
  appendUserMsg(val);
}

// ---------------------------------------------------------------------------
// 语音识别
// ---------------------------------------------------------------------------
function toggleVoice(micBtn, inputEl) {
  if (_STATE.recognizing) {
    stopVoice();
    micBtn.classList.remove('recording');
    micBtn.innerHTML = '🎤';
    return;
  }
  const rec = createSpeechRecognizer({
    onStart: () => {
      _STATE.recognizing = true;
      micBtn.classList.add('recording');
      micBtn.innerHTML = '⏺️';
      appendMsgBubble('user', '🎙️ 正在听你说…');
    },
    onResult: (text) => {
      if (text && text.trim()) {
        inputEl.value = text.trim();
      }
    },
    onEnd: () => {
      _STATE.recognizing = false;
      micBtn.classList.remove('recording');
      micBtn.innerHTML = '🎤';
      // 如果识别到了内容，自动发送
      const t = (inputEl.value || '').trim();
      if (t) {
        handleUserSend(t);
        inputEl.value = '';
      }
    },
    onError: (e) => {
      _STATE.recognizing = false;
      micBtn.classList.remove('recording');
      micBtn.innerHTML = '🎤';
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        appendLibaoMsg('麦克风权限被拒绝了 😢 在浏览器地址栏左边那个锁图标里允许一下就行。');
      }
    },
  });
  if (!rec) return;
  _STATE.recognizer = rec;
  try { rec.start(); } catch { /* already started */ }
}

function stopVoice() {
  if (_STATE.recognizer) {
    try { _STATE.recognizer.stop(); } catch {}
    _STATE.recognizer = null;
  }
  _STATE.recognizing = false;
}

// ---------------------------------------------------------------------------
// open / close 面板
// ---------------------------------------------------------------------------
function openBubble() {
  if (!_STATE.bubble) return;
  _STATE.bubble.hidden = false;
  _STATE.bubble.classList.add('is-expanded');
  _STATE.state = 'expanded';
  _STATE.targetScale = 1.0;
  clearUnreadDot();
  // 首次打开自动聚焦输入框
  requestAnimationFrame(() => {
    _STATE.chatInputEl && _STATE.chatInputEl.focus();
  });
  resetIdle();
}

function closeBubble() {
  if (!_STATE.bubble) return;
  _STATE.bubble.hidden = true;
  _STATE.bubble.classList.remove('is-expanded');
  _STATE.state = 'idle';
  _STATE.targetScale = 1.0;
  stopVoice();
  clearTimeout(_STATE.idleTimer);
}

// ---------------------------------------------------------------------------
// 最小化：收起面板但保留对话上下文，和 closeBubble 行为完全一样
// 用户再次点梨宝 → 面板重新展开，历史通过 renderHistory() 恢复
// 和 closeBubble 的区别：closeBubble 表示用户"关掉了"，
// minimize 表示用户"暂时收起来等会儿再看"——
// 两者底层动作一致（对话历史存 localStorage），
// 但 minimize 可以做一个视觉上更小的收缩动画（可选，留作 CSS）
// ---------------------------------------------------------------------------
function minimizeBubble() {
  if (!_STATE.bubble) return;
  _STATE.bubble.classList.add('is-minimizing');
  // 动画结束后收起
  setTimeout(() => {
    closeBubble();
    _STATE.bubble?.classList.remove('is-minimizing');
  }, 200);
}

// ---------------------------------------------------------------------------
// 对话导出 / 分享
// ---------------------------------------------------------------------------
function doExport(format) {
  const history = _STATE.chatHistory;
  if (!history || history.length === 0) {
    showToast('还没有对话内容呢～');
    return;
  }

  const timestamp = new Date().toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });

  if (format === 'clipboard') {
    const text = history
      .map((m) => `${m.role === 'user' ? '👤 你' : '🍐 梨宝'}：${stripHtml(m.text)}`)
      .join('\n\n');
    const full = `🍐 梨宝对话记录\n⏰ ${timestamp}\n\n${text}\n`;
    copyToClipboard(full).then(() => showToast('已复制到剪贴板 ✅')).catch(() => showToast('复制失败 😢'));
    return;
  }

  if (format === 'markdown') {
    const mdLines = [`# 🍐 梨宝对话记录`, ``, `*导出时间：${timestamp}*`, ``];
    for (const m of history) {
      const label = m.role === 'user' ? '👤 **你**' : '🍐 **梨宝**';
      const body = stripHtml(m.text).trim();
      mdLines.push(`${label}  \n${body}`);
      mdLines.push('');
    }
    downloadBlob(mdLines.join('\n'), 'text/markdown;charset=utf-8', `梨宝对话_${safeFilename()}.md`);
    showToast('已下载 Markdown 📄');
    return;
  }

  if (format === 'json') {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: '梨花季·译绣',
      messages: history.map((m) => ({ role: m.role, text: stripHtml(m.text) })),
    };
    downloadBlob(JSON.stringify(payload, null, 2), 'application/json;charset=utf-8', `梨宝对话_${safeFilename()}.json`);
    showToast('已下载 JSON 💾');
    return;
  }
}

function stripHtml(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent || '';
}

function safeFilename() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
}

function downloadBlob(text, type, filename) {
  try {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    showToast('下载失败 😢');
  }
}

async function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
  } else {
    // fallback（老浏览器）
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

// ---------------------------------------------------------------------------
// 轻量 Toast（操作反馈，自动消失）
// ---------------------------------------------------------------------------
let _toastTimer = 0;
function showToast(msg) {
  let toast = document.querySelector('.libao-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'libao-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('is-visible');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 1800);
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

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
  camera.position.set(0, 0, 1.8);

  const ambient = new THREE.AmbientLight(0xffffff, 1.2);
  scene.add(ambient);

  const point = new THREE.PointLight(0x9ee5c0, 1.0, 0);
  point.position.set(1, 2, 2);
  scene.add(point);

  // 占位模型：球体（和 CSS 主色一致的鲜竹绿）
  const geometry = new THREE.SphereGeometry(0.5, 32, 32);
  const material = new THREE.MeshStandardMaterial({
    color: 0x8EAF9E,
    roughness: 0.35,
    metalness: 0.05,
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
      const url = new URL('../models/libao.glb', import.meta.url).href;
      loader.load(
        url,
        (gltf) => {
          // 移除占位球体
          if (_STATE.mesh && _STATE.scene) {
            _STATE.scene.remove(_STATE.mesh);
            disposeObject(_STATE.mesh);
          }
          const model = gltf.scene;
          // 大致归一化尺寸 + 居中
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          box.getSize(size);
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const scale = 1.0 / maxDim;
          model.scale.setScalar(scale);
          const center = new THREE.Vector3();
          box.getCenter(center);
          model.position.sub(center.clone().multiplyScalar(scale));
          const group = new THREE.Group();
          group.add(model);
          _STATE.scene.add(group);
          _STATE.mesh = group;
          _STATE.container.dataset.modelLoaded = 'true';
          renderOnce();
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

  // hover / expanded 切换（仅视觉效果，拖拽中不影响）
  const enter = () => {
    if (_STATE.state === 'expanded' || _STATE.dragState) return;
    _STATE.state = 'hover';
    _STATE.targetScale = 1.1;
  };
  const leave = () => {
    if (_STATE.state === 'expanded' || _STATE.dragState) return;
    _STATE.state = 'idle';
    _STATE.targetScale = 1.0;
  };

  container.addEventListener('mouseenter', enter);
  container.addEventListener('mouseleave', leave);

  // 点击/拖拽统一由 initDrag 的 pointer events 处理
  // （位移 < 5px 算 click → toggleExpand，位移 >= 5px 算 drag → 吸附边缘）

  // 点击外部关闭
  _STATE._onPointerDownGlobal = (e) => {
    // 顺便关闭导出菜单
    const menu = _STATE.bubble?.querySelector('.libao-chat-export-menu.is-open');
    if (menu && !menu.contains(e.target) && !_STATE.bubble?.querySelector('.libao-chat-export')?.contains(e.target)) {
      menu.hidden = true;
      menu.classList.remove('is-open');
    }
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
  // navLinks 暂时保留兼容，但聊天面板不再用它

  // 1) 动态注入 agents.css
  loadAgentsCss();

  // 2) 创建 DOM
  createContainer();
  applyContainerStyle();
  applyPosition();  // 恢复用户上次拖到的位置（覆盖默认 right/bottom）
  buildBubbleContent();

  // 3) Three.js 场景
  createScene();
  // 延迟一帧让容器先布局
  requestAnimationFrame(() => {
    resizeRenderer();
    renderOnce();
  });

  // 4) 交互
  bindInteractions();
  initDrag();  // 可拖拽停靠（按住梨宝拖到边缘自动吸附）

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
  _STATE._dragCleanup?.();
  _STATE._dragCleanup = null;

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

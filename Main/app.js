/* ============================================================
   Chibi Shaxsiy AI Yordamchi — Three.js + Gemini API
   Build build steps, bundlers yoki npm kerak emas: barcha
   kutubxonalar index.html dagi <script type="importmap"> orqali
   CDN'dan to'g'ridan-to'g'ri yuklanadi (ES Modules).
   ============================================================ */

import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ------------------------------------------------------------
   0. CONSTANTS & STATE
   ------------------------------------------------------------ */

const GEMINI_MODEL = 'gemini-2.0-flash';
const STORAGE_KEY_API = 'chibi_gemini_api_key';
const STORAGE_KEY_TTS = 'chibi_tts_enabled';
const IDLE_TO_SLEEP_MS = 45_000; // 45s of no interaction -> sleep
const BLINK_MIN_MS = 3000;
const BLINK_MAX_MS = 5000;
// Bitta personajning modulli FBX qismlari. Chest02 va Scarf02 alternativ variantlar;
 // bir vaqtda yuklanmaydi, aks holda kiyimlar ustma-ust tushadi.
const CHARACTER_PARTS = [
  'models/SKM_M_BaseBody.fbx',
  'models/SKM_M_AnimeAdventurer_Face.fbx',
  'models/SKM_M_AnimeAdventurer_Arms01.fbx',
  'models/SKM_M_AnimeAdventurer_Chest01.fbx',
  'models/SKM_M_AnimeAdventurer_Legs01.fbx',
  'models/SKM_M_AnimeAdventurer_Scarf01.fbx',
  'models/SKM_M_AnimeAdventurer_Waist01.fbx',
];

const MOOD_META = {
  idle:  { emoji: '🙂', label: 'tinch' },
  walk:  { emoji: '🚶', label: 'yurmoqda' },
  wave:  { emoji: '👋', label: 'salomlashmoqda' },
  happy: { emoji: '😄', label: 'xursand' },
  sleep: { emoji: '😴', label: 'uxlamoqda' },
};

const state = {
  avatar: null,          // { root, vrm:null, kind:'fbx', bones:{}, morphs:{} }
  currentAnim: 'idle',
  lastInteraction: Date.now(),
  clock: new THREE.Clock(),
  blink: { t: 0, next: nextBlinkDelay(), closing: false, value: 0 },
  walkDir: 1,
  walkX: 0,
  isSpeaking: false,
  mouthLevel: 0,
  apiKey: localStorage.getItem(STORAGE_KEY_API) || '',
  ttsEnabled: localStorage.getItem(STORAGE_KEY_TTS) !== 'false',
  recognizing: false,
};

function nextBlinkDelay() {
  return BLINK_MIN_MS + Math.random() * (BLINK_MAX_MS - BLINK_MIN_MS);
}

/* ------------------------------------------------------------
   1. TOAST NOTIFICATIONS
   ------------------------------------------------------------ */

const toastContainer = document.getElementById('toast-container');
function toast(message, type = 'info', duration = 4200) {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const icon = type === 'error' ? '⚠️' : type === 'success' ? '✅' : 'ℹ️';
  el.innerHTML = `<span class="toast-icon">${icon}</span><span>${message}</span>`;
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity 0.3s, transform 0.3s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-8px)';
    setTimeout(() => el.remove(), 300);
  }, duration);
}

/* ------------------------------------------------------------
   2. THREE.JS SCENE SETUP
   ------------------------------------------------------------ */

const canvas = document.getElementById('three-canvas');
const sceneContainer = document.getElementById('scene-container');

const scene = new THREE.Scene();
scene.background = null; // transparent, CSS gradient shows through

const camera = new THREE.PerspectiveCamera(
  32,
  sceneContainer.clientWidth / sceneContainer.clientHeight,
  0.1,
  100
);
camera.position.set(0, 1.4, 3.4);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(sceneContainer.clientWidth, sceneContainer.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Lighting
const ambient = new THREE.AmbientLight(0xffffff, 0.75);
scene.add(ambient);

const dirLight = new THREE.DirectionalLight(0xfff2e0, 1.15);
dirLight.position.set(2, 4, 3);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 12;
dirLight.shadow.camera.left = -2;
dirLight.shadow.camera.right = 2;
dirLight.shadow.camera.top = 2;
dirLight.shadow.camera.bottom = -2;
scene.add(dirLight);

const fillLight = new THREE.DirectionalLight(0x8b7bff, 0.3);
fillLight.position.set(-2, 1.5, -2);
scene.add(fillLight);

// Soft shadow-catcher ground (invisible except for shadow)
const groundGeo = new THREE.CircleGeometry(1.6, 48);
const groundMat = new THREE.ShadowMaterial({ opacity: 0.28 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = 0;
ground.receiveShadow = true;
scene.add(ground);

// Soft glow ring under feet (purely cosmetic, matches glassmorphism accent)
const ringGeo = new THREE.RingGeometry(0.55, 0.78, 48);
const ringMat = new THREE.MeshBasicMaterial({
  color: 0x8b7bff,
  transparent: true,
  opacity: 0.12,
  side: THREE.DoubleSide,
});
const ring = new THREE.Mesh(ringGeo, ringMat);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.01;
scene.add(ring);

// Orbit controls, limited
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 1.8;
controls.maxDistance = 5.5;
controls.minPolarAngle = Math.PI * 0.25;
controls.maxPolarAngle = Math.PI * 0.58;
controls.minAzimuthAngle = -Math.PI * 0.4;
controls.maxAzimuthAngle = Math.PI * 0.4;
controls.update();

window.addEventListener('resize', onResize);
function onResize() {
  const w = sceneContainer.clientWidth;
  const h = sceneContainer.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

/* ------------------------------------------------------------
   3. BUILT-IN FBX CHARACTER (NO EXTERNAL UPLOAD)
   ------------------------------------------------------------ */

const fbxLoader = new FBXLoader();

function loadFBXPart(path) {
  return fbxLoader.loadAsync(path);
}

async function tryLoadDefaultModel() {
  try {
    const parts = await Promise.all(CHARACTER_PARTS.map(loadFBXPart));
    const root = new THREE.Group();
    root.name = 'AnimeAdventurer_CompleteCharacter';

    parts.forEach((part, index) => {
      part.name = CHARACTER_PARTS[index].split('/').pop().replace('.fbx', '');
      part.traverse((obj) => {
        if (obj.isMesh || obj.isSkinnedMesh) {
          obj.castShadow = true;
          obj.receiveShadow = false;
          if (obj.material) {
            const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
            materials.forEach((material) => {
              material.side = THREE.DoubleSide;
              material.needsUpdate = true;
            });
          }
        }
      });
      root.add(part);
    });

    // Keep all modular parts together and normalize the assembled character once.
    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);
    if (!Number.isFinite(size.y) || size.y <= 0) {
      throw new Error('FBX qismlaridan yaroqli 3D model hosil bo‘lmadi');
    }
    const scaleFactor = 1.5 / size.y;
    root.scale.setScalar(scaleFactor);

    const scaledBounds = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    scaledBounds.getCenter(center);
    root.position.set(-center.x, -scaledBounds.min.y, -center.z);

    scene.add(root);
    const bones = findBones(root);
    const morphs = findMorphs(root);
    state.avatar = { root, vrm: null, kind: 'fbx', bones, morphs };
    state.currentAnim = 'idle';
    root.userData.baseY = root.position.y;
    root.userData.baseScale = root.scale.x;
    updateMoodUI('idle');
    toast('FBX personaj qismlari bitta model sifatida yuklandi', 'success');
    return true;
  } catch (err) {
    console.error('FBX personajini yuklashda xatolik:', err);
    toast('FBX personaj yuklanmadi. models/ papkasi va FBX teksturalarini tekshiring.', 'error', 7000);
    return false;
  }
}

function disposeCurrentAvatar() {
  if (!state.avatar?.root) return;
  scene.remove(state.avatar.root);
  state.avatar.root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      materials.forEach((material) => material.dispose());
    }
  });
  state.avatar = null;
}

// Best-effort bone discovery across naming conventions (VRM humanoid / Mixamo / generic)
function findBones(root) {
  const map = {};
  const wants = {
    head: /head$/i,
    neck: /neck$/i,
    hips: /hips$|pelvis$/i,
    spine: /spine(?!.*(1|2|3))$|chest$/i,
    rightUpperArm: /right.*(upper)?arm$|arm_r$|r_arm$|rightarm$/i,
    leftUpperArm: /left.*(upper)?arm$|arm_l$|l_arm$|leftarm$/i,
    rightUpperLeg: /right.*(upper)?leg$|leg_r$|r_leg$|upleg.*r/i,
    leftUpperLeg: /left.*(upper)?leg$|leg_l$|l_leg$|upleg.*l/i,
  };
  root.traverse((obj) => {
    if (!obj.isBone && !obj.isObject3D) return;
    const name = obj.name || '';
    for (const key in wants) {
      if (!map[key] && wants[key].test(name)) {
        map[key] = obj;
      }
    }
  });
  return map;
}

// FBX body parts can contain separate copies of the same armature.
// Mirror the driven bone rotations so every skinned part moves together.
function syncCompositeBones(root, canonicalBones) {
  if (!canonicalBones) return;
  const patterns = {
    head: /head$/i,
    neck: /neck$/i,
    hips: /hips$|pelvis$/i,
    spine: /spine(?!.*(1|2|3))$|chest$/i,
    rightUpperArm: /right.*(upper)?arm$|arm_r$|r_arm$|rightarm$/i,
    leftUpperArm: /left.*(upper)?arm$|arm_l$|l_arm$|leftarm$/i,
    rightUpperLeg: /right.*(upper)?leg$|leg_r$|r_leg$|upleg.*r/i,
    leftUpperLeg: /left.*(upper)?leg$|leg_l$|l_leg$|upleg.*l/i,
  };
  root.traverse((obj) => {
    if (!obj.isBone) return;
    for (const [key, pattern] of Object.entries(patterns)) {
      const source = canonicalBones[key];
      if (source && obj !== source && pattern.test(obj.name || '')) {
        obj.quaternion.copy(source.quaternion);
      }
    }
  });
}

// Discover morph targets (blink / mouth) on any mesh in the hierarchy
function findMorphs(root) {
  const result = { blinkMeshes: [], mouthMeshes: [] };
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.morphTargetDictionary) return;
    const dict = obj.morphTargetDictionary;
    for (const key in dict) {
      const lower = key.toLowerCase();
      if (/blink|eye.?close/.test(lower)) {
        result.blinkMeshes.push({ mesh: obj, index: dict[key] });
      }
      if (/\baa\b|mouth.?open|jaw.?open|viseme.?aa/.test(lower)) {
        result.mouthMeshes.push({ mesh: obj, index: dict[key] });
      }
    }
  });
  return result;
}

/* ------------- Model upload wiring (two inputs: in-scene + settings) ------------- */

function wireModelInput(inputEl) {
  inputEl.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      await loadModelFromURL(url);
    } catch (err) {
      console.error(err);
      toast('Model yuklashda xatolik: fayl buzilgan yoki noto\u2018g\u2018ri formatda', 'error');
      setModelStatus('Yuklashda xatolik', 'err');
    }
  });
}
wireModelInput(document.getElementById('model-file-input'));
wireModelInput(document.getElementById('model-file-input-2'));

/* ------------------------------------------------------------
   4. ANIMATION STATE MACHINE
   ------------------------------------------------------------ */

const zzzOverlay = document.getElementById('zzz-overlay');

function setAnim(name) {
  if (!MOOD_META[name]) name = 'idle';
  if (state.currentAnim === 'sleep' && name !== 'sleep') {
    zzzOverlay.classList.add('hidden');
  }
  state.currentAnim = name;
  state.lastInteraction = Date.now();
  updateMoodUI(name);
  if (name === 'sleep') zzzOverlay.classList.remove('hidden');

  // Auto-return to idle after one-shot gestures
  if (name === 'wave' || name === 'happy') {
    clearTimeout(setAnim._timer);
    setAnim._timer = setTimeout(() => {
      if (state.currentAnim === name) setAnim('idle');
    }, name === 'wave' ? 2200 : 1800);
  }
}

const moodEmoji = document.getElementById('mood-emoji');
const moodLabel = document.getElementById('mood-label');
function updateMoodUI(name) {
  const meta = MOOD_META[name] || MOOD_META.idle;
  moodEmoji.textContent = meta.emoji;
  moodLabel.textContent = meta.label;
}

function registerInteraction() {
  state.lastInteraction = Date.now();
  if (state.currentAnim === 'sleep') setAnim('idle');
}
['pointerdown', 'keydown'].forEach((evt) =>
  window.addEventListener(evt, registerInteraction, { passive: true })
);

/* ------------- Per-frame procedural animation ------------- */

function animateAvatar(dt, elapsed) {
  const avatar = state.avatar;
  if (!avatar) return;
  const { root, bones, morphs, vrm } = avatar;

  // Idle sleep timeout
  if (
    state.currentAnim !== 'sleep' &&
    Date.now() - state.lastInteraction > IDLE_TO_SLEEP_MS
  ) {
    setAnim('sleep');
  }

  // Breathing (always, subtle — even while walking/waving)
  const breathe = Math.sin(elapsed * 1.6) * 0.012;
  root.position.y = root.userData.baseY ?? root.position.y;
  if (root.userData.baseY === undefined) root.userData.baseY = root.position.y;

  let targetY = root.userData.baseY;
  let bob = Math.sin(elapsed * 2.2) * 0.01;

  switch (state.currentAnim) {
    case 'idle': {
      root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, Math.PI, dt * 2);
      if (bones.spine) bones.spine.rotation.x = Math.sin(elapsed * 1.6) * 0.015 + breathe;
      targetY += bob;
      break;
    }
    case 'walk': {
      const speed = 0.35;
      state.walkX += dt * speed * state.walkDir;
      if (state.walkX > 0.55) state.walkDir = -1;
      if (state.walkX < -0.55) state.walkDir = 1;
      root.position.x = state.walkX;
      root.rotation.y = THREE.MathUtils.lerp(
        root.rotation.y,
        Math.PI + (state.walkDir > 0 ? 0.35 : -0.35),
        dt * 3
      );
      const strideSpeed = elapsed * 8;
      if (bones.rightUpperLeg) bones.rightUpperLeg.rotation.x = Math.sin(strideSpeed) * 0.5;
      if (bones.leftUpperLeg) bones.leftUpperLeg.rotation.x = -Math.sin(strideSpeed) * 0.5;
      if (bones.rightUpperArm) bones.rightUpperArm.rotation.x = -Math.sin(strideSpeed) * 0.4;
      if (bones.leftUpperArm) bones.leftUpperArm.rotation.x = Math.sin(strideSpeed) * 0.4;
      targetY += Math.abs(Math.sin(strideSpeed)) * 0.03;
      break;
    }
    case 'wave': {
      root.position.x = THREE.MathUtils.lerp(root.position.x, 0, dt * 2);
      root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, Math.PI, dt * 3);
      if (bones.rightUpperArm) {
        bones.rightUpperArm.rotation.z = Math.PI * 0.32 + Math.sin(elapsed * 9) * 0.35;
        bones.rightUpperArm.rotation.x = -0.3;
      }
      targetY += bob;
      break;
    }
    case 'happy': {
      const jump = Math.abs(Math.sin(elapsed * 10));
      targetY += jump * 0.12;
      root.rotation.z = Math.sin(elapsed * 10) * 0.05;
      const pulse = 1 + Math.sin(elapsed * 10) * 0.03;
      root.scale.setScalar((root.userData.baseScale ?? root.scale.x) * pulse);
      if (root.userData.baseScale === undefined) root.userData.baseScale = root.scale.x;
      if (bones.rightUpperArm) bones.rightUpperArm.rotation.z = Math.PI * 0.25;
      if (bones.leftUpperArm) bones.leftUpperArm.rotation.z = -Math.PI * 0.25;
      break;
    }
    case 'sleep': {
      root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, Math.PI, dt * 2);
      if (bones.head) bones.head.rotation.x = THREE.MathUtils.lerp(bones.head.rotation.x, 0.5, dt * 2);
      if (bones.spine) bones.spine.rotation.x = THREE.MathUtils.lerp(bones.spine.rotation.x, 0.15, dt * 2);
      targetY += Math.sin(elapsed * 1.2) * 0.008;
      break;
    }
  }

  root.position.y = THREE.MathUtils.lerp(root.position.y, targetY, dt * 8);

  // Reset head rotation smoothly when not sleeping
  if (state.currentAnim !== 'sleep' && bones.head) {
    bones.head.rotation.x = THREE.MathUtils.lerp(bones.head.rotation.x, 0, dt * 3);
  }
  if (state.currentAnim !== 'wave' && bones.rightUpperArm) {
    bones.rightUpperArm.rotation.z = THREE.MathUtils.lerp(bones.rightUpperArm.rotation.z, 0, dt * 4);
  }
  if (state.currentAnim !== 'happy' && state.currentAnim !== 'wave' && bones.leftUpperArm) {
    bones.leftUpperArm.rotation.z = THREE.MathUtils.lerp(bones.leftUpperArm.rotation.z, 0, dt * 4);
  }

  syncCompositeBones(root, bones);
  animateBlink(dt, vrm, morphs);
  animateMouth(vrm, morphs);
}

function animateBlink(dt, vrm, morphs) {
  state.blink.t += dt * 1000;
  if (!state.blink.closing && state.blink.t >= state.blink.next) {
    state.blink.closing = true;
    state.blink.t = 0;
  }
  let v = 0;
  if (state.blink.closing) {
    const progress = state.blink.t / 140; // ~140ms close+open
    v = progress < 1 ? Math.sin(progress * Math.PI) : 0;
    if (progress >= 1) {
      state.blink.closing = false;
      state.blink.t = 0;
      state.blink.next = nextBlinkDelay();
    }
  }
  state.blink.value = v;

  if (vrm && vrm.expressionManager) {
    vrm.expressionManager.setValue('blink', v);
  } else if (morphs && morphs.blinkMeshes.length) {
    morphs.blinkMeshes.forEach(({ mesh, index }) => {
      mesh.morphTargetInfluences[index] = v;
    });
  }
}

function animateMouth(vrm, morphs) {
  const level = state.isSpeaking
    ? 0.25 + Math.abs(Math.sin(performance.now() * 0.02)) * state.mouthLevel
    : 0;
  if (vrm && vrm.expressionManager) {
    vrm.expressionManager.setValue('aa', level);
  } else if (morphs && morphs.mouthMeshes.length) {
    morphs.mouthMeshes.forEach(({ mesh, index }) => {
      mesh.morphTargetInfluences[index] = level;
    });
  }
}

/* ------------------------------------------------------------
   5. RENDER LOOP
   ------------------------------------------------------------ */

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(state.clock.getDelta(), 0.1);
  const elapsed = state.clock.getElapsedTime();
  controls.update();
  animateAvatar(dt, elapsed);
  renderer.render(scene, camera);
}

/* ------------------------------------------------------------
   6. CHAT UI
   ------------------------------------------------------------ */

const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');
const micBtn = document.getElementById('mic-btn');

function appendMessage(text, who) {
  const el = document.createElement('div');
  el.className = `msg msg-${who}`;
  el.textContent = text;
  chatMessages.appendChild(el);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return el;
}

function appendTypingIndicator() {
  const el = document.createElement('div');
  el.className = 'msg msg-ai typing';
  el.innerHTML = '<span></span><span></span><span></span>';
  chatMessages.appendChild(el);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return el;
}

/* ------------- Tag parsing: extract [idle]/[walk]/[wave]/[happy]/[sleep] ------------- */

const TAG_RE = /\[(idle|walk|wave|happy|sleep)\]\s*$/i;

function extractTag(text) {
  const match = text.match(TAG_RE);
  if (match) {
    return { clean: text.replace(TAG_RE, '').trim(), tag: match[1].toLowerCase() };
  }
  return { clean: text.trim(), tag: null };
}

/* ------------------------------------------------------------
   7. GEMINI API
   ------------------------------------------------------------ */

const SYSTEM_INSTRUCTION = `Sen kichkina, sevimli chibi AI yordamchisan. Har doim o'zbek tilida, qisqa (1-3 gap), samimiy va do'stona javob ber.
Javobing OXIRIDA albatta kayfiyatingga mos bitta teg qo'sh, boshqa hech narsa qo'shmasdan: [idle], [walk], [wave], [happy] yoki [sleep].
Masalan: "Salom! Qalaysiz? [wave]" yoki "Zo'r savol ekan! [happy]"`;

async function askGemini(userText) {
  if (!state.apiKey) {
    toast('Avval sozlamalarda Gemini API kalitingizni kiriting', 'error');
    openSettings();
    return null;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(state.apiKey)}`;

  const body = {
    contents: [{ role: 'user', parts: [{ text: userText }] }],
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    generationConfig: { temperature: 0.9, maxOutputTokens: 200 },
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (res.status === 400 || res.status === 403) {
      toast('API kalit noto\u2018g\u2018ri yoki ruxsat yo\u2018q. Sozlamalarni tekshiring.', 'error');
      return null;
    }
    if (res.status === 429) {
      toast('So\u2018rovlar chegarasiga yetdingiz. Birozdan so\u2018ng qayta urinib ko\u2018ring.', 'error');
      return null;
    }
    if (!res.ok) {
      toast(`Server xatosi (${res.status}). Qayta urinib ko\u2018ring.`, 'error');
      return null;
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
    if (!text) {
      toast('Javob bo\u2018sh keldi. Qayta urinib ko\u2018ring.', 'error');
      return null;
    }
    return text;
  } catch (err) {
    console.error(err);
    toast('Internet aloqasi uzildi. Ulanishni tekshiring.', 'error');
    return null;
  }
}

/* ------------------------------------------------------------
   8. TEXT-TO-SPEECH (lip-sync driver) + SPEECH RECOGNITION
   ------------------------------------------------------------ */

function speak(text) {
  if (!state.ttsEnabled) return;
  if (!('speechSynthesis' in window)) {
    toast('Brauzeringiz ovozli o\u2018qishni qo\u2018llamaydi', 'error');
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'uz-UZ';
  utter.rate = 1.0;
  utter.pitch = 1.15;

  // Try to find an Uzbek/Turkish/Russian-ish voice as a closer fallback
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find((v) => /uz/i.test(v.lang)) ||
                     voices.find((v) => /tr|ru/i.test(v.lang));
  if (preferred) utter.voice = preferred;

  utter.onstart = () => {
    state.isSpeaking = true;
    state.mouthLevel = 0.8;
  };
  utter.onboundary = () => {
    // Pulse mouth level slightly on each word/char boundary for liveliness
    state.mouthLevel = 0.6 + Math.random() * 0.4;
  };
  utter.onend = () => {
    state.isSpeaking = false;
    state.mouthLevel = 0;
  };
  utter.onerror = () => {
    state.isSpeaking = false;
    state.mouthLevel = 0;
  };
  window.speechSynthesis.speak(utter);
}

// Some browsers load voices asynchronously
if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {};
}

/* ------------- Speech recognition (mic input) ------------- */

const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognizer = null;
if (SpeechRecognitionCtor) {
  recognizer = new SpeechRecognitionCtor();
  recognizer.lang = 'uz-UZ';
  recognizer.interimResults = false;
  recognizer.maxAlternatives = 1;

  recognizer.onstart = () => {
    state.recognizing = true;
    micBtn.classList.add('recording');
  };
  recognizer.onend = () => {
    state.recognizing = false;
    micBtn.classList.remove('recording');
  };
  recognizer.onerror = (e) => {
    state.recognizing = false;
    micBtn.classList.remove('recording');
    if (e.error === 'not-allowed' || e.error === 'permission-denied') {
      toast('Mikrofonga ruxsat berilmadi', 'error');
    } else if (e.error !== 'no-speech') {
      toast('Ovozni aniqlashda xatolik yuz berdi', 'error');
    }
  };
  recognizer.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    chatInput.value = transcript;
    handleSend();
  };
} else {
  micBtn.style.opacity = '0.4';
}

micBtn.addEventListener('click', () => {
  if (!recognizer) {
    toast('Brauzeringiz ovozli kiritishni qo\u2018llamaydi', 'error');
    return;
  }
  registerInteraction();
  if (state.recognizing) {
    recognizer.stop();
  } else {
    try {
      recognizer.start();
    } catch (_) { /* already started */ }
  }
});

/* ------------------------------------------------------------
   9. SEND / RECEIVE FLOW
   ------------------------------------------------------------ */

async function handleSend() {
  const text = chatInput.value.trim();
  if (!text) return;
  chatInput.value = '';
  registerInteraction();

  appendMessage(text, 'user');
  const typingEl = appendTypingIndicator();

  const raw = await askGemini(text);
  typingEl.remove();

  if (!raw) return;

  const { clean, tag } = extractTag(raw);
  appendMessage(clean || raw, 'ai');

  if (tag) setAnim(tag);
  speak(clean || raw);
}

sendBtn.addEventListener('click', handleSend);
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleSend();
  else registerInteraction();
});

/* ------------------------------------------------------------
   10. SETTINGS PANEL
   ------------------------------------------------------------ */

const settingsOverlay = document.getElementById('settings-overlay');
const settingsBtn = document.getElementById('settings-btn');
const settingsClose = document.getElementById('settings-close');
const settingsSave = document.getElementById('settings-save');
const apiKeyInput = document.getElementById('api-key-input');
const ttsToggle = document.getElementById('tts-toggle');

apiKeyInput.value = state.apiKey;
ttsToggle.checked = state.ttsEnabled;

function openSettings() {
  settingsOverlay.classList.remove('hidden');
}
function closeSettings() {
  settingsOverlay.classList.add('hidden');
}

settingsBtn.addEventListener('click', openSettings);
settingsClose.addEventListener('click', closeSettings);
settingsOverlay.addEventListener('click', (e) => {
  if (e.target === settingsOverlay) closeSettings();
});

settingsSave.addEventListener('click', () => {
  state.apiKey = apiKeyInput.value.trim();
  state.ttsEnabled = ttsToggle.checked;
  localStorage.setItem(STORAGE_KEY_API, state.apiKey);
  localStorage.setItem(STORAGE_KEY_TTS, String(state.ttsEnabled));
  toast('Sozlamalar saqlandi', 'success');
  closeSettings();
});

/* ------------------------------------------------------------
   11. DEMO CONTROLS (optional quick-test via sendPrompt-like hooks)
   ------------------------------------------------------------ */
// Expose a tiny debug API on window for manual testing in the console.
window.chibiDebug = {
  setAnim,
  state,
};

/* ------------------------------------------------------------
   12. BOOT
   ------------------------------------------------------------ */

tryLoadDefaultModel();
tick();
onResize();

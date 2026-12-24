/* Nexus Gorilla Tag — an original WebXR hand-tracking game (2.6.1).
   Simple shapes built in code, no external art or audio files. Three.js is vendored locally
   and imported only after the player presses Enter VR or Play on this screen. */
(function () {
  "use strict";

  const FIXED_DT = 1 / 60;
  const GRAVITY = -9.8;
  const PLAYER_RADIUS = 0.3;
  const CAPSULE_BOTTOM = 0.3;
  const CAPSULE_TOP = 1.5;
  const EYE_H = 1.6;
  const HAND_RADIUS = 0.08;
  const BOT_COUNT = 5;
  const BOT_RADIUS = 0.35;
  const START_LIVES = 3;
  const MAX_PLAYER_SPEED = 9;
  const MAX_PUSH_STEP = 0.9;
  const MAX_HAND_SPEED = 6;
  const PUSH_FACTOR_AIR = 0.22;
  const PUSH_FACTOR_GROUND = 0.12;
  const MIN_PUSH_SPEED = 0.7;
  const BOT_SPEED = 2.2;
  const BOT_FROZEN_TAG = 3;
  const BOT_FROZEN_HIT = 1.5;
  const BOT_START = [[-8, 2], [8, 2], [-3, -4.5], [3, -4.5], [0, -4]];
  const BOT_COLORS = [0xe84a5f, 0xf29e4c, 0x5bc0be, 0xf4d35e, 0x9b5de5];
  const BEST_TIME_KEY = "nexus.arcade.gorillatag.best";
  const OLD_BEST_TIME_KEY = "nexus.arcade.jungletag.best";

  let active = null;
  let threePromise = null;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function liteModeOn() {
    try {
      if (document.documentElement.classList.contains("lite")) return true;
      const saved = localStorage.getItem("portal.perf.v1");
      if (saved === "lite") return true;
      if (saved === "full") return false;
      return new URLSearchParams(location.search).get("perf") === "lite";
    } catch { return false; }
  }
  function readBest() {
    try {
      const raw = localStorage.getItem(BEST_TIME_KEY) ?? localStorage.getItem(OLD_BEST_TIME_KEY);
      if (raw == null) return null;
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : null;
    } catch { return null; }
  }
  function saveBest(seconds) {
    try {
      const prev = readBest();
      if (prev == null || seconds < prev) { localStorage.setItem(BEST_TIME_KEY, String(seconds)); return true; }
    } catch {}
    return false;
  }
  function explainXrError(err) {
    const name = err && err.name ? String(err.name) : "";
    if (name === "NotAllowedError") return "VR permission was blocked. Allow VR for this page in your browser, then try again, or play on this screen.";
    if (name === "SecurityError") return "VR needs a secure HTTPS page. Open Nexus on HTTPS, or play on this screen.";
    return "This device cannot enter VR. Use a WebXR headset browser (for example Meta Quest Browser), or play on this screen.";
  }
  function explainStartError(err) {
    const name = err && err.name ? String(err.name) : "";
    if (name === "NotSupportedError" || name === "NotAllowedError" || name === "SecurityError") return explainXrError(err);
    if (err && err.message) return String(err.message).slice(0, 160);
    return "Check your connection and try again.";
  }
  function loadThree() {
    if (threePromise) return threePromise;
    const url = new URL("vendor/three.module.min.js", document.baseURI).href;
    threePromise = import(url).catch((err) => { threePromise = null; throw err; });
    return threePromise;
  }
  async function requestVrSession() {
    const options = { optionalFeatures: ["hand-tracking", "local-floor", "bounded-floor", "layers"] };
    try {
      return await navigator.xr.requestSession("immersive-vr", options);
    } catch (err) {
      const name = err && err.name ? String(err.name) : "";
      if (name === "NotAllowedError" || name === "SecurityError") throw err;
      return await navigator.xr.requestSession("immersive-vr", {});
    }
  }
  function stop() {
    if (!active) return;
    const view = active;
    active = null;
    try { view.destroy(); } catch (e) {}
  }

  function mount(stage, handlers) {
    if (!stage) return;
    stop();
    stage.textContent = "";
    stage.hidden = false;

    const wrap = el("div", "vr-stage");
    const head = el("div", "arcade-head");
    const title = el("strong", "arcade-title", "Gorilla Tag");
    const backBtn = el("button", "btn btn-sm", "Back");
    backBtn.type = "button";
    head.appendChild(title);
    head.appendChild(backBtn);

    const start = el("div", "vr-start");
    start.append(
      el("h3", "", "Gorilla Tag"),
      el("p", "", "Tag the bots by pushing off the world. Play in VR with hand tracking, or use basic controls on this screen with a keyboard, mouse or touch."),
      el("p", "field-help", "VR: push off surfaces · Screen: WASD + mouse · Touch: on-screen controls"),
      el("p", "field-help", "Push your hands off the floor, walls and blocks to launch yourself. Touch a bot with your palm to tag it — a frozen bot can't tag you. Bots that touch you cost a life. You have 3 lives.")
    );
    const msg = el("p", "field-help", "Checking for VR…");
    msg.setAttribute("role", "status");
    const liteNote = el("p", "field-help", "Lite mode is on. VR may be slow on weak devices.");
    liteNote.hidden = !liteModeOn();
    const actions = el("div", "cluster");
    const enterBtn = el("button", "btn btn-primary", "Enter VR");
    enterBtn.type = "button";
    enterBtn.hidden = true;
    const screenBtn = el("button", "btn", "Play on this screen");
    screenBtn.type = "button";
    actions.appendChild(enterBtn);
    actions.appendChild(screenBtn);
    start.append(msg, liteNote, actions);

    const gameHost = el("div", "arcade-shell");
    gameHost.hidden = true;
    const gameHead = el("div", "arcade-head");
    const restartBtn = el("button", "btn btn-sm", "Play again");
    restartBtn.type = "button";
    restartBtn.hidden = true;
    gameHead.appendChild(restartBtn);
    const hudBar = el("div", "arcade-help", "Tagged 0/5 · Lives 3 · 0:00 · Hands/Controllers");
    const boardWrap = el("div", "arcade-board");
    const hint = el("p", "arcade-help", "WASD: walk · Mouse: look · Space: push floor · Hold left/right mouse: push with left/right hand · R: respawn · P: pause");
    const statusEl = el("p", "arcade-help", "");
    gameHost.append(gameHead, hudBar, boardWrap, hint, statusEl);

    wrap.append(head, start, gameHost);
    stage.appendChild(wrap);

    let destroyed = false;
    let starting = false;
    let runtime = null;
    let pendingSession = null;
    let xrSupported = false;
    let xrCheckError = "";

    function resetStartScreen(message) {
      gameHost.hidden = true;
      start.hidden = false;
      boardWrap.textContent = "";
      statusEl.textContent = "";
      restartBtn.hidden = true;
      msg.textContent = message || (xrSupported
        ? "VR is ready on this device. Put on your headset and press Enter VR, or play on this screen."
        : (xrCheckError || "This device cannot enter VR. Use a WebXR headset browser (for example Meta Quest Browser), or play on this screen."));
      enterBtn.hidden = !xrSupported;
      screenBtn.hidden = false;
      enterBtn.disabled = false;
      screenBtn.disabled = false;
    }

    function handleSessionEnded() {
      runtime = null;
      if (destroyed) return;
      resetStartScreen("VR session ended. You can enter VR again or play on this screen.");
    }

    async function checkVrSupport() {
      try {
        if (!navigator.xr || typeof navigator.xr.isSessionSupported !== "function") {
          xrSupported = false;
        } else {
          xrSupported = await navigator.xr.isSessionSupported("immersive-vr");
        }
      } catch (err) {
        xrSupported = false;
        xrCheckError = explainXrError(err);
      }
      if (destroyed) return;
      enterBtn.hidden = !xrSupported;
      screenBtn.hidden = false;
      msg.textContent = xrSupported
        ? "VR is ready on this device. Put on your headset and press Enter VR, or play on this screen."
        : (xrCheckError || "This device cannot enter VR. Use a WebXR headset browser (for example Meta Quest Browser), or play on this screen.");
    }

    async function startGame(mode) {
      if (destroyed || starting || runtime) return;
      starting = true;
      enterBtn.disabled = true;
      screenBtn.disabled = true;
      start.hidden = true;
      gameHost.hidden = false;
      statusEl.textContent = "";
      restartBtn.hidden = true;
      hint.textContent = mode === "vr"
        ? "Push off surfaces with your hands or controllers. Touch a bot with your palm to tag it. Right stick: snap turn · Y/B: respawn"
        : "WASD: walk · Mouse: look · Space: push floor · Hold left/right mouse: push with left/right hand · R: respawn · P: pause";
      boardWrap.textContent = "";
      boardWrap.appendChild(el("p", "arcade-help", "Loading Gorilla Tag…"));
      let session = null;
      let nextRuntime = null;
      let canvas = null;
      try {
        if (mode === "vr") {
          if (!navigator.xr) throw { name: "NotSupportedError" };
          session = await requestVrSession();
          pendingSession = session;
          if (destroyed) { try { await session.end(); } catch {} return; }
        }
        let THREE;
        try {
          THREE = await loadThree();
        } catch {
          throw new Error("Gorilla Tag could not load its 3D engine. Check your connection and try again.");
        }
        if (destroyed) { if (session) { try { await session.end(); } catch {} } return; }
        canvas = el("canvas", "vr-canvas");
        canvas.setAttribute("aria-label", "Gorilla Tag game view");
        boardWrap.textContent = "";
        boardWrap.appendChild(canvas);
        nextRuntime = createRuntime(THREE, canvas, {
          hudBar, statusEl, restartBtn, boardWrap,
          onSessionEnded: handleSessionEnded,
          onFinished(isFinished) { restartBtn.hidden = !isFinished; }
        });
        if (mode === "vr") {
          await nextRuntime.startVr(session);
          pendingSession = null;
        } else {
          nextRuntime.startDesktop();
        }
        if (destroyed) { nextRuntime.destroy(mode === "vr"); return; }
        restartBtn.hidden = true;
        runtime = nextRuntime;
      } catch (err) {
        pendingSession = null;
        if (nextRuntime) { try { nextRuntime.destroy(mode === "vr"); } catch {} }
        else if (session) { try { await session.end(); } catch {} }
        if (!destroyed) {
          resetStartScreen("");
          msg.textContent = mode === "vr" ? explainStartError(err) : "Gorilla Tag could not start: " + explainStartError(err);
        }
      } finally {
        starting = false;
        if (!destroyed) {
          enterBtn.disabled = false;
          screenBtn.disabled = false;
        }
      }
    }

    backBtn.addEventListener("click", () => {
      stop();
      if (handlers && typeof handlers.back === "function") handlers.back();
    });
    enterBtn.addEventListener("click", () => { startGame("vr"); });
    screenBtn.addEventListener("click", () => { startGame("desktop"); });
    restartBtn.addEventListener("click", () => { if (runtime) runtime.restart(); });

    active = {
      destroy() {
        if (destroyed) return;
        destroyed = true;
        if (pendingSession) { try { pendingSession.end().catch(() => {}); } catch {} pendingSession = null; }
        if (runtime) { try { runtime.destroy(true); } catch {} runtime = null; }
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (stage) stage.textContent = "";
      }
    };

    checkVrSupport();
  }

  /* ---------- Game runtime (created after the player presses Play) ---------- */

  function createRuntime(THREE, canvas, options) {
    const disposables = [];
    const track = (item) => { if (item && typeof item.dispose === "function") disposables.push(item); return item; };
    const hudBar = options && options.hudBar;
    const statusEl = options && options.statusEl;
    const boardWrap = options && options.boardWrap;
    const notifyFinished = options && options.onFinished;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.xr.enabled = true;
    renderer.shadowMap.enabled = false;
    try { renderer.outputColorSpace = THREE.SRGBColorSpace; } catch {}

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9bd7e6);
    const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.05, 140);
    camera.rotation.order = "YXZ";
    const rig = new THREE.Group();
    rig.add(camera);
    scene.add(rig);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x3d7a2c, 1.15));
    const sun = new THREE.DirectionalLight(0xfff3d0, 1.65);
    sun.position.set(8, 14, 6);
    scene.add(sun);

    /* ---------- Arena: flat AABB colliders and one merged vertex-colored mesh ---------- */

    const colliders = [];
    const visualBoxes = [];
    function addBox(cx, cy, cz, sx, sy, sz, color, collide) {
      if (collide !== false) {
        colliders.push({
          min: [cx - sx / 2, cy - sy / 2, cz - sz / 2],
          max: [cx + sx / 2, cy + sy / 2, cz + sz / 2]
        });
      }
      if (color != null) visualBoxes.push({ cx, cy, cz, sx, sy, sz, color });
    }
    colliders.push({ min: [-12, -1, -12], max: [12, 0, 12] });
    const floorPalette = [0x4f9a3d, 0x58a845, 0x468c38, 0x5aa349];
    for (let ix = 0; ix < 6; ix++) {
      for (let iz = 0; iz < 6; iz++) {
        visualBoxes.push({ cx: -10 + ix * 4, cy: -0.2, cz: -10 + iz * 4, sx: 4, sy: 0.4, sz: 4, color: floorPalette[(ix + iz * 2) % floorPalette.length] });
      }
    }
    addBox(0, 2, -12.5, 26, 4, 1, 0x2f6b33);
    addBox(0, 2, 12.5, 26, 4, 1, 0x2f6b33);
    addBox(-12.5, 2, 0, 1, 4, 26, 0x2f6b33);
    addBox(12.5, 2, 0, 1, 4, 26, 0x2f6b33);
    addBox(0, 1, 0, 4, 2, 4, 0x5e8f3a);
    addBox(-6, 0.75, 4, 3, 1.5, 3, 0x8a5a2b);
    addBox(6, 0.75, 4, 3, 1.5, 3, 0x8a5a2b);
    addBox(-6, 1.5, -4, 3, 3, 3, 0x6b8e23);
    addBox(6, 1.5, -4, 3, 3, 3, 0x6b8e23);
    addBox(0, 0.4, -8, 4, 0.8, 3, 0xc28e2c);
    addBox(-9, 0.25, 8, 2, 0.5, 2, 0x7c4a1e);
    addBox(9, 0.5, 8, 2, 1, 2, 0x4d8a3a);
    function addRamp(cx, zFloor, zTop, topHeight, width) {
      const steps = 6;
      const run = (zFloor - zTop) / steps;
      const rise = topHeight / steps;
      for (let i = 0; i < steps; i++) {
        const h = rise * (i + 1);
        const zc = zFloor - i * run - run / 2;
        addBox(cx, h / 2, zc, width, h, run, i % 2 === 0 ? 0xb07a3c : 0xa06a30);
      }
    }
    addRamp(-6, 9.0, 5.5, 1.5, 2);
    addRamp(6, 9.0, 5.5, 1.5, 2);
    addBox(-3.5, 2, -8.5, 1, 4, 1, 0x9c6b3f);
    addBox(3.5, 2, -8.5, 1, 4, 1, 0x9c6b3f);
    addBox(-9.5, 2, -1, 1, 4, 1, 0x9c6b3f);
    addBox(9.5, 2, -1, 1, 4, 1, 0x9c6b3f);

    (function buildStaticMesh() {
      const positions = [], normals = [], colors = [];
      const c = new THREE.Color();
      for (const b of visualBoxes) {
        const x0 = b.cx - b.sx / 2, x1 = b.cx + b.sx / 2;
        const y0 = b.cy - b.sy / 2, y1 = b.cy + b.sy / 2;
        const z0 = b.cz - b.sz / 2, z1 = b.cz + b.sz / 2;
        c.setHex(b.color);
        const faces = [
          { p: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1] },
          { p: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], n: [0, 0, -1] },
          { p: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], n: [1, 0, 0] },
          { p: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], n: [-1, 0, 0] },
          { p: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], n: [0, 1, 0] },
          { p: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], n: [0, -1, 0] }
        ];
        for (const f of faces) {
          const [a, b2, c2, d] = f.p;
          for (const v of [a, b2, c2, a, c2, d]) {
            positions.push(v[0], v[1], v[2]);
            normals.push(f.n[0], f.n[1], f.n[2]);
            colors.push(c.r, c.g, c.b);
          }
        }
      }
      const geo = track(new THREE.BufferGeometry());
      geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      const mat = track(new THREE.MeshLambertMaterial({ vertexColors: true }));
      scene.add(new THREE.Mesh(geo, mat));
    })();

    /* ---------- Bots: rolling, hopping colored balls with faces ---------- */

    const botSphereGeo = track(new THREE.SphereGeometry(BOT_RADIUS, 16, 12));
    const botEyeGeo = track(new THREE.SphereGeometry(0.05, 8, 6));
    const botEyeMat = track(new THREE.MeshLambertMaterial({ color: 0xffffff }));
    const botPupilGeo = track(new THREE.SphereGeometry(0.026, 6, 5));
    const botPupilMat = track(new THREE.MeshLambertMaterial({ color: 0x111827 }));
    const bots = [];
    for (let i = 0; i < BOT_COUNT; i++) {
      const mat = track(new THREE.MeshLambertMaterial({ color: BOT_COLORS[i] }));
      const group = new THREE.Group();
      const body = new THREE.Mesh(botSphereGeo, mat);
      const face = new THREE.Group();
      const eyeL = new THREE.Mesh(botEyeGeo, botEyeMat);
      eyeL.position.set(-0.11, 0.08, 0.31);
      const eyeR = new THREE.Mesh(botEyeGeo, botEyeMat);
      eyeR.position.set(0.11, 0.08, 0.31);
      const pupL = new THREE.Mesh(botPupilGeo, botPupilMat);
      pupL.position.set(-0.11, 0.08, 0.345);
      const pupR = new THREE.Mesh(botPupilGeo, botPupilMat);
      pupR.position.set(0.11, 0.08, 0.345);
      face.add(eyeL, eyeR, pupL, pupR);
      group.add(body, face);
      scene.add(group);
      const sx = BOT_START[i][0], sz = BOT_START[i][1];
      bots.push({
        group, mat, face, color: BOT_COLORS[i],
        x: sx, z: sz, y: 0, vy: 0,
        startX: sx, startZ: sz,
        frozen: 0, seenTagged: false, hopTimer: 1 + Math.random() * 2,
        roll: 0
      });
    }

    /* ---------- Hands / controllers (XR) and virtual hands (screen/touch) ---------- */

    const palmGeo = track(new THREE.SphereGeometry(HAND_RADIUS, 12, 10));
    const tipGeo = track(new THREE.SphereGeometry(0.012, 6, 5));
    const tipMatShared = track(new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
    const ctrlGeo = track(new THREE.CapsuleGeometry(0.035, 0.07, 4, 10));
    const ctrlGeoRot = ctrlGeo.clone();
    ctrlGeoRot.rotateX(Math.PI / 2);
    track(ctrlGeoRot);
    const handStates = new Map();
    function createHandState(source) {
      const color = source && source.handedness === "left" ? 0x38bdf8 : 0xfb923c;
      const mat = track(new THREE.MeshLambertMaterial({ color }));
      const group = new THREE.Group();
      const palm = new THREE.Mesh(palmGeo, mat);
      const ctrl = new THREE.Mesh(ctrlGeoRot, mat);
      ctrl.scale.set(0.09 / 0.07, 1, 1);
      const tips = [];
      for (let i = 0; i < 5; i++) {
        const tip = new THREE.Mesh(tipGeo, tipMatShared);
        tip.visible = false;
        group.add(tip);
        tips.push(tip);
      }
      palm.visible = false;
      ctrl.visible = false;
      group.visible = false;
      group.add(palm, ctrl);
      rig.add(group);
      return {
        group, palm, ctrl, tips, mat, source,
        kind: "", localPos: new THREE.Vector3(), prevLocal: new THREE.Vector3(),
        handVel: new THREE.Vector3(), speed: 0, hasPrev: false,
        lastSeen: performance.now(), fresh: false, visible: false,
        lastHaptic: 0
      };
    }
    function placeHandState(st, kind, x, y, z, quat) {
      if (st.kind !== kind) {
        st.kind = kind;
        st.palm.visible = kind === "hand";
        st.ctrl.visible = kind === "controller";
        if (kind !== "hand") for (const tip of st.tips) tip.visible = false;
      }
      st.localPos.set(x, y, z);
      st.group.position.set(x, y, z);
      if (quat) st.group.quaternion.set(quat.x, quat.y, quat.z, quat.w);
      else st.group.quaternion.set(0, 0, 0, 1);
      st.group.visible = true;
    }
    function hideHandState(st) {
      st.visible = false;
      st.fresh = false;
      st.hasPrev = false;
      st.speed = 0;
      st.group.visible = false;
      st.palm.visible = false;
      st.ctrl.visible = false;
      for (const tip of st.tips) tip.visible = false;
    }

    // Two simple palm boxes drawn in view for desktop/touch mode.
    const vHandGeo = track(new THREE.BoxGeometry(0.11, 0.06, 0.17));
    const vHandMats = [track(new THREE.MeshLambertMaterial({ color: 0x38bdf8 })), track(new THREE.MeshLambertMaterial({ color: 0xfb923c }))];
    const vHands = [new THREE.Mesh(vHandGeo, vHandMats[0]), new THREE.Mesh(vHandGeo, vHandMats[1])];
    vHands[0].position.set(-0.3, -0.4, -0.55);
    vHands[1].position.set(0.3, -0.4, -0.55);
    vHands[0].visible = false;
    vHands[1].visible = false;
    camera.add(vHands[0]);
    camera.add(vHands[1]);
    const vHandState = [
      { prevWorld: new THREE.Vector3(), hasPrev: false, handVel: new THREE.Vector3(), speed: 0, held: false, holding: false, progress: 0, curWorld: { x: 0, y: 0, z: 0 } },
      { prevWorld: new THREE.Vector3(), hasPrev: false, handVel: new THREE.Vector3(), speed: 0, held: false, holding: false, progress: 0, curWorld: { x: 0, y: 0, z: 0 } }
    ];
    const tmpV = new THREE.Vector3();

    /* ---------- VR HUD: 512x256 canvas-texture quad in front of the eyes ---------- */

    const hudGroup = new THREE.Group();
    hudGroup.visible = false;
    rig.add(hudGroup);
    const hudCanvas = document.createElement("canvas");
    hudCanvas.width = 512;
    hudCanvas.height = 256;
    const hudCtx = hudCanvas.getContext("2d");
    const hudTexture = track(new THREE.CanvasTexture(hudCanvas));
    try { hudTexture.colorSpace = THREE.SRGBColorSpace; } catch {}
    const hudGeo = track(new THREE.PlaneGeometry(0.92, 0.46));
    const hudMat = track(new THREE.MeshBasicMaterial({ map: hudTexture, transparent: true, depthTest: false, depthWrite: false }));
    const hudMesh = new THREE.Mesh(hudGeo, hudMat);
    hudMesh.position.set(0, -0.42, -0.91);
    hudMesh.rotation.x = -0.436;
    hudMesh.renderOrder = 999;
    hudGroup.add(hudMesh);
    function roundRectPath(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }
    function fitFont(ctx, text, maxWidth, startSize, weight) {
      let size = startSize;
      for (; size > 12; size -= 2) {
        ctx.font = `${weight} ${size}px system-ui, -apple-system, Segoe UI, sans-serif`;
        if (ctx.measureText(text).width <= maxWidth) break;
      }
    }
    function drawHudCanvas(text, status) {
      if (!hudCtx || !hudTexture) return;
      const ctx = hudCtx, W = 512, H = 256;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
      roundRectPath(ctx, 10, 10, W - 20, H - 20, 30);
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
      ctx.lineWidth = 4;
      roundRectPath(ctx, 10, 10, W - 20, H - 20, 30);
      ctx.stroke();
      const parts = String(text || "").split(" · ");
      const line1 = parts.slice(0, 2).join(" · ");
      const line2 = parts.slice(2).join(" · ");
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f8fafc";
      fitFont(ctx, line1, W - 64, 46, 700);
      ctx.fillText(line1, W / 2, status ? 84 : 126);
      ctx.fillStyle = "#fb923c";
      fitFont(ctx, line2, W - 64, 38, 700);
      ctx.fillText(line2, W / 2, status ? 146 : 184);
      if (status) {
        ctx.fillStyle = "#fde68a";
        fitFont(ctx, status, W - 56, 24, 600);
        ctx.fillText(status, W / 2, 212);
      }
      hudTexture.needsUpdate = true;
    }

    /* ---------- State ---------- */

    const player = { x: 0, y: 0, z: 8, vx: 0, vy: 0, vz: 0, grounded: false };
    const SPAWN = { x: 0, y: 0, z: 8 };
    let mode = "";
    let rigYaw = 0;
    let rigOffX = 0, rigOffZ = 0, rigYOffset = 0;
    let firstXrFrame = true;
    let tagged = 0;
    let lives = START_LIVES;
    let elapsed = 0;
    let invuln = 0;
    let finished = false;
    let won = false;
    let resultText = "";
    let paused = false;
    let manualPause = false;
    let lastTime = 0;
    let accumulator = 0;
    let lastHudKey = "";
    let tornDown = false;
    let finalCleanupDone = false;
    let xrSession = null;
    let xrRefSpace = null;
    let pointerDragging = false;
    let lastPointer = null;
    let yaw = 0;
    let pitch = 0;
    let snapCooldown = 0;
    let prevButtons = new Set();
    let touchWalk = { x: 0, y: 0 };
    let touchControls = null;
    let desktopListenersOn = false;
    const keys = new Set();
    const bestAtStart = readBest();
    let audioCtx = null;
    let audioReady = false;
    let bestTime = bestAtStart;

    /* ---------- Audio blips (oscillators only, started after first click) ---------- */

    function ensureAudio() {
      if (audioCtx) {
        if (audioCtx.state === "suspended") { try { audioCtx.resume().catch(() => {}); } catch {} }
        return audioCtx;
      }
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        audioCtx = new Ctor();
        audioReady = true;
        if (audioCtx.state === "suspended") { try { audioCtx.resume().catch(() => {}); } catch {} }
        return audioCtx;
      } catch { audioCtx = null; return null; }
    }
    function blip(freq, duration, type, gain, delay) {
      try {
        const ctx = audioCtx || (audioReady ? null : ensureAudio());
        if (!ctx) return;
        const t0 = ctx.currentTime + (delay || 0);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(gain || 0.08, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + (duration || 0.08));
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + (duration || 0.08) + 0.02);
      } catch {}
    }
    let lastPushSoundAt = 0;
    function soundPush() {
      const now = performance.now();
      if (now - lastPushSoundAt < 90) return;
      lastPushSoundAt = now;
      blip(300, 0.07, "triangle", 0.06);
    }
    function soundTag() { blip(880, 0.09, "sine", 0.08); blip(1175, 0.1, "sine", 0.07, 0.07); }
    function soundHit() { blip(140, 0.2, "sawtooth", 0.09); }
    function soundWin() { blip(523, 0.13, "sine", 0.08); blip(659, 0.13, "sine", 0.08, 0.12); blip(784, 0.2, "sine", 0.09, 0.24); }

    /* ---------- Collision helpers ---------- */

    function closestOnBoxToCapsule(px, py, pz, b) {
      const y0 = py + CAPSULE_BOTTOM, y1 = py + CAPSULE_TOP;
      let cy = y0;
      if (y0 > b.max[1]) cy = y0;
      else if (y1 < b.min[1]) cy = y1;
      else cy = Math.max(y0, Math.min(y1, Math.max(b.min[1], Math.min(b.max[1], (y0 + y1) / 2))));
      const qx = clamp(px, b.min[0], b.max[0]);
      const qy = clamp(cy, b.min[1], b.max[1]);
      const qz = clamp(pz, b.min[2], b.max[2]);
      return [qx, qy, qz, px, cy, pz];
    }
    function resolveCapsuleCollisions() {
      let grounded = false;
      for (let iter = 0; iter < 3; iter++) {
        let moved = false;
        for (const b of colliders) {
          const c = closestOnBoxToCapsule(player.x, player.y, player.z, b);
          let dx = c[3] - c[0], dy = c[4] - c[1], dz = c[5] - c[2];
          let dist = Math.hypot(dx, dy, dz);
          if (dist >= PLAYER_RADIUS) continue;
          if (dist < 1e-6) {
            // Capsule segment passes through the box: push out along the shallowest face.
            const px1 = player.x - b.min[0], px2 = b.max[0] - player.x;
            const pz1 = player.z - b.min[2], pz2 = b.max[2] - player.z;
            const py1 = player.y + CAPSULE_BOTTOM - b.min[1], py2 = b.max[1] - (player.y + CAPSULE_TOP);
            const minPen = Math.min(px1, px2, pz1, pz2);
            if (minPen === py1 && py1 > 0) { player.y -= py1 + 0.001; grounded = true; continue; }
            if (minPen === px1) { player.x -= px1 + 0.001; player.vx = 0; }
            else if (minPen === px2) { player.x += px2 + 0.001; player.vx = 0; }
            else if (minPen === pz1) { player.z -= pz1 + 0.001; player.vz = 0; }
            else { player.z += pz2 + 0.001; player.vz = 0; }
            moved = true;
            continue;
          }
          const nx = dx / dist, ny = dy / dist, nz = dz / dist;
          const pen = PLAYER_RADIUS - dist;
          player.x += nx * pen;
          player.y += ny * pen;
          player.z += nz * pen;
          if (ny > 0.55) {
            grounded = true;
            if (player.vy < 0) player.vy = 0;
          } else if (Math.abs(ny) <= 0.55) {
            const vn = player.vx * nx + player.vz * nz;
            if (vn < 0) { player.vx -= nx * vn; player.vz -= nz * vn; }
          }
          moved = true;
        }
        if (!moved) break;
      }
      // Gentle step assist on the ground: walk up low ramp steps.
      if (grounded && (player.vx !== 0 || player.vz !== 0)) {
        const stepUp = 0.26;
        const ox = player.x, oz = player.z, oy = player.y;
        const dirLen = Math.hypot(player.vx, player.vz) || 1;
        const tx = ox + (player.vx / dirLen) * 0.06;
        const tz = oz + (player.vz / dirLen) * 0.06;
        let blocked = false;
        for (const b of colliders) {
          if (b.max[1] <= oy + 0.05 || b.max[1] > oy + stepUp) continue;
          if (tx + PLAYER_RADIUS > b.min[0] && tx - PLAYER_RADIUS < b.max[0] && tz + PLAYER_RADIUS > b.min[2] && tz - PLAYER_RADIUS < b.max[2]) { blocked = true; break; }
        }
        if (blocked) {
          let clear = true;
          const ny = oy + stepUp;
          for (const b of colliders) {
            const c = closestOnBoxToCapsule(tx, ny, tz, b);
            if (Math.hypot(c[3] - c[0], c[4] - c[1], c[5] - c[2]) < PLAYER_RADIUS - 0.01) { clear = false; break; }
          }
          if (clear) { player.y = ny; }
        }
      }
      player.x = clamp(player.x, -11.7, 11.7);
      player.z = clamp(player.z, -11.7, 11.7);
      if (player.y < -2) respawnPlayer();
      player.grounded = grounded;
    }
    function palmTouchesWorld(wx, wy, wz) {
      for (const b of colliders) {
        const qx = clamp(wx, b.min[0], b.max[0]);
        const qy = clamp(wy, b.min[1], b.max[1]);
        const qz = clamp(wz, b.min[2], b.max[2]);
        const dx = wx - qx, dy = wy - qy, dz = wz - qz;
        const r = HAND_RADIUS + 0.01;
        if (dx * dx + dy * dy + dz * dz <= r * r) return true;
      }
      return false;
    }
    function pointBlocked(x, z, r) {
      for (const b of colliders) {
        if (b.max[1] <= 0.12 || b.min[1] > 1.35) continue;
        if (x + r > b.min[0] && x - r < b.max[0] && z + r > b.min[2] && z - r < b.max[2]) return true;
      }
      return false;
    }
    function pointBlockedAny(x, z, r) {
      for (const b of colliders) {
        if (b.max[1] <= 0.12) continue;
        if (x + r > b.min[0] && x - r < b.max[0] && z + r > b.min[2] && z - r < b.max[2]) return true;
      }
      return false;
    }
    function rotateY(v, angle) {
      const c = Math.cos(angle), s = Math.sin(angle);
      return { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c };
    }

    /* ---------- HUD ---------- */

    function inputLabel() {
      if (xrSession) {
        let hands = 0, controllers = 0;
        for (const st of handStates.values()) {
          if (!st.visible) continue;
          if (st.kind === "hand") hands++;
          else if (st.kind === "controller") controllers++;
        }
        if (hands > 0 && controllers === 0) return "Hands";
        if (controllers > 0 && hands === 0) return "Controllers";
      }
      return "Hands/Controllers";
    }
    function updateHud(force) {
      const text = `Tagged ${tagged}/${BOT_COUNT} · Lives ${lives} · ${formatTime(elapsed)} · ${inputLabel()}`;
      const key = text + "|" + resultText;
      if (!force && key === lastHudKey) return;
      lastHudKey = key;
      if (hudBar) hudBar.textContent = text;
      if (statusEl) statusEl.textContent = resultText;
      drawHudCanvas(text, resultText);
    }

    /* ---------- Round lifecycle ---------- */

    function respawnPlayer() {
      player.x = SPAWN.x; player.y = SPAWN.y; player.z = SPAWN.z;
      player.vx = 0; player.vy = 0; player.vz = 0;
      player.grounded = false;
      for (const st of handStates.values()) { st.hasPrev = false; st.speed = 0; }
    }
    function resetRound() {
      tagged = 0;
      lives = START_LIVES;
      elapsed = 0;
      invuln = 0;
      finished = false;
      won = false;
      resultText = "";
      paused = false;
      manualPause = false;
      accumulator = 0;
      rigYaw = 0;
      rig.rotation.y = 0;
      respawnPlayer();
      yaw = 0; pitch = 0;
      camera.rotation.set(0, 0, 0);
      for (let i = 0; i < bots.length; i++) {
        const bot = bots[i];
        bot.x = bot.startX; bot.z = bot.startZ; bot.y = 0; bot.vy = 0;
        bot.frozen = 0; bot.seenTagged = false; bot.hopTimer = 1 + Math.random() * 2.2; bot.roll = 0;
        bot.mat.color.setHex(bot.color);
        bot.group.position.set(bot.x, BOT_RADIUS, bot.z);
        bot.group.scale.set(1, 1, 1);
      }
      for (const st of handStates.values()) { st.hasPrev = false; st.speed = 0; }
      for (const vh of vHandState) { vh.hasPrev = false; vh.speed = 0; vh.held = false; vh.holding = false; vh.progress = 0; }
      lastHudKey = "";
      if (notifyFinished) notifyFinished(false);
      updateHud(true);
    }
    function finishRound(win) {
      if (finished) return;
      finished = true;
      won = win;
      if (win) {
        const t = Math.round(elapsed * 100) / 100;
        const isBest = saveBest(t);
        if (isBest) bestTime = t;
        resultText = `Cleared in ${formatTime(elapsed)}` + (bestTime != null ? ` · Best ${formatTime(bestTime)}` : "");
        soundWin();
      } else {
        resultText = "Game over — out of lives! Press Play again or R to try again.";
        soundHit();
      }
      if (notifyFinished) notifyFinished(true);
      updateHud(true);
    }

    /* ---------- Bot logic ---------- */

    function botHop(bot) {
      if (bot.y > 0.01) return;
      bot.y = 0.001;
      bot.vy = Math.sqrt(2 * 9.8 * 1.3);
    }
    function botStep(bot, dt, time) {
      if (finished) return;
      if (bot.frozen > 0) {
        bot.frozen = Math.max(0, bot.frozen - dt);
        if (bot.frozen <= 0) {
          bot.x = bot.startX; bot.z = bot.startZ; bot.y = 0; bot.vy = 0;
          bot.mat.color.setHex(bot.color);
        }
        return;
      }
      const dx = player.x - bot.x, dz = player.z - bot.z;
      const dist = Math.hypot(dx, dz) || 1;
      const vx = (dx / dist) * BOT_SPEED;
      const vz = (dz / dist) * BOT_SPEED;
      let nx = bot.x + vx * dt, nz = bot.z + vz * dt;
      if (!pointBlockedAny(nx, nz, BOT_RADIUS)) { bot.x = nx; bot.z = nz; }
      else if (!pointBlockedAny(nx, bot.z, BOT_RADIUS)) { bot.x = nx; }
      else if (!pointBlockedAny(bot.x, nz, BOT_RADIUS)) { bot.z = nz; }
      else {
        const sideX = -vz, sideZ = vx;
        const sx = bot.x + sideX * dt, sz = bot.z + sideZ * dt;
        if (!pointBlockedAny(sx, sz, BOT_RADIUS)) { bot.x = sx; bot.z = sz; }
      }
      bot.x = clamp(bot.x, -11.6 + BOT_RADIUS, 11.6 - BOT_RADIUS);
      bot.z = clamp(bot.z, -11.6 + BOT_RADIUS, 11.6 - BOT_RADIUS);
      // Hop
      bot.hopTimer -= dt;
      if (bot.hopTimer <= 0 && bot.y <= 0.01) { botHop(bot); bot.hopTimer = 1.8 + Math.random() * 2.2; }
      if (bot.y > 0 || bot.vy > 0) {
        bot.vy += GRAVITY * dt;
        bot.y += bot.vy * dt;
        if (bot.y <= 0) { bot.y = 0; bot.vy = 0; }
      }
      // Bounce off other bots
      for (const other of bots) {
        if (other === bot) continue;
        const ox = bot.x - other.x, oz = bot.z - other.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.001 && od < BOT_RADIUS * 2) {
          const push = (BOT_RADIUS * 2 - od) * 0.5;
          bot.x += (ox / od) * push;
          bot.z += (oz / od) * push;
        }
      }
      // Roll the face in the travel direction
      bot.roll += (BOT_SPEED / BOT_RADIUS) * dt;
      bot.group.rotation.y = Math.atan2(dx, dz);
      bot.face.position.set(0, 0, 0);
      // Bot tags player
      if (invuln <= 0) {
        const bc = bot.y + BOT_RADIUS;
        const cy = clamp(bc, player.y + CAPSULE_BOTTOM, player.y + CAPSULE_TOP);
        const ddx = bot.x - player.x, ddy = bc - cy, ddz = bot.z - player.z;
        if (Math.hypot(ddx, ddy, ddz) < 0.75) {
          lives = Math.max(0, lives - 1);
          invuln = 1.4;
          bot.frozen = BOT_FROZEN_HIT;
          bot.vy = 0; bot.y = 0;
          soundHit();
          if (lives <= 0) finishRound(false);
          updateHud(true);
        }
      }
      void time;
    }
    function tagBot(bot, source) {
      if (!bot || bot.frozen > 0 || finished) return;
      bot.frozen = BOT_FROZEN_TAG;
      bot.vy = 0; bot.y = 0;
      bot.mat.color.setHex(0xffd166);
      if (!bot.seenTagged) {
        bot.seenTagged = true;
        tagged++;
        soundTag();
        if (tagged >= BOT_COUNT) finishRound(true);
        updateHud(true);
      }
      pulsePush(source, true);
    }
    function pulsePush(source, force) {
      if (!source) return;
      try {
        const gp = source.gamepad;
        const act = gp && gp.hapticActuators && gp.hapticActuators[0];
        if (act && typeof act.pulse === "function") {
          const st = handStates.get(source);
          const now = performance.now();
          if (st && !force && now - st.lastHaptic < 200) return;
          if (st) st.lastHaptic = now;
          const p = act.pulse(0.25, 40);
          if (p && typeof p.catch === "function") p.catch(() => {});
        }
      } catch {}
    }

    /* ---------- Physics step (fixed 1/60 s) ---------- */

    function applyPushVector(vx, vy, vz, grounded, source) {
      const speed = Math.hypot(vx, vy, vz);
      if (speed < MIN_PUSH_SPEED) return false;
      const capped = Math.min(speed, MAX_HAND_SPEED);
      const ux = vx / speed, uy = vy / speed, uz = vz / speed;
      const factor = grounded ? PUSH_FACTOR_GROUND : PUSH_FACTOR_AIR;
      let ax = -ux * capped * factor, ay = -uy * capped * factor, az = -uz * capped * factor;
      const am = Math.hypot(ax, ay, az);
      if (am > MAX_PUSH_STEP) { const s = MAX_PUSH_STEP / am; ax *= s; ay *= s; az *= s; }
      const pSpeed = Math.hypot(player.vx, player.vy, player.vz);
      if (pSpeed < MAX_PLAYER_SPEED) {
        player.vx += ax; player.vy += ay; player.vz += az;
        const ns = Math.hypot(player.vx, player.vy, player.vz);
        if (ns > MAX_PLAYER_SPEED) {
          const s = MAX_PLAYER_SPEED / ns;
          player.vx *= s; player.vy *= s; player.vz *= s;
        }
      }
      soundPush();
      pulsePush(source, false);
      return true;
    }
    function stepPhysics(dt) {
      if (mode === "vr") {
        for (const st of handStates.values()) {
          if (!st.visible || !st.fresh || st.speed < MIN_PUSH_SPEED) continue;
          const rot = rotateY(st.localPos, rigYaw);
          const wx = player.x + rigOffX + rot.x;
          const wy = player.y + rigYOffset + rot.y;
          const wz = player.z + rigOffZ + rot.z;
          if (!palmTouchesWorld(wx, wy, wz)) continue;
          const wv = rotateY(st.handVel, rigYaw);
          applyPushVector(wv.x, wv.y, wv.z, player.grounded, st.source);
        }
      } else if (mode === "desktop") {
        for (let i = 0; i < 2; i++) {
          const vh = vHandState[i];
          if (!vh.held || vh.speed < MIN_PUSH_SPEED) continue;
          if (!palmTouchesWorld(vh.curWorld.x, vh.curWorld.y, vh.curWorld.z)) continue;
          applyPushVector(vh.handVel.x, vh.handVel.y, vh.handVel.z, player.grounded, null);
        }
      }
      // Gravity
      player.vy += GRAVITY * dt;
      if (player.vy < -30) player.vy = -30;
      // Damping: ground friction 6/s, air drag 0.2/s
      if (player.grounded) {
        const hf = Math.exp(-6 * dt);
        player.vx *= hf; player.vz *= hf;
      } else {
        const af = Math.exp(-0.2 * dt);
        player.vx *= af; player.vy *= af; player.vz *= af;
      }
      // Desktop walking input (on the ground, 4 m/s)
      if (mode === "desktop" && player.grounded) {
        let mx = 0, mz = 0;
        const f = ((keys.has("KeyW") || keys.has("ArrowUp")) ? 1 : 0) - ((keys.has("KeyS") || keys.has("ArrowDown")) ? 1 : 0);
        const s = ((keys.has("KeyD") || keys.has("ArrowRight")) ? 1 : 0) - ((keys.has("KeyA") || keys.has("ArrowLeft")) ? 1 : 0);
        if (f) { mx += -Math.sin(yaw) * f; mz += -Math.cos(yaw) * f; }
        if (s) { mx += Math.cos(yaw) * s; mz += -Math.sin(yaw) * s; }
        if (Math.abs(touchWalk.x) > 0.1 || Math.abs(touchWalk.y) > 0.1) {
          const ty = touchWalk.y, tx = touchWalk.x;
          mx += -Math.sin(yaw) * ty + Math.cos(yaw) * tx;
          mz += -Math.cos(yaw) * ty - Math.sin(yaw) * tx;
        }
        const mlen = Math.hypot(mx, mz);
        if (mlen > 0.05) {
          const walk = 4;
          player.vx = (mx / mlen) * walk;
          player.vz = (mz / mlen) * walk;
        }
      }
      // Integrate
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.z += player.vz * dt;
      resolveCapsuleCollisions();
      if (player.grounded) {
        if (Math.abs(player.vy) < 0.05) player.vy = 0;
      }
      // Bots
      for (const bot of bots) botStep(bot, dt, elapsed);
    }

    /* ---------- Desktop / touch input ---------- */

    function resizeDesktop() {
      if (tornDown || !renderer) return;
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || Math.round(w * 9 / 16);
      if (w <= 0 || h <= 0) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      if (mode === "desktop") {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    }
    function onResize() { if (mode === "desktop") resizeDesktop(); }
    function onKeyDown(event) {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (document.activeElement && document.activeElement.isContentEditable)) return;
      ensureAudio();
      const code = event.code;
      if (code === "Space" || code.startsWith("Arrow")) event.preventDefault();
      if (code === "Space") { if (!event.repeat) floorPush(); return; }
      if (code === "KeyR" && !event.repeat) {
        if (finished) resetRound();
        else respawnPlayer();
        return;
      }
      if (code === "KeyP" && !event.repeat) { togglePause(); return; }
      keys.add(code);
    }
    function onKeyUp(event) { keys.delete(event.code); }
    function floorPush() {
      if (finished || paused) return;
      player.vy = Math.max(player.vy, 0) + 5.8;
      const cp = Math.cos(pitch);
      player.vx += -Math.sin(yaw) * cp * 1.2;
      player.vz += -Math.cos(yaw) * cp * 1.2;
      const sp = Math.hypot(player.vx, player.vy, player.vz);
      if (sp > MAX_PLAYER_SPEED) { const s = MAX_PLAYER_SPEED / sp; player.vx *= s; player.vy *= s; player.vz *= s; }
      player.grounded = false;
      soundPush();
    }
    function togglePause() {
      if (finished) return;
      manualPause = !manualPause;
      paused = manualPause || Boolean(document.hidden);
      if (manualPause) resultText = "Paused — press P to resume.";
      else resultText = "";
      updateHud(true);
    }
    function attemptDesktopTag(fromTouch) {
      if (mode !== "desktop" || finished || paused) return;
      const cx = player.x, cy = player.y + EYE_H, cz = player.z;
      const cp = Math.cos(pitch);
      const dirx = -Math.sin(yaw) * cp, diry = Math.sin(pitch), dirz = -Math.cos(yaw) * cp;
      let best = null, bestScore = -1;
      for (const bot of bots) {
        if (bot.frozen > 0) continue;
        const bx = bot.x, by = bot.y + BOT_RADIUS, bz = bot.z;
        const vx = bx - cx, vy = by - cy, vz = bz - cz;
        const dist = Math.hypot(vx, vy, vz);
        if (dist > (fromTouch ? 3.4 : 4.2) || dist < 0.05) continue;
        if (fromTouch) {
          const score = 3.4 - dist;
          if (score > bestScore) { bestScore = score; best = bot; }
          continue;
        }
        const dot = (vx * dirx + vy * diry + vz * dirz) / dist;
        if (dot < 0.9) continue;
        if (dot > bestScore) { bestScore = dot; best = bot; }
      }
      if (best) tagBot(best, null);
    }
    function onPointerDown(event) {
      if (mode !== "desktop") return;
      ensureAudio();
      if (event.pointerType === "mouse") {
        if (event.button === 0) {
          vHandState[0].holding = true;
          attemptDesktopTag(false);
        } else if (event.button === 2) vHandState[1].holding = true;
        try {
          if (document.pointerLockElement !== canvas && typeof canvas.requestPointerLock === "function") {
            const p = canvas.requestPointerLock();
            if (p && typeof p.catch === "function") p.catch(() => {});
          }
        } catch {}
      } else if (event.pointerType === "touch") {
        attemptDesktopTag(true);
      }
      pointerDragging = true;
      lastPointer = { x: event.clientX, y: event.clientY };
      try { canvas.setPointerCapture(event.pointerId); } catch {}
      event.preventDefault();
    }
    function onPointerMove(event) {
      if (mode !== "desktop") return;
      if (document.pointerLockElement === canvas) {
        yaw -= (event.movementX || 0) * 0.0024;
        pitch = clamp(pitch - (event.movementY || 0) * 0.0024, -1.25, 1.25);
      } else if (pointerDragging && lastPointer) {
        const dx = event.clientX - lastPointer.x;
        const dy = event.clientY - lastPointer.y;
        lastPointer = { x: event.clientX, y: event.clientY };
        yaw -= dx * 0.005;
        pitch = clamp(pitch - dy * 0.005, -1.25, 1.25);
      }
    }
    function onPointerUp(event) {
      if (event && event.pointerType === "mouse") {
        if (event.button === 0) vHandState[0].holding = false;
        else if (event.button === 2) vHandState[1].holding = false;
      }
      pointerDragging = false;
      lastPointer = null;
    }
    function onContextMenu(event) { if (mode === "desktop") event.preventDefault(); }
    function onVisibility() {
      const hidden = Boolean(document.hidden);
      paused = hidden || manualPause;
      if (paused) { accumulator = 0; updateHud(true); }
    }
    function attachDesktopListeners() {
      if (desktopListenersOn) return;
      desktopListenersOn = true;
      document.addEventListener("keydown", onKeyDown);
      document.addEventListener("keyup", onKeyUp);
      window.addEventListener("resize", onResize);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerUp);
      canvas.addEventListener("pointerdown", onPointerDown);
      canvas.addEventListener("contextmenu", onContextMenu);
    }
    function detachDesktopListeners() {
      if (!desktopListenersOn) return;
      desktopListenersOn = false;
      try { document.removeEventListener("keydown", onKeyDown); } catch {}
      try { document.removeEventListener("keyup", onKeyUp); } catch {}
      try { window.removeEventListener("resize", onResize); } catch {}
      try { window.removeEventListener("pointermove", onPointerMove); } catch {}
      try { window.removeEventListener("pointerup", onPointerUp); } catch {}
      try { window.removeEventListener("pointercancel", onPointerUp); } catch {}
      try { canvas.removeEventListener("pointerdown", onPointerDown); } catch {}
      try { canvas.removeEventListener("contextmenu", onContextMenu); } catch {}
      try { if (document.pointerLockElement === canvas && document.exitPointerLock) document.exitPointerLock(); } catch {}
      keys.clear();
      pointerDragging = false;
    }
    function installTouchControls() {
      let touch = false;
      try { touch = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window; } catch {}
      if (!touch || !boardWrap) return;
      try {
        if (getComputedStyle(boardWrap).position === "static") boardWrap.style.position = "relative";
        const layer = document.createElement("div");
        layer.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:5;font:600 11px system-ui,sans-serif;";
        const joy = document.createElement("div");
        joy.style.cssText = "position:absolute;left:10px;bottom:10px;width:104px;height:104px;border-radius:50%;background:rgba(15,23,42,.35);border:2px solid rgba(255,255,255,.55);pointer-events:auto;touch-action:none;";
        const knob = document.createElement("div");
        knob.style.cssText = "position:absolute;left:34px;top:34px;width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.75);";
        joy.appendChild(knob);
        layer.appendChild(joy);
        let joyId = null, joyCx = 0, joyCy = 0;
        function joySet(ev) {
          const dx = ev.clientX - joyCx, dy = ev.clientY - joyCy;
          const max = 34;
          const len = Math.hypot(dx, dy) || 1;
          const k = Math.min(1, len / max);
          const nx = (dx / len) * k, ny = (dy / len) * k;
          touchWalk.x = nx;
          touchWalk.y = -ny;
          knob.style.transform = `translate(${nx * 26}px, ${ny * 26}px)`;
        }
        joy.addEventListener("pointerdown", (ev) => {
          joyId = ev.pointerId;
          const r = joy.getBoundingClientRect();
          joyCx = r.left + r.width / 2; joyCy = r.top + r.height / 2;
          try { joy.setPointerCapture(ev.pointerId); } catch {}
          ensureAudio();
          joySet(ev);
          ev.preventDefault(); ev.stopPropagation();
        });
        joy.addEventListener("pointermove", (ev) => { if (ev.pointerId === joyId) { joySet(ev); ev.preventDefault(); ev.stopPropagation(); } });
        function joyEnd(ev) {
          if (ev.pointerId !== joyId) return;
          joyId = null; touchWalk.x = 0; touchWalk.y = 0; knob.style.transform = "";
        }
        joy.addEventListener("pointerup", joyEnd);
        joy.addEventListener("pointercancel", joyEnd);
        function mkBtn(label, style, down, up) {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = label;
          b.style.cssText = "position:absolute;pointer-events:auto;touch-action:none;min-width:52px;min-height:40px;border-radius:10px;border:1px solid rgba(255,255,255,.6);background:rgba(15,23,42,.55);color:#fff;font:700 11px system-ui,sans-serif;padding:0 8px;" + (style || "");
          b.addEventListener("pointerdown", (ev) => { ensureAudio(); try { b.setPointerCapture(ev.pointerId); } catch {} if (down) down(); ev.preventDefault(); ev.stopPropagation(); });
          b.addEventListener("pointerup", (ev) => { if (up) up(); ev.preventDefault(); ev.stopPropagation(); });
          b.addEventListener("pointercancel", (ev) => { if (up) up(); });
          layer.appendChild(b);
          return b;
        }
        mkBtn("PUSH", "right:10px;bottom:112px;", () => floorPush(), null);
        mkBtn("L", "right:74px;bottom:10px;", () => { vHandState[0].holding = true; }, () => { vHandState[0].holding = false; });
        mkBtn("R", "right:10px;bottom:10px;", () => { vHandState[1].holding = true; }, () => { vHandState[1].holding = false; });
        mkBtn("TAG", "right:138px;bottom:10px;", () => attemptDesktopTag(true), null);
        mkBtn("RST", "right:10px;top:8px;", () => respawnPlayer(), null);
        mkBtn("II", "right:60px;top:8px;", () => togglePause(), null);
        boardWrap.appendChild(layer);
        touchControls = layer;
      } catch {}
    }
    function updateVirtualHands(dt) {
      const step = clamp(dt, 1 / 120, 0.05);
      const eye = player.y + EYE_H;
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const fx = -Math.sin(yaw) * cp, fy = sp, fz = -Math.cos(yaw) * cp;
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      for (let i = 0; i < 2; i++) {
        const vh = vHandState[i];
        const side = i === 0 ? -1 : 1;
        vh.held = vh.holding;
        const target = vh.held ? 1 : 0;
        const rate = 1 / 0.12;
        if (vh.progress < target) vh.progress = Math.min(target, vh.progress + rate * dt);
        else if (vh.progress > target) vh.progress = Math.max(target, vh.progress - rate * dt);
        const swing = vh.progress;
        const ox = side * (0.26 + 0.05 * swing);
        const oy = -0.32 - 0.52 * swing;
        const oz = -0.55 - 0.42 * swing;
        const wx = player.x + rx * ox + fx * (-oz);
        const wy = eye + oy + fy * (-oz);
        const wz = player.z + rz * ox + fz * (-oz);
        const world = tmpV.set(wx, wy, wz);
        vHands[i].visible = true;
        vHands[i].position.set(ox, oy, oz);
        vHands[i].rotation.set(swing ? 0.9 : 0.15, 0, 0);
        if (!vh.hasPrev) {
          vh.prevWorld.copy(world);
          vh.hasPrev = true;
          vh.handVel.set(0, 0, 0);
          vh.speed = 0;
        } else {
          vh.handVel.set((world.x - vh.prevWorld.x) / step, (world.y - vh.prevWorld.y) / step, (world.z - vh.prevWorld.z) / step);
          let sp2 = vh.handVel.length();
          if (sp2 > MAX_HAND_SPEED) { vh.handVel.multiplyScalar(MAX_HAND_SPEED / sp2); sp2 = MAX_HAND_SPEED; }
          vh.speed = sp2;
          vh.prevWorld.copy(world);
        }
        vh.curWorld.x = wx; vh.curWorld.y = wy; vh.curWorld.z = wz;
      }
    }

    /* ---------- XR input ---------- */

    function onInputSourcesChange(event) {
      try {
        if (event && event.added) {
          for (const src of event.added) {
            const st = handStates.get(src);
            if (st) st.hasPrev = false;
          }
        }
        if (event && event.removed) {
          for (const src of event.removed) {
            const st = handStates.get(src);
            if (st) st.fresh = false;
          }
        }
      } catch {}
    }
    function onSelect() {
      if (finished) resetRound();
    }
    function updateVrInput(frameData) {
      if (!xrSession || !frameData || !xrRefSpace) return;
      const now = performance.now();
      const activeSources = new Set();
      let sources = [];
      try { sources = Array.from(xrSession.inputSources || []); } catch { sources = []; }
      for (const st of handStates.values()) st.fresh = false;
      for (const source of sources) {
        if (!source || source.targetRayMode === "gaze") continue;
        const hand = source.hand && typeof source.hand.get === "function" ? source.hand : null;
        const gripSpace = source.gripSpace || null;
        if (!hand && !gripSpace) continue;
        activeSources.add(source);
        let st = handStates.get(source);
        if (!st) { st = createHandState(source); handStates.set(source, st); }
        let got = false;
        let kind = "";
        let px = 0, py = 0, pz = 0;
        let quat = null;
        if (hand) {
          const wrist = hand.get("wrist");
          const mcp = hand.get("middle-finger-metacarpal");
          if (wrist && mcp) {
            let wp = null, mp = null;
            try {
              wp = frameData.getJointPose(wrist, xrRefSpace);
              mp = frameData.getJointPose(mcp, xrRefSpace);
            } catch {}
            if (wp && mp) {
              px = (wp.transform.position.x + mp.transform.position.x) / 2;
              py = (wp.transform.position.y + mp.transform.position.y) / 2;
              pz = (wp.transform.position.z + mp.transform.position.z) / 2;
              kind = "hand";
              got = true;
            }
          }
        } else if (gripSpace) {
          let pose = null;
          try { pose = frameData.getPose(gripSpace, xrRefSpace); } catch {}
          if (pose) {
            px = pose.transform.position.x;
            py = pose.transform.position.y;
            pz = pose.transform.position.z;
            quat = pose.transform.orientation;
            kind = "controller";
            got = true;
          }
        }
        if (got) {
          const dtClamped = Math.max(1 / 120, lastDt || 1 / 60);
          if (st.hasPrev) {
            st.handVel.set((px - st.prevLocal.x) / dtClamped, (py - st.prevLocal.y) / dtClamped, (pz - st.prevLocal.z) / dtClamped);
            let sp = st.handVel.length();
            if (sp > MAX_HAND_SPEED) { st.handVel.multiplyScalar(MAX_HAND_SPEED / sp); sp = MAX_HAND_SPEED; }
            st.speed = sp;
          } else {
            st.handVel.set(0, 0, 0);
            st.speed = 0;
            st.hasPrev = true;
          }
          st.prevLocal.set(px, py, pz);
          placeHandState(st, kind, px, py, pz, quat);
          if (kind === "hand") {
            const tipNames = ["thumb-tip", "index-finger-tip", "middle-finger-tip", "ring-finger-tip", "pinky-finger-tip"];
            for (let i = 0; i < tipNames.length; i++) {
              const joint = hand.get(tipNames[i]);
              let tp = null;
              if (joint) { try { tp = frameData.getJointPose(joint, xrRefSpace); } catch {} }
              const tip = st.tips[i];
              if (tp) {
                tip.visible = true;
                tip.position.set(tp.transform.position.x - px, tp.transform.position.y - py, tp.transform.position.z - pz);
              } else tip.visible = false;
            }
          }
          st.fresh = true;
          st.visible = true;
          st.lastSeen = now;
          // Controllers: Y/B/A/X button = respawn; right thumbstick = snap turn
          if (kind === "controller") {
            const gp = source.gamepad;
            if (gp) {
              const btns = gp.buttons || [];
              for (const idx of [4, 5]) {
                const pressed = Boolean(btns[idx] && (btns[idx].pressed || btns[idx].value > 0.5));
                const key = source.handedness + idx;
                if (pressed && !prevButtons.has(key)) {
                  if (!finished && !paused) respawnPlayer();
                }
                if (pressed) prevButtons.add(key); else prevButtons.delete(key);
              }
              const axes = gp.axes || [];
              const sx = axes.length >= 4 ? axes[2] : (axes.length >= 2 ? axes[0] : 0);
              if (snapCooldown <= 0 && Math.abs(sx) > 0.6 && source.handedness === "right") {
                rigYaw += sx > 0 ? -Math.PI / 6 : Math.PI / 6;
                rig.rotation.y = rigYaw;
                snapCooldown = 0.3;
              }
            }
          }
          // Palm tag: within 0.55 m of bot center
          if (!finished && !paused) {
            const rot = rotateY(st.localPos, rigYaw);
            const wx = player.x + rigOffX + rot.x;
            const wy = player.y + rigYOffset + rot.y;
            const wz = player.z + rigOffZ + rot.z;
            for (const bot of bots) {
              if (bot.frozen > 0) continue;
              const dx = wx - bot.x, dy = wy - (bot.y + BOT_RADIUS), dz = wz - bot.z;
              if (dx * dx + dy * dy + dz * dz <= 0.55 * 0.55) { tagBot(bot, source); break; }
            }
          }
        }
      }
      for (const [source, st] of handStates) {
        if (st.fresh) continue;
        st.speed = 0;
        if (st.visible && now - st.lastSeen > 300) {
          hideHandState(st);
          if (!activeSources.has(source)) {
            try { rig.remove(st.group); } catch {}
            try { st.mat.dispose(); } catch {}
            try { st.group.remove(st.palm, st.ctrl); } catch {}
            handStates.delete(source);
          }
        }
      }
    }
    function updateHudPose(frameData) {
      if (!hudGroup || !xrRefSpace || !frameData) return;
      let pose = null;
      try { pose = frameData.getViewerPose(xrRefSpace); } catch {}
      if (!pose) return;
      const t = pose.transform;
      if (firstXrFrame) {
        firstXrFrame = false;
        // Center the body under the headset at the spawn point.
        rigOffX = -t.position.x;
        rigOffZ = -t.position.z;
      }
      hudGroup.position.set(t.position.x, t.position.y, t.position.z);
      hudGroup.quaternion.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w);
    }

    /* ---------- Frame loop ---------- */

    let lastDt = 1 / 60;
    function frame(time, frameData) {
      if (tornDown || !renderer) return;
      const dt = lastTime ? clamp((time - lastTime) / 1000, 0.001, 0.05) : 0.016;
      lastTime = time;
      lastDt = dt;
      if (paused) {
        renderer.render(scene, camera);
        return;
      }
      snapCooldown = Math.max(0, snapCooldown - dt);
      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (mode === "vr") {
        if (frameData) {
          updateVrInput(frameData);
          updateHudPose(frameData);
        }
      } else if (mode === "desktop") {
        updateVirtualHands(dt);
        camera.position.set(0, EYE_H, 0);
        camera.rotation.set(pitch, yaw, 0);
        // bots can also be tag-hit by a swung virtual hand
        for (let i = 0; i < 2; i++) {
          const vh = vHandState[i];
          if (vh.held && vh.speed >= 2.5 && vh.curWorld) {
            for (const bot of bots) {
              if (bot.frozen > 0) continue;
              const dx = vh.curWorld.x - bot.x, dy = vh.curWorld.y - (bot.y + BOT_RADIUS), dz = vh.curWorld.z - bot.z;
              if (dx * dx + dy * dy + dz * dz <= (0.55 * 0.55)) { tagBot(bot, null); break; }
            }
          }
        }
      }
      accumulator += dt;
      let steps = 0;
      while (accumulator >= FIXED_DT && steps < 5 && !finished) {
        stepPhysics(FIXED_DT);
        if (!finished) elapsed += FIXED_DT;
        accumulator -= FIXED_DT;
        steps++;
      }
      if (finished) accumulator = 0;
      // Visual sync
      if (mode === "vr") {
        rig.position.set(player.x + rigOffX, player.y + rigYOffset, player.z + rigOffZ);
      } else {
        rig.position.set(player.x, player.y, player.z);
      }
      for (const bot of bots) {
        bot.group.position.set(bot.x, bot.y + BOT_RADIUS, bot.z);
        if (bot.frozen > 0) bot.group.rotation.y += dt * 4;
      }
      if (hudGroup) hudGroup.visible = mode === "vr";
      updateHud(false);
      renderer.render(scene, camera);
    }

    /* ---------- Lifecycle ---------- */

    function disposeAll() {
      if (finalCleanupDone) return;
      finalCleanupDone = true;
      try { renderer.setAnimationLoop(null); } catch {}
      detachDesktopListeners();
      try { document.removeEventListener("visibilitychange", onVisibility); } catch {}
      if (touchControls && touchControls.parentNode) { try { touchControls.parentNode.removeChild(touchControls); } catch {} }
      touchControls = null;
      for (const st of handStates.values()) {
        try { rig.remove(st.group); } catch {}
      }
      handStates.clear();
      for (const item of disposables) {
        try { if (item && typeof item.dispose === "function") item.dispose(); } catch {}
      }
      disposables.length = 0;
      if (audioCtx) { try { const p = audioCtx.close(); if (p && p.catch) p.catch(() => {}); } catch {} audioCtx = null; }
      try { renderer.xr.enabled = false; } catch {}
      try { renderer.dispose(); } catch {}
      try { if (typeof renderer.forceContextLoss === "function") renderer.forceContextLoss(); } catch {}
      try { if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas); } catch {}
    }
    function detachXr(session) {
      if (!session) return;
      try { session.removeEventListener("end", onXrEnd); } catch {}
      try { session.removeEventListener("inputsourceschange", onInputSourcesChange); } catch {}
      try { session.removeEventListener("select", onSelect); } catch {}
    }
    function destroy(endSession) {
      if (tornDown) return;
      tornDown = true;
      const session = xrSession;
      xrSession = null;
      if (endSession && session) {
        try { const p = session.end(); if (p && typeof p.catch === "function") p.catch(() => {}); } catch {}
      }
      detachXr(session);
      xrRefSpace = null;
      disposeAll();
    }
    function onXrEnd() {
      if (tornDown) return;
      tornDown = true;
      const session = xrSession;
      xrSession = null;
      detachXr(session);
      xrRefSpace = null;
      disposeAll();
      if (options && typeof options.onSessionEnded === "function") options.onSessionEnded();
    }

    function startDesktop() {
      mode = "desktop";
      rigYOffset = 0; rigOffX = 0; rigOffZ = 0; rigYaw = 0;
      rig.rotation.set(0, 0, 0);
      camera.position.set(0, EYE_H, 0);
      camera.rotation.set(0, 0, 0);
      vHands[0].visible = true;
      vHands[1].visible = true;
      ensureAudio();
      attachDesktopListeners();
      document.addEventListener("visibilitychange", onVisibility);
      installTouchControls();
      paused = Boolean(document.hidden);
      resizeDesktop();
      resetRound();
      renderer.setAnimationLoop(frame);
    }

    async function startVr(session) {
      xrSession = session;
      session.addEventListener("end", onXrEnd);
      session.addEventListener("inputsourceschange", onInputSourcesChange);
      session.addEventListener("select", onSelect);
      document.addEventListener("visibilitychange", onVisibility);
      paused = Boolean(document.hidden);
      ensureAudio();
      let space = null;
      let refType = "local-floor";
      try {
        space = await session.requestReferenceSpace("local-floor");
      } catch {
        refType = "local";
        space = await session.requestReferenceSpace("local");
      }
      xrRefSpace = space;
      rigYOffset = refType === "local" ? 1.6 : 0;
      renderer.xr.setReferenceSpaceType(refType);
      await renderer.xr.setSession(session);
      try { if (space) renderer.xr.setReferenceSpace(space); } catch {}
      if (tornDown) return;
      mode = "vr";
      firstXrFrame = true;
      vHands[0].visible = false;
      vHands[1].visible = false;
      hudGroup.visible = true;
      renderer.setSize(window.innerWidth || 640, window.innerHeight || 360, false);
      resetRound();
      renderer.setAnimationLoop(frame);
    }

    return {
      startDesktop,
      startVr,
      restart() { resetRound(); },
      destroy(endSession) { destroy(endSession !== false); }
    };
  }

  window.NexusVR = { mount, stop };
})();

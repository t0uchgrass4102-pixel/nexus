/* Nexus Gorilla Tag — 3D hand-slap parkour game (2.6.4).
   Original code with simple box shapes; Three.js is vendored locally and loaded only when
   the game card is opened. Camera hand tracking runs on-device with plain JavaScript pixels. */
(function () {
  "use strict";

  let active = null;
  let threePromise = null;

  function loadThree() {
    if (threePromise) return threePromise;
    const url = new URL("vendor/three.module.min.js", document.baseURI).href;
    threePromise = import(url).catch((err) => { threePromise = null; throw err; });
    return threePromise;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function cameraErrorText(err) {
    const name = err && err.name ? String(err.name) : "";
    if (name === "NotAllowedError" || name === "SecurityError") return "Camera permission was blocked. Allow the camera for this page and press Start Camera & Play again. W/A/S/D + Space still work on a keyboard.";
    if (name === "NotFoundError" || name === "DevicesNotFoundError") return "No camera was found on this device. W/A/S/D + Space still work on a keyboard, or use the on-screen buttons on a touch screen.";
    if (name === "NotReadableError" || name === "TrackStartError") return "The camera is busy in another app. Close it and press Start Camera & Play again.";
    if (name === "TimeoutError") return "The camera did not answer. Your browser may be blocking it — press Start Camera & Play to try again.";
    return "The camera could not start. Check camera permission and try again — W/A/S/D + Space still work on a keyboard.";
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

    const wrap = document.createElement("div");
    wrap.className = "gt-wrap";
    wrap.innerHTML = `
      <div class="gt-head">
        <strong class="gt-title">Gorilla Tag</strong>
        <button type="button" class="btn btn-sm" data-gt-reset>Reset Spawn</button>
        <button type="button" class="btn btn-sm" data-gt-back>Back</button>
      </div>
      <div class="gt-layout">
        <div class="gt-arena">
          <div class="gt-arena-head"><span>3D Locomotion Sandbox (First-Person Arm Rig)</span><span class="gt-pos" id="gtPos">Pos: 0.0, 1.6, 4.0</span></div>
          <div class="gt-viewport" id="gtViewport">
            <div class="gt-overlay">
              <strong>HOW TO MOVE WITH HANDS:</strong><br>
              • <b>Swing either hand DOWN fast</b> = Push off ground &amp; launch forward/up<br>
              • <b>Move hands LEFT or RIGHT</b> = Steer camera turn<br>
              • <b>Make a FIST / PINCH</b> = Mid-air grip boost<br>
              • <i>Backup Keys: W/A/S/D + Spacebar also work</i>
            </div>
            <div class="gt-loading" id="gtLoading">Loading Gorilla Tag…</div>
          </div>
        </div>
        <div class="gt-sensor">
          <div class="gt-sensor-head"><span>Optical Hand Sensor</span><span id="gtStatus">Idle</span></div>
          <button type="button" class="btn btn-primary gt-start" id="gtStartBtn" disabled>Start Camera &amp; Play</button>
          <div class="gt-cam"><canvas id="gtHandCanvas" width="480" height="360" aria-label="Camera hand tracking preview"></canvas></div>
          <div class="gt-stats">
            <div class="gt-stat"><strong>LEFT HAND</strong><div id="gtLeftInfo">Offline</div></div>
            <div class="gt-stat"><strong>RIGHT HAND</strong><div id="gtRightInfo">Offline</div></div>
          </div>
          <div class="gt-sliders">
            <label>Launch Power: <span id="gtPowerVal">1.4x</span>
              <input type="range" id="gtPowerSlider" min="0.6" max="2.5" step="0.1" value="1.4">
            </label>
            <label>Turn Sensitivity: <span id="gtTurnVal">1.2x</span>
              <input type="range" id="gtTurnSlider" min="0.4" max="2.5" step="0.1" value="1.2">
            </label>
          </div>
          <pre class="gt-log" id="gtLog">{ "sensor": "waiting_for_camera" }</pre>
          <p class="gt-msg" id="gtMsg">Hold your hands in front of the camera to play. Camera tracking runs on this device only — nothing is uploaded. Keyboard W/A/S/D + Space also works.</p>
        </div>
      </div>`;
    stage.appendChild(wrap);

    const els = {
      viewport: wrap.querySelector("#gtViewport"),
      loading: wrap.querySelector("#gtLoading"),
      pos: wrap.querySelector("#gtPos"),
      status: wrap.querySelector("#gtStatus"),
      startBtn: wrap.querySelector("#gtStartBtn"),
      handCanvas: wrap.querySelector("#gtHandCanvas"),
      leftInfo: wrap.querySelector("#gtLeftInfo"),
      rightInfo: wrap.querySelector("#gtRightInfo"),
      powerVal: wrap.querySelector("#gtPowerVal"),
      turnVal: wrap.querySelector("#gtTurnVal"),
      powerSlider: wrap.querySelector("#gtPowerSlider"),
      turnSlider: wrap.querySelector("#gtTurnSlider"),
      log: wrap.querySelector("#gtLog"),
      msg: wrap.querySelector("#gtMsg"),
      resetBtn: wrap.querySelector("[data-gt-reset]"),
      backBtn: wrap.querySelector("[data-gt-back]")
    };

    let destroyed = false;
    let game = null;
    let loading = false;
    let camera = { on: false, starting: false, startId: 0, stream: null, video: null };

    function setStatus(text) { if (els.status) els.status.textContent = text; }
    function setMsg(text) { if (els.msg) els.msg.textContent = text; }

    els.powerSlider.addEventListener("input", () => { els.powerVal.textContent = els.powerSlider.value + "x"; });
    els.turnSlider.addEventListener("input", () => { els.turnVal.textContent = els.turnSlider.value + "x"; });
    els.resetBtn.addEventListener("click", () => { if (game) game.resetSpawn(); });
    els.backBtn.addEventListener("click", () => {
      stop();
      if (handlers && typeof handlers.back === "function") handlers.back();
    });

    function stopCameraStream(stream) {
      try { if (stream) stream.getTracks().forEach(t => t.stop()); } catch {}
    }
    function stopCamera() {
      camera.startId += 1;
      camera.on = false;
      camera.starting = false;
      stopCameraStream(camera.stream);
      camera.stream = null;
      if (camera.video) {
        try {
          camera.video.pause();
          camera.video.srcObject = null;
          if (camera.video.parentNode) camera.video.parentNode.removeChild(camera.video);
        } catch {}
        camera.video = null;
      }
    }

    async function startCamera() {
      if (destroyed || camera.on || camera.starting) return;
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
        setStatus("Camera blocked");
        setMsg("This browser did not offer a camera. W/A/S/D + Space still work on a keyboard, or use the on-screen buttons on a touch screen.");
        return;
      }
      camera.starting = true;
      const myId = ++camera.startId;
      els.startBtn.disabled = true;
      els.startBtn.textContent = "Starting Camera…";
      setStatus("Starting Camera…");
      let stream;
      try {
        const gum = navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 360 } }, audio: false });
        gum.then((s) => { if (myId !== camera.startId || destroyed) stopCameraStream(s); }).catch(() => {});
        stream = await Promise.race([
          gum,
          new Promise((_, reject) => setTimeout(() => reject({ name: "TimeoutError" }), 10000))
        ]);
      } catch (err) {
        if (myId === camera.startId) {
          camera.startId += 1;
          camera.starting = false;
          els.startBtn.disabled = false;
          els.startBtn.textContent = "Start Camera & Play";
          setStatus("Camera blocked");
          setMsg(cameraErrorText(err));
          if (game) game.redrawCameraPreview();
        }
        return;
      }
      if (destroyed || myId !== camera.startId) {
        stopCameraStream(stream);
        return;
      }
      let video;
      try {
        video = document.createElement("video");
        video.playsInline = true;
        video.muted = true;
        video.autoplay = true;
        video.srcObject = stream;
        video.style.display = "none";
        document.body.appendChild(video);
        try { await video.play(); } catch {}
      } catch (err) {
        stopCameraStream(stream);
        if (myId === camera.startId) {
          camera.startId += 1;
          camera.starting = false;
          els.startBtn.disabled = false;
          els.startBtn.textContent = "Start Camera & Play";
          setStatus("Camera blocked");
          setMsg(cameraErrorText(err));
        }
        return;
      }
      if (destroyed || myId !== camera.startId) { stopCameraStream(stream); try { video.remove(); } catch {} return; }
      camera.on = true;
      camera.starting = false;
      camera.stream = stream;
      camera.video = video;
      els.startBtn.textContent = "Camera Active";
      els.startBtn.disabled = true;
      setStatus("Tracking Live");
      setMsg("Swing either hand down fast to push off the ground and launch forward. Move hands left or right to steer, and make a fist or pinch for a mid-air grip boost. W/A/S/D + Space also work.");
    }
    els.startBtn.addEventListener("click", startCamera);

    async function ensureGame() {
      if (destroyed || game || loading) return;
      loading = true;
      els.startBtn.disabled = true;
      els.loading.hidden = false;
      els.loading.textContent = "Loading Gorilla Tag…";
      const oldError = els.viewport.querySelector(".gt-error");
      if (oldError) oldError.remove();
      let THREE;
      try {
        THREE = await loadThree();
      } catch {
        loading = false;
        if (destroyed) return;
        els.loading.hidden = true;
        const box = document.createElement("div");
        box.className = "gt-error";
        box.innerHTML = `<strong>Gorilla Tag could not load its 3D engine.</strong><p>Check your connection and try again.</p><button type="button" class="btn btn-sm btn-primary" data-gt-retry>Retry</button>`;
        els.viewport.appendChild(box);
        const retry = box.querySelector("[data-gt-retry]");
        if (retry) retry.addEventListener("click", () => { ensureGame(); });
        setStatus("Could not load");
        return;
      }
      if (destroyed) { loading = false; return; }
      try {
        game = createGame(THREE, els, {
          getCamera: () => camera,
          setStatus
        });
        els.loading.hidden = true;
        els.startBtn.disabled = false;
        loading = false;
      } catch {
        loading = false;
        els.loading.hidden = true;
        setStatus("Could not start");
        setMsg("Gorilla Tag could not start its 3D view. Check your browser's WebGL support and try again.");
      }
    }
    ensureGame();

    active = {
      destroy() {
        if (destroyed) return;
        destroyed = true;
        stopCamera();
        if (game) { try { game.destroy(); } catch {} game = null; }
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (stage) stage.textContent = "";
      }
    };
  }

  /* ---------- Game runtime ---------- */

  function createGame(THREE, els, hooks) {
    const disposables = [];
    const trackDispose = (item) => { if (item && typeof item.dispose === "function") disposables.push(item); return item; };
    const getCamera = hooks.getCamera;
    const setStatus = hooks.setStatus;
    const viewport = els.viewport;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x7ec8e3);
    scene.fog = new THREE.Fog(0x7ec8e3, 25, 110);

    const camera = new THREE.PerspectiveCamera(75, 16 / 10, 0.1, 200);
    scene.add(camera);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.domElement.className = "gt-canvas";
    viewport.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const sun = new THREE.DirectionalLight(0xfff5d6, 0.9);
    sun.position.set(20, 40, 15);
    scene.add(sun);

    const groundGeo = trackDispose(new THREE.PlaneGeometry(160, 160));
    const groundMat = trackDispose(new THREE.MeshLambertMaterial({ color: 0x3b7a3e }));
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const platforms = [];
    function addBox(x, y, z, w, h, d, color) {
      const geo = trackDispose(new THREE.BoxGeometry(w, h, d));
      const mat = trackDispose(new THREE.MeshLambertMaterial({ color }));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      platforms.push({
        minX: x - w / 2, maxX: x + w / 2,
        minZ: z - d / 2, maxZ: z + d / 2,
        topY: y + h / 2
      });
    }
    addBox(0, 0.5, -8, 6, 1, 6, 0x7c5838);
    addBox(0, 1.4, -15, 5, 2.8, 5, 0x8d6744);
    addBox(7, 2.3, -21, 5, 4.6, 5, 0x6d4c30);
    addBox(14, 3.2, -14, 5, 6.4, 5, 0x8d6744);
    addBox(-8, 1.8, -18, 5, 3.6, 5, 0x6d4c30);
    addBox(-15, 3.0, -10, 6, 6.0, 6, 0x528b42);
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const dist = 28 + (i % 3) * 10;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      addBox(tx, 6, tz, 2.2, 12, 2.2, 0x5c3c24);
      addBox(tx, 12.5, tz, 8, 3, 8, 0x2d6a32);
    }

    // First-person gorilla arms with simple fists at the ends.
    const armMat = trackDispose(new THREE.MeshLambertMaterial({ color: 0x3b281c }));
    const fistMat = trackDispose(new THREE.MeshLambertMaterial({ color: 0x2a1c13 }));
    const armGeo = trackDispose(new THREE.BoxGeometry(0.18, 0.18, 0.7));
    const fistGeo = trackDispose(new THREE.SphereGeometry(0.115, 10, 8));
    const leftArm = new THREE.Mesh(armGeo, armMat);
    const rightArm = new THREE.Mesh(armGeo, armMat);
    const leftFist = new THREE.Mesh(fistGeo, fistMat);
    const rightFist = new THREE.Mesh(fistGeo, fistMat);
    leftFist.position.set(0, 0, -0.4);
    rightFist.position.set(0, 0, -0.4);
    leftArm.add(leftFist);
    rightArm.add(rightFist);
    const LEFT_ARM_X = -0.42, RIGHT_ARM_X = 0.42, ARM_Y = -0.35;
    leftArm.position.set(LEFT_ARM_X, ARM_Y, -0.5);
    rightArm.position.set(RIGHT_ARM_X, ARM_Y, -0.5);
    camera.add(leftArm);
    camera.add(rightArm);

    const player = {
      pos: new THREE.Vector3(0, 1.6, 4),
      vel: new THREE.Vector3(0, 0, 0),
      yaw: 0,
      grounded: true,
      eyeHeight: 1.6
    };
    function resetSpawn() {
      player.pos.set(0, 1.6, 4);
      player.vel.set(0, 0, 0);
      player.yaw = 0;
      player.grounded = true;
    }

    const keys = Object.create(null);
    const touch = { forward: false, left: false, right: false, jump: false };
    function isTyping() {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable === true;
    }
    function onKeyDown(e) {
      if (isTyping()) return;
      const code = e.code;
      if (code === "Space" || code.startsWith("Arrow")) e.preventDefault();
      keys[code] = true;
    }
    function onKeyUp(e) { keys[e.code] = false; }
    function onBlur() { for (const k in keys) keys[k] = false; }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    // On-screen fallback buttons for touch screens.
    function installTouchControls() {
      let coarse = false;
      try { coarse = window.matchMedia("(pointer: coarse)").matches || ("ontouchstart" in window); } catch {}
      if (!coarse) return;
      const bar = document.createElement("div");
      bar.className = "gt-touch";
      bar.innerHTML = `<button type="button" data-gt-turn="left" aria-label="Turn left">◀</button><button type="button" data-gt-go>GO</button><button type="button" data-gt-jump>PUSH</button><button type="button" data-gt-turn="right" aria-label="Turn right">▶</button>`;
      viewport.appendChild(bar);
      const bindHold = (btn, on, off) => {
        btn.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); try { btn.setPointerCapture(e.pointerId); } catch {} on(); });
        btn.addEventListener("pointerup", (e) => { e.preventDefault(); e.stopPropagation(); off(); });
        btn.addEventListener("pointercancel", () => off());
        btn.addEventListener("pointerleave", () => off());
      };
      const go = bar.querySelector("[data-gt-go]");
      if (go) bindHold(go, () => { touch.forward = true; }, () => { touch.forward = false; });
      const left = bar.querySelector('[data-gt-turn="left"]');
      if (left) bindHold(left, () => { touch.left = true; }, () => { touch.left = false; });
      const right = bar.querySelector('[data-gt-turn="right"]');
      if (right) bindHold(right, () => { touch.right = true; }, () => { touch.right = false; });
      const jump = bar.querySelector("[data-gt-jump]");
      if (jump) {
        const press = (e) => { e.preventDefault(); e.stopPropagation(); touch.jump = true; };
        jump.addEventListener("pointerdown", press);
        jump.addEventListener("pointerup", (e) => { e.preventDefault(); e.stopPropagation(); });
      }
    }
    installTouchControls();

    /* ---------- Camera hand tracking (on-device pixels) ---------- */

    const handCanvas = els.handCanvas;
    const hctx = handCanvas ? handCanvas.getContext("2d") : null;
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 160;
    sampleCanvas.height = 120;
    const sctx = sampleCanvas.getContext("2d", { willReadFrequently: true });
    const hands = {
      left: { active: false, x: 0, y: 0, prevY: 0, grip: false, cooldown: 0, baseline: 0, lastSeen: 0 },
      right: { active: false, x: 0, y: 0, prevY: 0, grip: false, cooldown: 0, baseline: 0, lastSeen: 0 }
    };
    let lastSampleAt = 0;
    let lastLogAt = 0;

    function detectBlobs(video) {
      const w = 160, h = 120;
      try { sctx.drawImage(video, 0, 0, w, h); } catch { return []; }
      let data;
      try { data = sctx.getImageData(0, 0, w, h).data; } catch { return []; }
      let lx = 0, ly = 0, ln = 0, rx = 0, ry = 0, rn = 0;
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const i = (y * w + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          if (r < 70 || g < 30 || b < 15 || r < g || r < b) continue;
          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
          if (cb < 77 || cb > 130 || cr < 133 || cr > 175) continue;
          const mx = (w - 1 - x) / w;
          const my = y / h;
          if (mx < 0.5) { lx += mx; ly += my; ln++; }
          else { rx += mx; ry += my; rn++; }
        }
      }
      const total = (w / 2) * (h / 2);
      const out = [];
      if (ln > 45 && ln / total < 0.55) out.push({ x: lx / ln, y: ly / ln, size: ln / total });
      if (rn > 45 && rn / total < 0.55) out.push({ x: rx / rn, y: ry / rn, size: rn / total });
      out.sort((a, b) => a.x - b.x);
      return out;
    }

    function applyHandImpulse(side, downSpeed, isGrip) {
      const power = parseFloat(els.powerSlider.value) || 1.4;
      const base = Math.min(downSpeed * 2.4 * power + 1.2, 16);
      let launch = base;
      if (!player.grounded) launch = base * (isGrip ? 0.9 : 0.45);
      if (!(launch > 0)) return;
      const fwdX = -Math.sin(player.yaw);
      const fwdZ = -Math.cos(player.yaw);
      player.vel.x += fwdX * launch * 0.62;
      player.vel.z += fwdZ * launch * 0.62;
      player.vel.y = Math.max(player.vel.y, launch * 0.58);
      player.grounded = false;
    }

    function drawCameraPreview(blobs) {
      if (!hctx) return;
      const cam = getCamera();
      const W = handCanvas.width, H = handCanvas.height;
      hctx.clearRect(0, 0, W, H);
      if (cam.on && cam.video) {
        try {
          hctx.save();
          hctx.translate(W, 0);
          hctx.scale(-1, 1);
          hctx.drawImage(cam.video, 0, 0, W, H);
          hctx.restore();
        } catch {}
        hctx.fillStyle = "rgba(11, 15, 20, 0.18)";
        hctx.fillRect(0, 0, W, H);
        const colors = { left: "#00e5ff", right: "#00e676" };
        for (const b of blobs) {
          const side = b.x < 0.5 ? "left" : "right";
          const px = b.x * W, py = b.y * H;
          hctx.strokeStyle = colors[side];
          hctx.lineWidth = 3;
          hctx.beginPath();
          hctx.arc(px, py, 18, 0, Math.PI * 2);
          hctx.stroke();
          hctx.fillStyle = colors[side];
          hctx.beginPath();
          hctx.arc(px, py, 5, 0, Math.PI * 2);
          hctx.fill();
          hctx.font = "700 11px system-ui, sans-serif";
          hctx.fillText(side === "left" ? "LEFT" : "RIGHT", Math.min(W - 40, Math.max(4, px - 16)), Math.max(14, py - 24));
        }
      } else {
        hctx.fillStyle = "#090d12";
        hctx.fillRect(0, 0, W, H);
        hctx.fillStyle = "#8b9bb0";
        hctx.font = "600 14px system-ui, sans-serif";
        hctx.textAlign = "center";
        hctx.fillText("Camera off — press Start Camera & Play", W / 2, H / 2);
        hctx.textAlign = "start";
      }
    }
    function redrawCameraPreview() { drawCameraPreview([]); }
    redrawCameraPreview();

    function updateHands(now) {
      const cam = getCamera();
      if (!cam.on || !cam.video) return;
      if (now - lastSampleAt < 33) return;
      const dtSample = lastSampleAt ? Math.min(0.2, Math.max(0.02, (now - lastSampleAt) / 1000)) : 0.033;
      lastSampleAt = now;
      const blobs = detectBlobs(cam.video);
      drawCameraPreview(blobs);

      const found = { left: null, right: null };
      if (blobs.length === 1) found[blobs[0].x < 0.5 ? "left" : "right"] = blobs[0];
      else if (blobs.length >= 2) { found.left = blobs[0]; found.right = blobs[blobs.length - 1]; }

      for (const side of ["left", "right"]) {
        const h = hands[side];
        const b = found[side];
        const arm = side === "left" ? leftArm : rightArm;
        const baseX = side === "left" ? LEFT_ARM_X : RIGHT_ARM_X;
        if (b) {
          const nx = b.x * 2 - 1;
          const ny = 1 - b.y * 2;
          if (h.active) {
            const downSpeed = (h.prevY - ny) / dtSample;
            if (downSpeed > 1.7 && now > h.cooldown) {
              const base = Math.max(0.012, h.baseline || b.size);
              const grip = b.size < base * 0.72;
              applyHandImpulse(side, downSpeed, grip);
              h.cooldown = now + 220;
            }
          }
          h.x = nx;
          h.y = ny;
          h.prevY = ny;
          h.active = true;
          h.lastSeen = now;
          h.baseline = Math.max(b.size, (h.baseline || b.size) * 0.996);
          h.grip = h.baseline > 0 && b.size < h.baseline * 0.72;
          arm.position.x = baseX + nx * 0.25;
          arm.position.y = ARM_Y + ny * 0.25;
        } else if (h.active && now - h.lastSeen > 350) {
          h.active = false;
          h.grip = false;
          h.x = 0;
          h.y = 0;
          arm.position.x = baseX;
          arm.position.y = ARM_Y;
        }
      }

      if (els.leftInfo) els.leftInfo.textContent = hands.left.active ? `X:${hands.left.x.toFixed(2)} Y:${hands.left.y.toFixed(2)} | ${hands.left.grip ? "GRIP" : "OPEN"}` : "Offline";
      if (els.rightInfo) els.rightInfo.textContent = hands.right.active ? `X:${hands.right.x.toFixed(2)} Y:${hands.right.y.toFixed(2)} | ${hands.right.grip ? "GRIP" : "OPEN"}` : "Offline";

      if (now - lastLogAt > 120 && els.log) {
        lastLogAt = now;
        els.log.textContent = JSON.stringify({
          player_pos: { x: +player.pos.x.toFixed(2), y: +player.pos.y.toFixed(2), z: +player.pos.z.toFixed(2) },
          left: { x: +hands.left.x.toFixed(2), y: +hands.left.y.toFixed(2), grip: hands.left.grip, active: hands.left.active },
          right: { x: +hands.right.x.toFixed(2), y: +hands.right.y.toFixed(2), grip: hands.right.grip, active: hands.right.active }
        }, null, 2);
      }
    }

    /* ---------- Game loop ---------- */

    function resize() {
      const w = viewport.clientWidth || 640;
      const h = viewport.clientHeight || Math.round(w * 10 / 16);
      if (w <= 0 || h <= 0) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    window.addEventListener("resize", resize);
    resize();

    let disposed = false;
    let rafId = 0;
    let lastTime = performance.now();

    function step(dt) {
      const turnSpeed = (parseFloat(els.turnSlider.value) || 1.2) * 1.8;
      let steer = 0;
      if (hands.left.active && Math.abs(hands.left.x) > 0.35) steer += hands.left.x;
      if (hands.right.active && Math.abs(hands.right.x) > 0.35) steer += hands.right.x;
      if (touch.left) steer -= 1;
      if (touch.right) steer += 1;
      player.yaw -= steer * turnSpeed * dt;

      const fwd = ((keys.KeyW || keys.ArrowUp || touch.forward) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0);
      const fwdX = -Math.sin(player.yaw);
      const fwdZ = -Math.cos(player.yaw);
      if (fwd !== 0) {
        player.vel.x += fwdX * 18 * dt * fwd;
        player.vel.z += fwdZ * 18 * dt * fwd;
      }
      if (keys.KeyA || keys.ArrowLeft) player.yaw += 2.0 * dt;
      if (keys.KeyD || keys.ArrowRight) player.yaw -= 2.0 * dt;
      if ((keys.Space || touch.jump) && player.grounded) {
        player.vel.y = 7.8;
        player.grounded = false;
      }
      touch.jump = false;

      player.vel.y -= 18.0 * dt;
      const damping = player.grounded ? Math.exp(-9.0 * dt) : Math.exp(-1.8 * dt);
      player.vel.x *= damping;
      player.vel.z *= damping;
      player.pos.addScaledVector(player.vel, dt);

      let floorY = 0;
      for (const p of platforms) {
        if (player.pos.x >= p.minX && player.pos.x <= p.maxX &&
            player.pos.z >= p.minZ && player.pos.z <= p.maxZ) {
          if (player.pos.y - player.eyeHeight >= p.topY - 0.5) {
            floorY = Math.max(floorY, p.topY);
          }
        }
      }
      if (player.pos.y <= floorY + player.eyeHeight) {
        player.pos.y = floorY + player.eyeHeight;
        player.vel.y = 0;
        player.grounded = true;
      } else {
        player.grounded = false;
      }
      if (player.pos.y < -12) resetSpawn();

      camera.position.copy(player.pos);
      camera.rotation.order = "YXZ";
      camera.rotation.y = player.yaw;
      if (els.pos) els.pos.textContent = `Pos: ${player.pos.x.toFixed(1)}, ${player.pos.y.toFixed(1)}, ${player.pos.z.toFixed(1)}`;
    }

    function animate(now) {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;
      updateHands(now);
      step(dt);
      renderer.render(scene, camera);
    }
    rafId = requestAnimationFrame(animate);

    function destroy() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", resize);
      const cam = getCamera();
      if (cam && cam.on && cam.video) {
        try { if (hctx && handCanvas) { hctx.fillStyle = "#090d12"; hctx.fillRect(0, 0, handCanvas.width, handCanvas.height); } } catch {}
      }
      for (const item of disposables) {
        try { item.dispose(); } catch {}
      }
      disposables.length = 0;
      try { renderer.dispose(); } catch {}
      try { if (typeof renderer.forceContextLoss === "function") renderer.forceContextLoss(); } catch {}
      try { if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement); } catch {}
    }

    return {
      resetSpawn,
      redrawCameraPreview,
      destroy
    };
  }

  window.NexusGorilla = { mount, stop };
})();

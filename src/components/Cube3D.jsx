import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FACE_COLORS } from '../engine/cubeEngine';
import { getMoveSpec, resolveMoveFromSlice } from '../engine/moveSpecs';

const CUBIE_STEP = 1.03;
const CUBIE_SIZE = 0.97;
const STICKER_SIZE = 0.81;
const STICKER_OFFSET = CUBIE_SIZE / 2 + 0.004;

const AXIS_VECTORS = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
};

function createRoundedStickerGeometry(size, radius = 0.09) {
  const half = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half + radius, -half);
  shape.lineTo(half - radius, -half);
  shape.quadraticCurveTo(half, -half, half, -half + radius);
  shape.lineTo(half, half - radius);
  shape.quadraticCurveTo(half, half, half - radius, half);
  shape.lineTo(-half + radius, half);
  shape.quadraticCurveTo(-half, half, -half, half - radius);
  shape.lineTo(-half, -half + radius);
  shape.quadraticCurveTo(-half, -half, -half + radius, -half);
  return new THREE.ShapeGeometry(shape, 5);
}

function createHintArrowGroup(spec) {
  const group = new THREE.Group();
  const layerCenter =
    spec.layers.reduce((acc, v) => acc + v, 0) / spec.layers.length;
  const offsetCoord = layerCenter * CUBIE_STEP;
  const radius = 1.88;
  const isDouble = spec.mod === '2';
  const arcAngle = isDouble ? Math.PI * 0.9 : Math.PI * 0.6;
  const sign = spec.angle >= 0 ? 1 : -1;

  // Build glowing arc in XY plane, then orient to axis
  const points = [];
  const segments = 28;
  const startAngle = -arcAngle / 2;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = startAngle + t * arcAngle;
    points.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.055, 10, false);
  const mat = new THREE.MeshBasicMaterial({
    color: isDouble ? 0xf59e0b : 0x38bdf8,
    transparent: true,
    opacity: 0.94,
  });
  const tubeMesh = new THREE.Mesh(tubeGeo, mat);
  group.add(tubeMesh);

  // Cone head at start or end depending on rotation sign
  const tipAngle = sign > 0 ? startAngle + arcAngle : startAngle;
  const tangentAngle = tipAngle + (sign > 0 ? Math.PI / 2 : -Math.PI / 2);
  const coneGeo = new THREE.ConeGeometry(0.14, 0.34, 14);
  const coneMesh = new THREE.Mesh(coneGeo, mat);
  coneMesh.position.set(
    Math.cos(tipAngle) * radius,
    Math.sin(tipAngle) * radius,
    0
  );
  coneMesh.rotation.z = tangentAngle - Math.PI / 2;
  group.add(coneMesh);

  // Orient ring perpendicular to rotation axis
  if (spec.axis === 'x') {
    group.rotation.y = Math.PI / 2;
    group.position.x = offsetCoord;
  } else if (spec.axis === 'y') {
    group.rotation.x = -Math.PI / 2;
    group.position.y = offsetCoord;
  } else {
    group.position.z = offsetCoord;
  }

  return group;
}

/**
 * Interactive 3D Rubik's Cube built with Three.js.
 * Exposes imperative methods via ref: enqueueMoves, resetInstant, resetCamera, isAnimating.
 */
const Cube3D = forwardRef(function Cube3D(
  {
    onUserMove,
    hintMove = null,
    interactive = true,
    celebrating = false,
  },
  ref
) {
  const containerRef = useRef(null);
  const onUserMoveRef = useRef(onUserMove);
  const interactiveRef = useRef(interactive);
  const celebratingRef = useRef(celebrating);
  onUserMoveRef.current = onUserMove;
  interactiveRef.current = interactive;
  celebratingRef.current = celebrating;

  const engineRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      100
    );
    camera.position.set(5.2, 4.4, 6.1);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 5.2;
    controls.maxDistance = 13;
    controls.rotateSpeed = 0.78;

    // Studio lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(7, 10, 8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    fillLight.position.set(-8, -4, 5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfef3c7, 0.5);
    rimLight.position.set(-4, 6, -9);
    scene.add(rimLight);

    // Root cube group (spins gently during celebration)
    const cubeRoot = new THREE.Group();
    scene.add(cubeRoot);

    const pivot = new THREE.Group();
    cubeRoot.add(pivot);

    // Hint overlay group
    const hintGroup = new THREE.Group();
    cubeRoot.add(hintGroup);

    const bodyGeo = new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 4, 0.085);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x11151f,
      roughness: 0.34,
      metalness: 0.12,
    });
    const stickerGeo = createRoundedStickerGeometry(STICKER_SIZE, 0.085);

    const stickerMaterials = {
      U: new THREE.MeshStandardMaterial({ color: FACE_COLORS.U, roughness: 0.22, metalness: 0.04 }),
      D: new THREE.MeshStandardMaterial({ color: FACE_COLORS.D, roughness: 0.22, metalness: 0.04 }),
      F: new THREE.MeshStandardMaterial({ color: FACE_COLORS.F, roughness: 0.22, metalness: 0.04 }),
      B: new THREE.MeshStandardMaterial({ color: FACE_COLORS.B, roughness: 0.22, metalness: 0.04 }),
      R: new THREE.MeshStandardMaterial({ color: FACE_COLORS.R, roughness: 0.22, metalness: 0.04 }),
      L: new THREE.MeshStandardMaterial({ color: FACE_COLORS.L, roughness: 0.22, metalness: 0.04 }),
    };

    const cubies = [];
    const stickerMeshes = [];

    function buildCubies() {
      // Clear existing cubies
      for (const c of cubies) {
        cubeRoot.remove(c);
        pivot.remove(c);
      }
      cubies.length = 0;
      stickerMeshes.length = 0;

      for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
          for (let z = -1; z <= 1; z++) {
            const cubie = new THREE.Group();
            cubie.position.set(x * CUBIE_STEP, y * CUBIE_STEP, z * CUBIE_STEP);
            cubie.userData.grid = { x, y, z };

            const body = new THREE.Mesh(bodyGeo, bodyMat);
            cubie.add(body);

            const faces = [
              { cond: y === 1, key: 'U', pos: [0, STICKER_OFFSET, 0], rot: [-Math.PI / 2, 0, 0], normal: [0, 1, 0] },
              { cond: y === -1, key: 'D', pos: [0, -STICKER_OFFSET, 0], rot: [Math.PI / 2, 0, 0], normal: [0, -1, 0] },
              { cond: z === 1, key: 'F', pos: [0, 0, STICKER_OFFSET], rot: [0, 0, 0], normal: [0, 0, 1] },
              { cond: z === -1, key: 'B', pos: [0, 0, -STICKER_OFFSET], rot: [0, Math.PI, 0], normal: [0, 0, -1] },
              { cond: x === 1, key: 'R', pos: [STICKER_OFFSET, 0, 0], rot: [0, Math.PI / 2, 0], normal: [1, 0, 0] },
              { cond: x === -1, key: 'L', pos: [-STICKER_OFFSET, 0, 0], rot: [0, -Math.PI / 2, 0], normal: [-1, 0, 0] },
            ];

            for (const f of faces) {
              if (!f.cond) continue;
              const sticker = new THREE.Mesh(stickerGeo, stickerMaterials[f.key]);
              sticker.position.set(...f.pos);
              sticker.rotation.set(...f.rot);
              sticker.userData.localNormal = new THREE.Vector3(...f.normal);
              sticker.userData.cubie = cubie;
              cubie.add(sticker);
              stickerMeshes.push(sticker);
            }

            cubeRoot.add(cubie);
            cubies.push(cubie);
          }
        }
      }
    }

    buildCubies();

    // Animation queue state
    const moveQueue = [];
    let activeAnim = null;

    function snapCubieTransform(cubie) {
      const gx = Math.round(cubie.position.x / CUBIE_STEP);
      const gy = Math.round(cubie.position.y / CUBIE_STEP);
      const gz = Math.round(cubie.position.z / CUBIE_STEP);
      cubie.position.set(gx * CUBIE_STEP, gy * CUBIE_STEP, gz * CUBIE_STEP);
      cubie.userData.grid = { x: gx, y: gy, z: gz };

      // Round quaternion / rotation matrix to clean 90-degree increments to prevent drift
      const m = new THREE.Matrix4().makeRotationFromQuaternion(cubie.quaternion);
      const e = m.elements;
      for (let i = 0; i < 16; i++) {
        e[i] = Math.round(e[i]);
      }
      cubie.quaternion.setFromRotationMatrix(m).normalize();
    }

    function attachLayerToPivot(axis, layers) {
      pivot.rotation.set(0, 0, 0);
      pivot.updateMatrixWorld();
      const selected = cubies.filter((c) => layers.includes(c.userData.grid[axis]));
      for (const c of selected) {
        pivot.attach(c);
      }
      return selected;
    }

    function detachLayerFromPivot(selected) {
      cubeRoot.updateMatrixWorld();
      for (const c of selected) {
        cubeRoot.attach(c);
        snapCubieTransform(c);
      }
      pivot.rotation.set(0, 0, 0);
    }

    function applyMoveInstant(move) {
      const spec = getMoveSpec(move);
      if (!spec) return;
      const selected = attachLayerToPivot(spec.axis, spec.layers);
      pivot.rotation[spec.axis] = spec.angle;
      pivot.updateMatrixWorld();
      detachLayerFromPivot(selected);
    }

    function startNextAnimation() {
      if (activeAnim || moveQueue.length === 0) return;
      const item = moveQueue.shift();
      const spec = getMoveSpec(item.move);
      if (!spec) {
        item.onComplete?.();
        startNextAnimation();
        return;
      }
      const selected = attachLayerToPivot(spec.axis, spec.layers);
      activeAnim = {
        spec,
        selected,
        elapsed: 0,
        duration: item.duration ?? 170,
        onComplete: item.onComplete,
      };
    }

    // Raycast face-drag turning
    const raycaster = new THREE.Raycaster();
    let dragState = null;

    function getPointerNDC(clientX, clientY) {
      const rect = renderer.domElement.getBoundingClientRect();
      return new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
    }

    function getCardinalVector(vec) {
      const ax = Math.abs(vec.x);
      const ay = Math.abs(vec.y);
      const az = Math.abs(vec.z);
      if (ax >= ay && ax >= az) return new THREE.Vector3(Math.sign(vec.x), 0, 0);
      if (ay >= ax && ay >= az) return new THREE.Vector3(0, Math.sign(vec.y), 0);
      return new THREE.Vector3(0, 0, Math.sign(vec.z));
    }

    function projectWorldDirToScreen(originWorld, dirWorld) {
      const p0 = originWorld.clone().project(camera);
      const p1 = originWorld.clone().add(dirWorld).project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return new THREE.Vector2(
        ((p1.x - p0.x) * rect.width) / 2,
        (-(p1.y - p0.y) * rect.height) / 2
      );
    }

    function onPointerDown(e) {
      if (!interactiveRef.current) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (activeAnim || moveQueue.length > 0) return;

      const ndc = getPointerNDC(e.clientX, e.clientY);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(stickerMeshes, false);
      if (hits.length === 0) return;

      const hit = hits[0];
      const cubie = hit.object.userData.cubie;
      const normalInRoot = hit.object.userData.localNormal
        .clone()
        .applyQuaternion(cubie.quaternion);
      const cardinalNormal = getCardinalVector(normalInRoot);

      // Compute two orthogonal world tangent axes on the clicked face
      const tangentAxes = ['x', 'y', 'z']
        .filter((ax) => Math.abs(cardinalNormal[ax]) < 0.5)
        .map((ax) => AXIS_VECTORS[ax].clone());

      controls.enabled = false;
      renderer.domElement.setPointerCapture?.(e.pointerId);

      dragState = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        hitPoint: hit.point.clone(),
        cubie,
        normal: cardinalNormal,
        tangentAxes,
        lockedAxis: null,
        lockedSign: 0,
        layerCoord: 0,
        selected: null,
        currentAngle: 0,
      };
    }

    function onPointerMove(e) {
      if (!dragState || e.pointerId !== dragState.pointerId) return;

      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const dist = Math.hypot(dx, dy);

      if (!dragState.lockedAxis) {
        if (dist < 10) return;
        const dragVec = new THREE.Vector2(dx, dy);
        let bestProj = 0;
        let bestDir = null;

        for (const tAxis of dragState.tangentAxes) {
          const screenDir = projectWorldDirToScreen(dragState.hitPoint, tAxis);
          const len = screenDir.length();
          if (len < 1e-4) continue;
          screenDir.divideScalar(len);
          const proj = dragVec.dot(screenDir);
          if (Math.abs(proj) > Math.abs(bestProj)) {
            bestProj = proj;
            bestDir = tAxis.clone().multiplyScalar(proj >= 0 ? 1 : -1);
          }
        }

        if (!bestDir) return;
        const rotVec = new THREE.Vector3().crossVectors(dragState.normal, bestDir);
        const cardinalRot = getCardinalVector(rotVec);
        const rotAxis =
          Math.abs(cardinalRot.x) > 0.5
            ? 'x'
            : Math.abs(cardinalRot.y) > 0.5
            ? 'y'
            : 'z';
        const rotAxisSign = cardinalRot[rotAxis];
        const layerCoord = dragState.cubie.userData.grid[rotAxis];

        dragState.lockedAxis = rotAxis;
        dragState.lockedSign = rotAxisSign;
        dragState.layerCoord = layerCoord;
        dragState.screenUnit = projectWorldDirToScreen(dragState.hitPoint, bestDir).normalize();
        dragState.selected = attachLayerToPivot(rotAxis, [layerCoord]);
      }

      // Update live interactive rotation angle
      const dragDelta = new THREE.Vector2(dx, dy);
      const along = dragDelta.dot(dragState.screenUnit);
      const rawAngle = (along / 110) * (Math.PI / 2) * dragState.lockedSign;
      const clamped = Math.max(-Math.PI * 0.65, Math.min(Math.PI * 0.65, rawAngle));
      dragState.currentAngle = clamped;
      pivot.rotation[dragState.lockedAxis] = clamped;
    }

    function finishDrag(e) {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      controls.enabled = true;
      renderer.domElement.releasePointerCapture?.(e.pointerId);

      const state = dragState;
      dragState = null;

      if (!state.lockedAxis || !state.selected) return;

      const threshold = Math.PI / 7; // ~25.7 degrees
      const absAngle = Math.abs(state.currentAngle);
      const targetAngle =
        absAngle >= threshold ? Math.sign(state.currentAngle) * (Math.PI / 2) : 0;

      // Smoothly finish snapping the drag slice
      const startAngle = state.currentAngle;
      const snapDuration = 95;
      const committedMove =
        targetAngle !== 0
          ? resolveMoveFromSlice(state.lockedAxis, state.layerCoord, targetAngle)
          : null;

      activeAnim = {
        spec: { axis: state.lockedAxis },
        selected: state.selected,
        elapsed: 0,
        duration: snapDuration,
        startAngle,
        targetAngle,
        isSnap: true,
        onComplete: () => {
          if (committedMove) {
            onUserMoveRef.current?.(committedMove);
          }
        },
      };
    }

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);

    // Resize observer
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Render loop
    let lastTime = performance.now();
    let rafId = 0;

    function animate(now) {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(now - lastTime, 50);
      lastTime = now;

      if (activeAnim) {
        activeAnim.elapsed += dt;
        const t = Math.min(1, activeAnim.elapsed / Math.max(activeAnim.duration, 1));
        const eased = 1 - Math.pow(1 - t, 3);
        const startA = activeAnim.isSnap ? activeAnim.startAngle : 0;
        const endA = activeAnim.isSnap ? activeAnim.targetAngle : activeAnim.spec.angle;
        pivot.rotation[activeAnim.spec.axis] = startA + (endA - startA) * eased;

        if (t >= 1) {
          pivot.rotation[activeAnim.spec.axis] = endA;
          pivot.updateMatrixWorld();
          detachLayerFromPivot(activeAnim.selected);
          const doneCb = activeAnim.onComplete;
          activeAnim = null;
          doneCb?.();
          startNextAnimation();
        }
      } else if (moveQueue.length > 0) {
        startNextAnimation();
      }

      // Gentle float/spin when solved celebration is active
      if (celebratingRef.current && !dragState && !activeAnim) {
        cubeRoot.rotation.y += dt * 0.0011;
      } else if (!celebratingRef.current && Math.abs(cubeRoot.rotation.y) > 0.001) {
        cubeRoot.rotation.y *= 0.85;
        if (Math.abs(cubeRoot.rotation.y) < 0.002) cubeRoot.rotation.y = 0;
      }

      // Pulse hint arrow
      if (hintGroup.children.length > 0) {
        const pulse = 1 + Math.sin(now * 0.007) * 0.04;
        hintGroup.scale.setScalar(pulse);
      }

      controls.update();
      renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(animate);

    engineRef.current = {
      enqueueMoves(moves, { duration = 165, onEachMove, onAllComplete } = {}) {
        const list = Array.isArray(moves) ? moves : [moves];
        list.forEach((move, idx) => {
          moveQueue.push({
            move,
            duration,
            onComplete: () => {
              onEachMove?.(move, idx);
              if (idx === list.length - 1) onAllComplete?.();
            },
          });
        });
        startNextAnimation();
      },
      resetInstant(setupMoves = []) {
        moveQueue.length = 0;
        if (activeAnim) {
          detachLayerFromPivot(activeAnim.selected);
          activeAnim = null;
        }
        buildCubies();
        cubeRoot.rotation.set(0, 0, 0);
        for (const m of setupMoves) {
          applyMoveInstant(m);
        }
      },
      resetCamera() {
        camera.position.set(5.2, 4.4, 6.1);
        controls.target.set(0, 0, 0);
        controls.update();
      },
      setHintMove(move) {
        while (hintGroup.children.length > 0) {
          hintGroup.remove(hintGroup.children[0]);
        }
        if (!move) return;
        const spec = getMoveSpec(move);
        if (!spec) return;
        hintGroup.add(createHintArrowGroup(spec));
      },
      clearQueue() {
        moveQueue.length = 0;
      },
    };

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      controls.dispose();
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setHintMove(hintMove);
  }, [hintMove]);

  useImperativeHandle(ref, () => ({
    enqueueMoves(moves, opts) {
      engineRef.current?.enqueueMoves(moves, opts);
    },
    resetInstant(setupMoves) {
      engineRef.current?.resetInstant(setupMoves);
    },
    resetCamera() {
      engineRef.current?.resetCamera();
    },
    clearQueue() {
      engineRef.current?.clearQueue();
    },
  }));

  return (
    <div
      ref={containerRef}
      className="cube-canvas-wrap"
      aria-label="3D 루빅스 큐브 뷰포트"
    />
  );
});

export default Cube3D;

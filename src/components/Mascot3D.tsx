import { memo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type MascotMood = 'idle' | 'happy' | 'thinking' | 'combo' | 'oops' | 'won' | 'gameover';

interface Mascot3DProps {
  mood: MascotMood;
  reactionNonce: number;
  className?: string;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
    grad.addColorStop(0, 'rgba(88, 55, 40, 0.34)');
    grad.addColorStop(0.55, 'rgba(88, 55, 40, 0.14)');
    grad.addColorStop(1, 'rgba(88, 55, 40, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFourPointStarGeometry(outerR: number, innerR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 8;
  for (let i = 0; i < points; i++) {
    const angle = (i / points) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.3,
    bevelSize: depth * 0.25,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createTeardropGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 bottom -> 1 top tip
    const y = (t - 0.35) * 0.24;
    const radius = Math.sin(t * Math.PI) * (1 - t * 0.45) * 0.085;
    pts.push(new THREE.Vector2(Math.max(0, radius), y));
  }
  return new THREE.LatheGeometry(pts, 14);
}

function createWhippedSwirlGeometry(): THREE.LatheGeometry {
  // Stacked fluffy whipped-cream silhouette matching the reference topping
  const profile: Array<[number, number]> = [
    [0.0, 0.0],
    [0.34, 0.0],
    [0.36, 0.05],
    [0.31, 0.1],
    [0.24, 0.12],
    [0.28, 0.17],
    [0.24, 0.22],
    [0.16, 0.25],
    [0.19, 0.29],
    [0.12, 0.35],
    [0.04, 0.41],
    [0.0, 0.46],
  ];
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 24);
}

export const Mascot3D = memo(function Mascot3D({ mood, reactionNonce, className = '' }: Mascot3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const moodRef = useRef<MascotMood>(mood);
  const reactionRef = useRef<{ mood: MascotMood; time: number; poke: boolean }>({
    mood,
    time: 0,
    poke: false,
  });

  useEffect(() => {
    moodRef.current = mood;
    if (reactionNonce > 0) {
      reactionRef.current = {
        mood,
        time: 0,
        poke: mood === 'combo',
      };
    }
  }, [mood, reactionNonce]);

  const handlePoke = () => {
    reactionRef.current = {
      mood: moodRef.current === 'won' ? 'won' : 'combo',
      time: 0,
      poke: true,
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(64, container.clientWidth || 96);
    const height = Math.max(64, container.clientHeight || 96);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    let contextLost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(33, width / height, 0.1, 30);
    camera.position.set(0.12, 1.12, 4.65);
    camera.lookAt(0, 1.0, 0);

    // Warm studio key + cool sky/ground hemisphere + soft caramel rim
    const hemiLight = new THREE.HemisphereLight(0xfff9f0, 0xd8b89a, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.55);
    keyLight.position.set(2.6, 4.4, 3.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffe6cc, 0.85);
    rimLight.position.set(-2.8, 2.0, -2.5);
    scene.add(rimLight);

    // Resource tracking
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // Grounded radial contact shadow
    const shadowTex = createContactShadowTexture();
    const shadowGeo = trackGeo(new THREE.PlaneGeometry(1.9, 1.9));
    const shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      })
    );
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.01;
    scene.add(shadowMesh);

    const root = new THREE.Group();
    scene.add(root);

    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.76;
    root.add(bodyPivot);

    // Materials matching the creamy marshmallow/white-chocolate mascot
    const creamCubeMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xfff3de,
        roughness: 0.34,
        metalness: 0.01,
        clearcoat: 0.3,
        clearcoatRoughness: 0.38,
      })
    );
    const whippedCreamMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff7ea,
        roughness: 0.45,
        metalness: 0.0,
      })
    );
    const limbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbe9ce,
        roughness: 0.42,
        metalness: 0.01,
      })
    );
    const brownInkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c3624,
        roughness: 0.16,
        metalness: 0.05,
      })
    );
    const browMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x764833,
        roughness: 0.45,
        metalness: 0.02,
      })
    );
    const glintMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const cheekMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf7a2ad,
        roughness: 0.68,
        metalness: 0.0,
      })
    );
    const tongueMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xeb737f,
        roughness: 0.45,
        metalness: 0.0,
      })
    );
    const sweatMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        roughness: 0.12,
        metalness: 0.05,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
        transparent: true,
        opacity: 0.92,
      })
    );
    const starGoldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffd54f,
        emissive: 0xffb300,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.45,
      })
    );

    const sprinkleColors = [0xf48fb1, 0x64b5f6, 0xffd54f, 0x81c784];
    const sprinkleMats = sprinkleColors.map((hex) =>
      trackMat(
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.35,
          metalness: 0.05,
        })
      )
    );

    // 1. Primary creamy rounded cube body
    const bodyGeo = trackGeo(new RoundedBoxGeometry(1.18, 1.12, 1.06, 4, 0.24));
    const bodyMesh = new THREE.Mesh(bodyGeo, creamCubeMat);
    bodyPivot.add(bodyMesh);

    // 2. Whipped cream swirl topping + colorful candy sprinkles
    const creamGroup = new THREE.Group();
    creamGroup.position.set(0, 0.54, 0.02);
    bodyPivot.add(creamGroup);

    const swirlGeo = trackGeo(createWhippedSwirlGeometry());
    const swirlMesh = new THREE.Mesh(swirlGeo, whippedCreamMat);
    creamGroup.add(swirlMesh);

    // Tiny peaked cream tip tilted slightly like piped frosting
    const tipGeo = trackGeo(new THREE.ConeGeometry(0.08, 0.16, 12));
    const tipMesh = new THREE.Mesh(tipGeo, whippedCreamMat);
    tipMesh.position.set(0.03, 0.43, 0);
    tipMesh.rotation.z = -0.35;
    creamGroup.add(tipMesh);

    // Rainbow sprinkles embedded around the whipped cream swirl
    const sprinkleGeo = trackGeo(new THREE.CapsuleGeometry(0.018, 0.055, 4, 8));
    const sprinklePlacements: Array<[number, number, number, number, number, number]> = [
      [-0.17, 0.12, 0.26, 0.3, 0.1, 0.9],
      [0.18, 0.14, 0.24, -0.2, 0.2, -0.8],
      [-0.04, 0.24, 0.21, 0.4, 0.1, 1.15],
      [0.13, 0.28, 0.14, -0.3, -0.2, 0.5],
      [-0.22, 0.14, -0.15, 0.2, 0.4, -0.7],
      [0.2, 0.14, -0.18, -0.4, -0.3, 0.8],
    ];
    sprinklePlacements.forEach(([x, y, z, rx, ry, rz], i) => {
      const s = new THREE.Mesh(sprinkleGeo, sprinkleMats[i % sprinkleMats.length]);
      s.position.set(x, y, z);
      s.rotation.set(rx, ry, rz);
      creamGroup.add(s);
    });

    // 3. Cute stubby legs & rounded feet attached cleanly below body
    const legGeo = trackGeo(new THREE.CapsuleGeometry(0.115, 0.14, 6, 12));
    const footGeo = trackGeo(new RoundedBoxGeometry(0.24, 0.12, 0.3, 2, 0.055));

    const leftLegGroup = new THREE.Group();
    leftLegGroup.position.set(-0.26, 0.22, 0.02);
    const leftLegMesh = new THREE.Mesh(legGeo, limbMat);
    const leftFootMesh = new THREE.Mesh(footGeo, limbMat);
    leftFootMesh.position.set(0, -0.14, 0.05);
    leftLegGroup.add(leftLegMesh, leftFootMesh);
    root.add(leftLegGroup);

    const rightLegGroup = new THREE.Group();
    rightLegGroup.position.set(0.26, 0.22, 0.02);
    const rightLegMesh = new THREE.Mesh(legGeo, limbMat);
    const rightFootMesh = new THREE.Mesh(footGeo, limbMat);
    rightFootMesh.position.set(0, -0.14, 0.05);
    rightLegGroup.add(rightLegMesh, rightFootMesh);
    root.add(rightLegGroup);

    // 4. Articulated stubby arms (pivoted at shoulders for thinking/scared/celebrating poses)
    const armGeo = trackGeo(new THREE.CapsuleGeometry(0.095, 0.22, 6, 12));

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.54, -0.02, 0.14);
    const leftArmMesh = new THREE.Mesh(armGeo, limbMat);
    leftArmMesh.position.set(-0.12, -0.08, 0.06);
    leftArmMesh.rotation.z = -0.65;
    leftArmPivot.add(leftArmMesh);
    bodyPivot.add(leftArmPivot);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.54, -0.02, 0.14);
    const rightArmMesh = new THREE.Mesh(armGeo, limbMat);
    rightArmMesh.position.set(0.12, -0.08, 0.06);
    rightArmMesh.rotation.z = 0.65;
    rightArmPivot.add(rightArmMesh);
    bodyPivot.add(rightArmPivot);

    // 5. Big expressive glossy eyes + glints + starry celebration catchlights
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.135, 16, 14));
    const glintGeo = trackGeo(new THREE.SphereGeometry(0.044, 10, 10));
    const smallGlintGeo = trackGeo(new THREE.SphereGeometry(0.022, 8, 8));
    const eyeStarGeo = trackGeo(createFourPointStarGeometry(0.068, 0.024, 0.014));

    const makeEye = (x: number) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(x, 0.06, 0.49);

      const iris = new THREE.Mesh(eyeGeo, brownInkMat);
      iris.scale.set(0.94, 1.08, 0.52);

      const mainGlint = new THREE.Mesh(glintGeo, glintMat);
      mainGlint.position.set(-0.036, 0.048, 0.066);

      const subGlint = new THREE.Mesh(smallGlintGeo, glintMat);
      subGlint.position.set(0.038, -0.04, 0.064);

      const starGlint = new THREE.Mesh(eyeStarGeo, glintMat);
      starGlint.position.set(0, 0.01, 0.072);
      starGlint.visible = false;

      eyeGroup.add(iris, mainGlint, subGlint, starGlint);
      bodyPivot.add(eyeGroup);
      return { eyeGroup, mainGlint, subGlint, starGlint };
    };

    const leftEye = makeEye(-0.24);
    const rightEye = makeEye(0.24);

    // 6. Expressive eyebrows (tilt up for worry, arch for happy, raise for thinking)
    const browGeo = trackGeo(new THREE.CapsuleGeometry(0.024, 0.13, 4, 8));
    const leftBrow = new THREE.Mesh(browGeo, browMat);
    leftBrow.position.set(-0.25, 0.25, 0.53);
    leftBrow.rotation.z = Math.PI / 2 + 0.14;
    bodyPivot.add(leftBrow);

    const rightBrow = new THREE.Mesh(browGeo, browMat);
    rightBrow.position.set(0.25, 0.25, 0.53);
    rightBrow.rotation.z = Math.PI / 2 - 0.14;
    bodyPivot.add(rightBrow);

    // 7. Rosy cheeks
    const cheekGeo = trackGeo(new THREE.SphereGeometry(0.095, 12, 10));
    const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
    leftCheek.scale.set(1.25, 0.65, 0.35);
    leftCheek.position.set(-0.34, -0.1, 0.51);
    bodyPivot.add(leftCheek);

    const rightCheek = new THREE.Mesh(cheekGeo, cheekMat);
    rightCheek.scale.set(1.25, 0.65, 0.35);
    rightCheek.position.set(0.34, -0.1, 0.51);
    bodyPivot.add(rightCheek);

    // 8. Expressive Mouth Group (Happy open smile / Thinking smirk / Scared trembling frown)
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, -0.13, 0.53);
    bodyPivot.add(mouthGroup);

    // Happy / Won open D-smile
    const smileGroup = new THREE.Group();
    const smileCavityGeo = trackGeo(new THREE.CircleGeometry(0.115, 18, Math.PI, Math.PI));
    const smileCavity = new THREE.Mesh(smileCavityGeo, brownInkMat);
    const smileTongueGeo = trackGeo(new THREE.CircleGeometry(0.068, 14, Math.PI, Math.PI));
    const smileTongue = new THREE.Mesh(smileTongueGeo, tongueMat);
    smileTongue.position.set(0, -0.025, 0.004);
    smileGroup.add(smileCavity, smileTongue);
    mouthGroup.add(smileGroup);

    // Thinking small cute smirk arc
    const thinkSmileGeo = trackGeo(new THREE.TorusGeometry(0.075, 0.018, 8, 14, Math.PI * 0.72));
    const thinkSmile = new THREE.Mesh(thinkSmileGeo, brownInkMat);
    thinkSmile.rotation.z = Math.PI * 1.15;
    thinkSmile.position.set(0.01, 0.02, 0.005);
    thinkSmile.visible = false;
    mouthGroup.add(thinkSmile);

    // Scared open worried frown
    const scaredMouthGroup = new THREE.Group();
    const scaredOuterGeo = trackGeo(new THREE.TorusGeometry(0.085, 0.032, 10, 18, Math.PI));
    const scaredOuter = new THREE.Mesh(scaredOuterGeo, brownInkMat);
    scaredOuter.position.set(0, -0.05, 0.004);
    const scaredInnerGeo = trackGeo(new THREE.CircleGeometry(0.065, 14, 0, Math.PI));
    const scaredInner = new THREE.Mesh(scaredInnerGeo, tongueMat);
    scaredInner.position.set(0, -0.055, 0.002);
    scaredMouthGroup.add(scaredOuter, scaredInner);
    scaredMouthGroup.visible = false;
    mouthGroup.add(scaredMouthGroup);

    // 9. Scared blue sweat drop on upper-right forehead
    const sweatGeo = trackGeo(createTeardropGeometry());
    const sweatDrop = new THREE.Mesh(sweatGeo, sweatMat);
    sweatDrop.position.set(0.45, 0.25, 0.52);
    sweatDrop.rotation.z = -0.15;
    sweatDrop.scale.setScalar(0.001);
    sweatDrop.visible = false;
    bodyPivot.add(sweatDrop);

    // 10. Floating celebration 3D golden sparkles
    const floatStarGeo = trackGeo(createFourPointStarGeometry(0.085, 0.03, 0.02));
    const sparkleGroup = new THREE.Group();
    bodyPivot.add(sparkleGroup);
    const sparkleSpecs: Array<[number, number, number, number]> = [
      [-0.78, 0.42, 0.15, 0.9],
      [0.78, 0.48, 0.12, 1.0],
      [-0.72, -0.35, 0.25, 0.72],
      [0.76, -0.25, 0.22, 0.78],
    ];
    const sparkleMeshes = sparkleSpecs.map(([x, y, z, s]) => {
      const m = new THREE.Mesh(floatStarGeo, starGoldMat);
      m.position.set(x, y, z);
      m.userData = { baseX: x, baseY: y, baseScale: s };
      m.visible = false;
      sparkleGroup.add(m);
      return m;
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let lastTs = performance.now();
    let elapsed = 0;
    let nextBlink = 2.5;
    let blinkAmount = 0;
    let spinAngle = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let lastRenderTime = 0;
    const TARGET_FPS = 30;
    const FRAME_MS = 1000 / TARGET_FPS;

    function tick(now = performance.now()) {
      if (disposed) return;
      if (document.hidden || contextLost) {
        frameId = window.setTimeout(tick, 200);
        return;
      }
      if (!isSoftwareGl && now - lastRenderTime < FRAME_MS) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.06, Math.max(0.001, (now - (lastRenderTime || now)) / 1000));
      lastRenderTime = now;
      lastTs = now;
      elapsed += dt;

      const react = reactionRef.current;
      react.time += dt;
      const activeMood = moodRef.current;

      const isWon = activeMood === 'won';
      const isGameOver = activeMood === 'gameover';
      const isOops = activeMood === 'oops' || (react.mood === 'oops' && react.time < 0.9);
      const isScared = isOops || isGameOver;
      const isThinking = !isWon && !isScared && activeMood === 'thinking';
      const isPokeBurst = react.poke && react.time < 0.95 && !isScared;
      const isHappyBurst =
        !isScared &&
        !isWon &&
        !isThinking &&
        (activeMood === 'combo' || (react.mood === 'happy' && react.time < 0.65) || isPokeBurst);

      // Blinking (paused during starry celebration or wide scared gasp)
      if (elapsed >= nextBlink) {
        blinkAmount = 1;
        nextBlink = elapsed + 2.4 + Math.random() * 2.4;
      }
      blinkAmount = THREE.MathUtils.damp(blinkAmount, 0, 14, dt);
      const eyeScaleY = isWon || isPokeBurst ? 1.05 : isScared ? 1.08 : Math.max(0.14, 1.0 - blinkAmount * 0.88);
      leftEye.eyeGroup.scale.y = THREE.MathUtils.damp(leftEye.eyeGroup.scale.y, eyeScaleY, 18, dt);
      rightEye.eyeGroup.scale.y = THREE.MathUtils.damp(rightEye.eyeGroup.scale.y, eyeScaleY, 18, dt);

      // Switch eye glints (stars when celebrating, look up when thinking)
      const showStars = isWon || isPokeBurst || activeMood === 'combo';
      leftEye.starGlint.visible = showStars;
      rightEye.starGlint.visible = showStars;
      leftEye.mainGlint.visible = !showStars;
      rightEye.mainGlint.visible = !showStars;
      leftEye.subGlint.visible = !showStars;
      rightEye.subGlint.visible = !showStars;

      const targetEyeY = isThinking ? 0.11 : 0.06;
      const targetEyeXOffset = isThinking ? 0.025 : 0;
      leftEye.eyeGroup.position.y = THREE.MathUtils.damp(leftEye.eyeGroup.position.y, targetEyeY, 12, dt);
      rightEye.eyeGroup.position.y = THREE.MathUtils.damp(rightEye.eyeGroup.position.y, targetEyeY, 12, dt);
      leftEye.eyeGroup.position.x = THREE.MathUtils.damp(leftEye.eyeGroup.position.x, -0.24 + targetEyeXOffset, 12, dt);
      rightEye.eyeGroup.position.x = THREE.MathUtils.damp(rightEye.eyeGroup.position.x, 0.24 + targetEyeXOffset, 12, dt);

      // Facial expressions (mouth & eyebrows)
      smileGroup.visible = !isScared && !isThinking;
      thinkSmile.visible = isThinking;
      scaredMouthGroup.visible = isScared;

      let targetLeftBrowZ = Math.PI / 2 + 0.14;
      let targetRightBrowZ = Math.PI / 2 - 0.14;
      let targetLeftBrowY = 0.25;
      let targetRightBrowY = 0.25;

      if (isScared) {
        // Worried slanted brows (/ \)
        targetLeftBrowZ = Math.PI / 2 + 0.42;
        targetRightBrowZ = Math.PI / 2 - 0.42;
        targetLeftBrowY = 0.23;
        targetRightBrowY = 0.23;
      } else if (isThinking) {
        // Curious asymmetric brows
        targetLeftBrowZ = Math.PI / 2 + 0.08;
        targetRightBrowZ = Math.PI / 2 - 0.22;
        targetLeftBrowY = 0.26;
        targetRightBrowY = 0.29;
      } else if (isWon || isPokeBurst) {
        targetLeftBrowY = 0.28;
        targetRightBrowY = 0.28;
      }

      leftBrow.rotation.z = THREE.MathUtils.damp(leftBrow.rotation.z, targetLeftBrowZ, 14, dt);
      rightBrow.rotation.z = THREE.MathUtils.damp(rightBrow.rotation.z, targetRightBrowZ, 14, dt);
      leftBrow.position.y = THREE.MathUtils.damp(leftBrow.position.y, targetLeftBrowY, 14, dt);
      rightBrow.position.y = THREE.MathUtils.damp(rightBrow.position.y, targetRightBrowY, 14, dt);

      // Sweat drop visibility & drip animation when scared
      if (isScared) {
        sweatDrop.visible = true;
        sweatDrop.scale.setScalar(THREE.MathUtils.damp(sweatDrop.scale.x, 1, 16, dt));
        sweatDrop.position.y = 0.26 - ((elapsed * 0.18) % 0.09);
      } else {
        sweatDrop.scale.setScalar(THREE.MathUtils.damp(sweatDrop.scale.x, 0.001, 18, dt));
        if (sweatDrop.scale.x < 0.05) sweatDrop.visible = false;
      }

      // Floating celebration stars
      const showFloatStars = isWon || isPokeBurst || activeMood === 'combo';
      sparkleMeshes.forEach((m, idx) => {
        m.visible = showFloatStars;
        if (showFloatStars) {
          const { baseX, baseY, baseScale } = m.userData as {
            baseX: number;
            baseY: number;
            baseScale: number;
          };
          const pulse = 0.8 + Math.sin(elapsed * 6.5 + idx * 1.4) * 0.25;
          m.scale.setScalar(baseScale * pulse);
          m.position.x = baseX;
          m.position.y = baseY + Math.sin(elapsed * 4.5 + idx) * 0.06;
          m.rotation.z = Math.sin(elapsed * 3.0 + idx) * 0.25;
        }
      });

      // Body, arms, and feet kinematics per mood
      let targetY = 0.76 + Math.sin(elapsed * 2.6) * 0.038;
      let targetScaleX = 1 + Math.sin(elapsed * 2.6 - 0.5) * 0.02;
      let targetScaleY = 1 - Math.sin(elapsed * 2.6 - 0.5) * 0.022;
      let targetRotZ = Math.sin(elapsed * 1.4) * 0.04;
      let targetRotY = Math.sin(elapsed * 0.85) * 0.12 - 0.12;

      // Idle arm pose (relaxed slightly outward)
      let leftArmRotZ = 0.12 + Math.sin(elapsed * 2.5) * 0.08;
      let leftArmRotX = 0;
      let rightArmRotZ = -0.12 - Math.sin(elapsed * 2.5) * 0.08;
      let rightArmRotX = 0;

      let leftLegY = 0.22;
      let rightLegY = 0.22;
      let leftLegRotX = 0;
      let rightLegRotX = 0;

      if (isWon || isPokeBurst) {
        // Joyful jumping celebration!
        const hop = Math.abs(Math.sin(elapsed * 6.4));
        targetY = 0.78 + hop * 0.32;
        targetScaleY = 0.93 + hop * 0.14;
        targetScaleX = 1.07 - hop * 0.07;
        targetRotZ = Math.sin(elapsed * 6.4) * 0.11;
        // Both arms raised high in triumph!
        leftArmRotZ = -1.65 + Math.sin(elapsed * 10) * 0.16;
        rightArmRotZ = 1.65 - Math.sin(elapsed * 10) * 0.16;
        leftArmRotX = -0.2;
        rightArmRotX = -0.2;
        // Feet kick happily in midair
        leftLegY = 0.22 + hop * 0.28;
        rightLegY = 0.22 + hop * 0.28;
        leftLegRotX = Math.sin(elapsed * 12) * 0.35;
        rightLegRotX = -Math.sin(elapsed * 12) * 0.35;
        if (isPokeBurst && react.poke) {
          spinAngle += dt * 11;
          if (react.time > 0.56) react.poke = false;
        }
      } else if (isScared) {
        // Trembling scared shake, crouched slightly, hands pressed to cheeks!
        const trembleFreq = isGameOver ? 24 : 36;
        const trembleAmp = isGameOver ? 0.09 : 0.14;
        targetRotZ = Math.sin(elapsed * trembleFreq) * trembleAmp;
        targetY = 0.71 + Math.abs(Math.sin(elapsed * trembleFreq)) * 0.025;
        targetScaleY = 0.94;
        targetScaleX = 1.06;
        // Both hands brought up in front of cheeks
        leftArmRotZ = -1.1;
        leftArmRotX = -0.95;
        rightArmRotZ = 1.1;
        rightArmRotX = -0.95;
      } else if (isThinking) {
        // Gentle curious tilt, left hand raised toward chin, right hand on hip!
        targetY = 0.76 + Math.sin(elapsed * 1.9) * 0.03;
        targetRotZ = 0.06 + Math.sin(elapsed * 1.3) * 0.04;
        targetRotY = -0.05 + Math.sin(elapsed * 0.9) * 0.06;
        leftArmRotZ = -1.25 + Math.sin(elapsed * 2.2) * 0.05;
        leftArmRotX = -0.85;
        rightArmRotZ = 0.45;
        rightArmRotX = 0.25;
      } else if (isHappyBurst) {
        const hopT = Math.min(1, react.time / 0.52);
        const hop = Math.sin(hopT * Math.PI);
        targetY = 0.76 + hop * (activeMood === 'combo' ? 0.28 : 0.18);
        targetScaleY = 0.94 + hop * 0.12;
        targetScaleX = 1.06 - hop * 0.06;
        leftArmRotZ = -0.95 - hop * 0.55;
        rightArmRotZ = 0.95 + hop * 0.55;
        leftLegY = 0.22 + hop * 0.16;
        rightLegY = 0.22 + hop * 0.16;
      }

      if (!react.poke) {
        const nearest = Math.round(spinAngle / (Math.PI * 2)) * (Math.PI * 2);
        spinAngle = THREE.MathUtils.damp(spinAngle, nearest, 9, dt);
      }

      bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, targetY, 14, dt);
      bodyPivot.scale.set(
        THREE.MathUtils.damp(bodyPivot.scale.x, targetScaleX, 14, dt),
        THREE.MathUtils.damp(bodyPivot.scale.y, targetScaleY, 14, dt),
        THREE.MathUtils.damp(bodyPivot.scale.z, targetScaleX, 14, dt)
      );
      bodyPivot.rotation.z = THREE.MathUtils.damp(bodyPivot.rotation.z, targetRotZ, 13, dt);
      bodyPivot.rotation.y = THREE.MathUtils.damp(bodyPivot.rotation.y, spinAngle + targetRotY, 10, dt);

      leftArmPivot.rotation.z = THREE.MathUtils.damp(leftArmPivot.rotation.z, leftArmRotZ, 14, dt);
      leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, leftArmRotX, 14, dt);
      rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, rightArmRotZ, 14, dt);
      rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, rightArmRotX, 14, dt);

      leftLegGroup.position.y = THREE.MathUtils.damp(leftLegGroup.position.y, leftLegY, 14, dt);
      rightLegGroup.position.y = THREE.MathUtils.damp(rightLegGroup.position.y, rightLegY, 14, dt);
      leftLegGroup.rotation.x = THREE.MathUtils.damp(leftLegGroup.rotation.x, leftLegRotX, 14, dt);
      rightLegGroup.rotation.x = THREE.MathUtils.damp(rightLegGroup.rotation.x, rightLegRotX, 14, dt);

      // Gentle cream wobble
      creamGroup.rotation.z = Math.sin(elapsed * 3.0) * 0.045;

      // Grounded shadow follows height
      const jumpRatio = Math.max(0, bodyPivot.position.y - 0.76);
      const shadowScale = Math.max(0.58, 1 - jumpRatio * 0.75);
      shadowMesh.scale.set(shadowScale, shadowScale, 1);
      shadowMat.opacity = Math.max(0.28, 0.72 - jumpRatio * 0.8);

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    const handleResize = () => {
      if (disposed || !container) return;
      const w = Math.max(64, container.clientWidth || 96);
      const h = Math.max(64, container.clientHeight || 96);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', handleResize);

    tick();

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <button
      type="button"
      onClick={handlePoke}
      aria-label="Maskotu selamla"
      title="Maskot (tıkla!)"
      data-testid="mascot-3d"
      data-mood={mood}
      className={`relative shrink-0 cursor-pointer rounded-2xl bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#583B2E] ${className}`}
    >
      <div ref={mountRef} className="h-full w-full pointer-events-none" />
    </button>
  );
});

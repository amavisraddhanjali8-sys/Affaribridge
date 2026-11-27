import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface Chatbot3DReceptionistAvatarProps {
  variant?: "launcher" | "concierge";
  isSpeaking?: boolean;
  isHovered?: boolean;
  className?: string;
}

/**
 * Procedural micro-plush bump texture for velvety surface micro-relief.
 */
function createPlushBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.floor(110 + rand() * 55);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws a crisp zigzag chevron color split on a CanvasTexture (SRGBColorSpace).
 * Canvas Y=0 maps to UV v=1 (top of Lathe/Capsule geometry); Y=H maps to v=0 (bottom).
 */
function createChevronSplitTexture(
  topColor: string,
  bottomColor: string,
  splitYRatio: number,
  zigCount: number,
  zigAmp: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = topColor;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = bottomColor;
    ctx.beginPath();
    ctx.moveTo(0, h);
    const baseY = h * splitYRatio;
    const steps = zigCount * 2;
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * w;
      const y = baseY + (i % 2 === 0 ? zigAmp : -zigAmp);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Subtle woven plush grain
    let seed = 4242;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rand() > 0.5 ? "#ffffff" : "#000000";
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial contact shadow disc beneath the fox feet.
 */
function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      4,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, "rgba(20, 14, 14, 0.38)");
    grad.addColorStop(0.55, "rgba(20, 14, 14, 0.14)");
    grad.addColorStop(1, "rgba(20, 14, 14, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural radial warm neon tangerine-amber halo texture placed behind Zuki.
 */
function createNeonAuraTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      10,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, "rgba(255, 132, 34, 0.82)");
    grad.addColorStop(0.38, "rgba(255, 92, 10, 0.44)");
    grad.addColorStop(0.72, "rgba(255, 68, 0, 0.14)");
    grad.addColorStop(1, "rgba(255, 68, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function FoxMascotSvgFallback({
  variant,
  isHovered,
}: {
  variant: "launcher" | "concierge";
  isHovered: boolean;
}) {
  const idPrefix = `fox-fallback-${variant}`;
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-full h-full select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${idPrefix}-orange`} x1="18%" y1="8%" x2="82%" y2="92%">
          <stop offset="0%" stopColor="#FF7A21" />
          <stop offset="55%" stopColor="#F4580A" />
          <stop offset="100%" stopColor="#D84505" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-visor`} x1="20%" y1="8%" x2="80%" y2="92%">
          <stop offset="0%" stopColor="#1B1A20" />
          <stop offset="45%" stopColor="#09090D" />
          <stop offset="100%" stopColor="#030305" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-tail`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFE1B8" />
          <stop offset="45%" stopColor="#F55B0C" />
          <stop offset="100%" stopColor="#C93F04" />
        </linearGradient>
      </defs>

      <ellipse cx="60" cy="110" rx="28" ry="5" fill="rgba(20,16,18,0.24)" />
      <path d="M36 96 C14 96 10 74 20 62 C26 55 34 65 40 78 Z" fill={`url(#${idPrefix}-tail)`} />
      <g
        transform={isHovered ? "rotate(-10 82 72)" : "rotate(0 82 72)"}
        style={{ transition: "transform 220ms ease" }}
      >
        <path d="M78 74 C88 68 97 60 99 54 C101 49 95 45 90 50 C85 55 79 62 74 68 Z" fill={`url(#${idPrefix}-orange)`} />
        <path d="M90 50 C95 45 101 49 99 54 C97 58 94 61 90 63 L85 57 Z" fill="#1D1B1F" />
      </g>
      <path d="M42 73 C33 78 29 86 33 91 C37 95 43 91 47 83 Z" fill={`url(#${idPrefix}-orange)`} />
      <path d="M35 81 C31 85 30 89 33 91 C36 94 40 91 43 86 Z" fill="#1D1B1F" />
      <path d="M41 70 C40 86 41 102 51 104 L69 104 C79 102 80 86 79 70 Z" fill={`url(#${idPrefix}-orange)`} />
      <path d="M41 85 L52 79 L60 85 L68 79 L79 85 C79 97 76 104 69 104 L51 104 C44 104 41 97 41 85 Z" fill="#1D1B1F" />
      <ellipse cx="50" cy="105" rx="9" ry="5" fill="#18161A" />
      <ellipse cx="70" cy="105" rx="9" ry="5" fill="#18161A" />
      <path d="M31 44 C26 23 30 12 40 15 C47 17 52 28 53 39 Z" fill={`url(#${idPrefix}-orange)`} />
      <path d="M29 27 C29 17 33 13 40 15 C45 16 48 21 49 26 L41 24 L36 29 Z" fill="#1D1B1F" />
      <path d="M89 44 C94 23 90 12 80 15 C73 17 68 28 67 39 Z" fill={`url(#${idPrefix}-orange)`} />
      <path d="M91 27 C91 17 87 13 80 15 C75 16 72 21 71 26 L79 24 L84 29 Z" fill="#1D1B1F" />
      <ellipse cx="60" cy="54" rx="34" ry="27" fill={`url(#${idPrefix}-orange)`} />
      <ellipse cx="60" cy="54" rx="26" ry="20" fill={`url(#${idPrefix}-visor)`} />
      <ellipse cx="66" cy="41" rx="11" ry="3.8" transform="rotate(14 66 41)" fill="rgba(255,255,255,0.22)" />
      <path d="M42 57 Q49 48 56 57" fill="none" stroke="#FFBC54" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M64 57 Q71 48 78 57" fill="none" stroke="#FFBC54" strokeWidth="4.4" strokeLinecap="round" />
      <ellipse cx="60" cy="61.5" rx="3.2" ry="2.1" fill="#FFCA70" />
    </svg>
  );
}

/**
 * Interactive 3D Plush Fox Mascot ("Zuki"-inspired) rendered in Three.js WebGL.
 * Features rich tangerine-orange & deep charcoal chevron plush color blocking,
 * tall pointed charcoal-tipped fox ears, a deep obsidian glossy oval visor with
 * glowing warm amber crescent eyes & tiny nose dot, a fluffy orange/cream wagging
 * tail, and a friendly waving right paw.
 */
export default function Chatbot3DReceptionistAvatar({
  variant = "launcher",
  isSpeaking = false,
  isHovered = false,
  className = "",
}: Chatbot3DReceptionistAvatarProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const isSpeakingRef = useRef(isSpeaking);
  const isHoveredRef = useRef(isHovered);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  useEffect(() => {
    isHoveredRef.current = isHovered;
  }, [isHovered]);

  useEffect(() => {
    const container = containerRef.current;
    const mount = canvasMountRef.current;
    if (!container || !mount) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gl = renderer.getContext();
    const glRendererInfo = gl
      ? String(gl.getParameter(gl.RENDERER) || "")
      : "";
    const isSoftwareGl = /swiftshader|llvmpipe|software|mesa/i.test(
      glRendererInfo
    );

    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setClearColor(0x000000, 0);

    const width = Math.max(container.clientWidth || 96, 48);
    const height = Math.max(container.clientHeight || 96, 48);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    mount.innerHTML = "";
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Subtle studio IBL so the obsidian visor catches a crisp specular reflection without washing out colors
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(28, width / height, 0.1, 40);
    camera.position.set(0, 0.12, variant === "concierge" ? 5.8 : 5.95);
    camera.lookAt(0, 0.0, 0);

    // Calibrated studio + vivid warm neon rim lighting matching the glowing Zuki reference
    const hemiLight = new THREE.HemisphereLight(0xfff5ea, 0x2c140a, 0.58);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6ec, 1.5);
    keyLight.position.set(2.8, 4.2, 4.5);
    scene.add(keyLight);

    // Intense warm neon tangerine backlight rim for electric glowing plush silhouette
    const rimLight = new THREE.DirectionalLight(0xff5e00, 2.85);
    rimLight.position.set(-3.0, 2.2, -2.5);
    scene.add(rimLight);

    // Secondary right-side neon orange rim accent
    const rimLightRight = new THREE.DirectionalLight(0xff7b1a, 1.55);
    rimLightRight.position.set(3.2, 1.4, -2.2);
    scene.add(rimLightRight);

    // Warm neon tangerine under-bounce light reflecting upward off the glowing neon base ring
    const underNeonLight = new THREE.PointLight(0xff6200, 1.45, 7);
    underNeonLight.position.set(0, -1.35, 0.75);
    scene.add(underNeonLight);

    const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.3);
    fillLight.position.set(-2.5, -0.6, 3.0);
    scene.add(fillLight);

    // Procedural plush textures with bold, crisp Zuki color blocking
    const plushBump = createPlushBumpTexture();
    // Torso: vibrant tangerine upper chest -> bold dark charcoal zigzag chevron lower belly
    const torsoTex = createChevronSplitTexture("#F4560A", "#1C1A1E", 0.42, 4, 26);
    // Ears: dark charcoal pointed tip (top 40%) -> vibrant tangerine base
    const earTex = createChevronSplitTexture("#1C1A1E", "#F4560A", 0.44, 3, 22);
    // Arms: vibrant tangerine shoulder -> dark charcoal mitten paw (bottom 45%)
    const pawTex = createChevronSplitTexture("#F4560A", "#1C1A1E", 0.54, 3, 18);
    // Tail: warm cream flame tip (top 34%) -> rich tangerine fluffy tail body
    const tailTex = createChevronSplitTexture("#FFE2B8", "#F4560A", 0.36, 4, 24);
    const shadowTex = createSoftShadowTexture();
    const neonAuraTex = createNeonAuraTexture();

    const textures: THREE.Texture[] = [
      plushBump,
      torsoTex,
      earTex,
      pawTex,
      tailTex,
      shadowTex,
      neonAuraTex,
    ];

    // Saturated velvety plush PBR materials (low envMapIntensity so colors stay deep & rich)
    const orangePlushMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4560a,
      roughness: 0.84,
      metalness: 0.0,
      sheen: 0.28,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xff9a52),
      bumpMap: plushBump,
      bumpScale: 0.025,
      envMapIntensity: 0.16,
    });

    const charcoalPlushMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c1a1e,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.16,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color(0x3f3b44),
      bumpMap: plushBump,
      bumpScale: 0.022,
      envMapIntensity: 0.14,
    });

    const torsoMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: torsoTex,
      roughness: 0.86,
      metalness: 0.0,
      sheen: 0.22,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color(0xff934d),
      bumpMap: plushBump,
      bumpScale: 0.025,
      envMapIntensity: 0.15,
    });

    const earMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: earTex,
      roughness: 0.84,
      metalness: 0.0,
      sheen: 0.24,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xff944f),
      bumpMap: plushBump,
      bumpScale: 0.025,
      envMapIntensity: 0.16,
    });

    const pawMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: pawTex,
      roughness: 0.86,
      metalness: 0.0,
      sheen: 0.2,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color(0xff944f),
      bumpMap: plushBump,
      bumpScale: 0.022,
      envMapIntensity: 0.15,
    });

    const tailMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tailTex,
      roughness: 0.84,
      metalness: 0.0,
      sheen: 0.3,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(0xffd29d),
      bumpMap: plushBump,
      bumpScale: 0.026,
      envMapIntensity: 0.18,
    });

    // Deep jet-black glossy visor with crisp specular sheen so neon eyes pop dramatically
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: 0x020204,
      roughness: 0.05,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 0.9,
      envMapIntensity: 0.16,
    });

    // Crisp subtle top-right studio specular arc painted right on the visor dome
    const specHighlightMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });

    // Vivid glowing neon amber-gold happy crescent eyes & tiny oval nose dot
    const glowEyeMat = new THREE.MeshBasicMaterial({
      color: 0xffd574,
      toneMapped: false,
    });

    const glowHaloMat = new THREE.MeshBasicMaterial({
      color: 0xff7b14,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    // Vivid warm neon radial aura behind Zuki
    const neonAuraMat = new THREE.MeshBasicMaterial({
      map: neonAuraTex,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    // Sleek glowing neon tangerine energy ring hovering beneath Zuki's feet
    const neonRingMat = new THREE.MeshBasicMaterial({
      color: 0xff7a1a,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.82,
    });

    const materials: THREE.Material[] = [
      orangePlushMat,
      charcoalPlushMat,
      torsoMat,
      earMat,
      pawMat,
      tailMat,
      visorMat,
      specHighlightMat,
      glowEyeMat,
      glowHaloMat,
      neonAuraMat,
      neonRingMat,
      shadowMat,
    ];
    const geometries: THREE.BufferGeometry[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };

    const mascotRoot = new THREE.Group();
    scene.add(mascotRoot);

    const bodyRig = new THREE.Group();
    bodyRig.position.set(0, -0.06, 0);
    mascotRoot.add(bodyRig);

    // 1. Plump pear-shaped Torso (tangerine upper chest + dark charcoal chevron lower body)
    const torsoProfile = [
      new THREE.Vector2(0.0, -0.86),
      new THREE.Vector2(0.34, -0.84),
      new THREE.Vector2(0.54, -0.68),
      new THREE.Vector2(0.61, -0.44),
      new THREE.Vector2(0.56, -0.18),
      new THREE.Vector2(0.46, 0.02),
      new THREE.Vector2(0.32, 0.14),
      new THREE.Vector2(0.0, 0.16),
    ];
    const torsoGeo = trackGeo(new THREE.LatheGeometry(torsoProfile, 32));
    const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
    torsoMesh.position.set(0, -0.18, 0);
    bodyRig.add(torsoMesh);

    // 2 & 3. Grounded Dark Charcoal Rounded Paw-Feet
    const footGeo = trackGeo(new THREE.SphereGeometry(0.23, 20, 16));
    const leftFoot = new THREE.Mesh(footGeo, charcoalPlushMat);
    leftFoot.scale.set(1.08, 0.62, 1.32);
    leftFoot.position.set(-0.28, -0.99, 0.08);
    bodyRig.add(leftFoot);

    const rightFoot = new THREE.Mesh(footGeo, charcoalPlushMat);
    rightFoot.scale.set(1.08, 0.62, 1.32);
    rightFoot.position.set(0.28, -0.99, 0.08);
    bodyRig.add(rightFoot);

    // 4. Left Arm (resting down gently with charcoal paw tip)
    const armGeo = trackGeo(new THREE.CapsuleGeometry(0.155, 0.36, 12, 18));
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.48, -0.22, 0.08);
    const leftArmMesh = new THREE.Mesh(armGeo, pawMat);
    leftArmMesh.position.set(-0.11, -0.22, 0.04);
    leftArmMesh.rotation.z = -0.44;
    leftArmMesh.rotation.x = -0.14;
    leftArmPivot.add(leftArmMesh);
    bodyRig.add(leftArmPivot);

    // 5. Right Arm (cheerfully raised waving outward with charcoal mitten paw)
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.48, -0.17, 0.1);
    const rightArmMesh = new THREE.Mesh(armGeo, pawMat);
    rightArmMesh.position.set(0.2, 0.18, 0.06);
    rightArmMesh.rotation.z = 2.28;
    rightArmMesh.rotation.x = -0.18;
    rightArmPivot.add(rightArmMesh);
    bodyRig.add(rightArmPivot);

    // 6. Big Fluffy Curved Fox Tail behind-left with cream flame tip
    const tailPivot = new THREE.Group();
    tailPivot.position.set(-0.38, -0.7, -0.3);
    const tailProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.16, 0.08),
      new THREE.Vector2(0.35, 0.34),
      new THREE.Vector2(0.44, 0.66),
      new THREE.Vector2(0.38, 0.96),
      new THREE.Vector2(0.22, 1.2),
      new THREE.Vector2(0.045, 1.34),
      new THREE.Vector2(0.0, 1.38),
    ];
    const tailGeo = trackGeo(new THREE.LatheGeometry(tailProfile, 26));
    const tailMesh = new THREE.Mesh(tailGeo, tailMat);
    tailMesh.scale.set(1.02, 1.02, 0.88);
    tailMesh.rotation.z = 0.78;
    tailMesh.rotation.x = -0.18;
    tailPivot.add(tailMesh);
    bodyRig.add(tailPivot);

    // 7. Head Rig
    const headRig = new THREE.Group();
    headRig.position.set(0, 0.42, 0.02);
    bodyRig.add(headRig);

    // Plush Rounded Tangerine Hood
    const hoodGeo = trackGeo(new THREE.SphereGeometry(0.84, 36, 28));
    const hoodMesh = new THREE.Mesh(hoodGeo, orangePlushMat);
    hoodMesh.scale.set(1.08, 0.91, 0.96);
    headRig.add(hoodMesh);

    // 8 & 9. Tall Sculpted Pointed Fox Ears with Charcoal Chevron Tips
    const earProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.36, 0.02),
      new THREE.Vector2(0.35, 0.2),
      new THREE.Vector2(0.28, 0.5),
      new THREE.Vector2(0.17, 0.76),
      new THREE.Vector2(0.06, 0.92),
      new THREE.Vector2(0.0, 0.96),
    ];
    const earGeo = trackGeo(new THREE.LatheGeometry(earProfile, 24));

    const leftEarPivot = new THREE.Group();
    leftEarPivot.position.set(-0.44, 0.58, -0.02);
    leftEarPivot.rotation.set(0.06, 0.14, 0.26);
    const leftEarMesh = new THREE.Mesh(earGeo, earMat);
    leftEarMesh.scale.set(1.04, 1.05, 0.76);
    leftEarPivot.add(leftEarMesh);
    headRig.add(leftEarPivot);

    const rightEarPivot = new THREE.Group();
    rightEarPivot.position.set(0.44, 0.58, -0.02);
    rightEarPivot.rotation.set(0.06, -0.14, -0.26);
    const rightEarMesh = new THREE.Mesh(earGeo, earMat);
    rightEarMesh.scale.set(1.04, 1.05, 0.76);
    rightEarPivot.add(rightEarMesh);
    headRig.add(rightEarPivot);

    // 10. Deep Glossy Jet-Black Oval Visor Face Dome
    const visorGeo = trackGeo(new THREE.SphereGeometry(0.77, 36, 28));
    const visorMesh = new THREE.Mesh(visorGeo, visorMat);
    visorMesh.scale.set(0.93, 0.74, 0.52);
    visorMesh.position.set(0, -0.02, 0.45);
    headRig.add(visorMesh);

    // Soft glass reflection streak on top-right of visor dome
    const specGeo = trackGeo(new THREE.CircleGeometry(0.16, 24));
    const specMesh = new THREE.Mesh(specGeo, specHighlightMat);
    specMesh.scale.set(1.75, 0.48, 1);
    specMesh.position.set(0.24, 0.34, 0.79);
    specMesh.rotation.set(-0.42, 0.22, -0.42);
    headRig.add(specMesh);

    // 11 & 12. Glowing Warm Amber Happy Crescent Eyes (`^  ^`) + Tiny Glowing Nose Dot
    const eyesGroup = new THREE.Group();
    eyesGroup.position.set(0, -0.03, 0.84);
    headRig.add(eyesGroup);

    const eyeArcGeo = trackGeo(
      new THREE.TorusGeometry(0.165, 0.056, 16, 28, Math.PI * 0.88)
    );
    const eyeHaloGeo = trackGeo(new THREE.CircleGeometry(0.25, 20));

    const leftEyeGroup = new THREE.Group();
    leftEyeGroup.position.set(-0.28, -0.06, 0.0);
    leftEyeGroup.rotation.y = -0.18;
    const leftEyeMesh = new THREE.Mesh(eyeArcGeo, glowEyeMat);
    leftEyeMesh.rotation.z = Math.PI * 0.06;
    leftEyeMesh.scale.set(1.12, 0.84, 0.65);
    leftEyeGroup.add(leftEyeMesh);
    const leftEyeHalo = new THREE.Mesh(eyeHaloGeo, glowHaloMat);
    leftEyeHalo.position.set(0, 0.05, -0.018);
    leftEyeGroup.add(leftEyeHalo);
    eyesGroup.add(leftEyeGroup);

    const rightEyeGroup = new THREE.Group();
    rightEyeGroup.position.set(0.28, -0.06, 0.0);
    rightEyeGroup.rotation.y = 0.18;
    const rightEyeMesh = new THREE.Mesh(eyeArcGeo, glowEyeMat);
    rightEyeMesh.rotation.z = Math.PI * 0.06;
    rightEyeMesh.scale.set(1.12, 0.84, 0.65);
    rightEyeGroup.add(rightEyeMesh);
    const rightEyeHalo = new THREE.Mesh(eyeHaloGeo, glowHaloMat);
    rightEyeHalo.position.set(0, 0.05, -0.018);
    rightEyeGroup.add(rightEyeHalo);
    eyesGroup.add(rightEyeGroup);

    // Tiny Glowing Amber Oval Nose Dot
    const noseGeo = trackGeo(new THREE.SphereGeometry(0.048, 16, 12));
    const noseMesh = new THREE.Mesh(noseGeo, glowEyeMat);
    noseMesh.scale.set(1.36, 0.84, 0.55);
    noseMesh.position.set(0, -0.12, 0.04);
    eyesGroup.add(noseMesh);

    // Grounded soft shadow disc + glowing neon tangerine energy ring
    const shadowGeo = trackGeo(new THREE.CircleGeometry(0.88, 28));
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0, -1.18, 0);
    mascotRoot.add(shadowDisc);

    const neonRingGeo = trackGeo(new THREE.TorusGeometry(0.76, 0.028, 12, 48));
    const neonRing = new THREE.Mesh(neonRingGeo, neonRingMat);
    neonRing.rotation.x = Math.PI / 2;
    neonRing.position.set(0, -1.14, 0.02);
    mascotRoot.add(neonRing);

    const neonAuraGeo = trackGeo(new THREE.PlaneGeometry(3.2, 3.2));
    const neonAuraMesh = new THREE.Mesh(neonAuraGeo, neonAuraMat);
    neonAuraMesh.position.set(0, 0.06, -1.05);
    scene.add(neonAuraMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const targetLook = { x: 0, y: 0 };
    const currentLook = { x: 0, y: 0 };
    let hoverBlend = 0;
    let blinkTimer = 3.2;
    let blinkProgress = 0;

    const handlePointerMove = (e: PointerEvent) => {
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = THREE.MathUtils.clamp((e.clientX - cx) / 360, -1, 1);
      const dy = THREE.MathUtils.clamp((cy - e.clientY) / 320, -1, 1);
      targetLook.x = dx;
      targetLook.y = dy;
    };

    const handlePointerLeaveWindow = () => {
      targetLook.x = 0;
      targetLook.y = 0;
    };

    if (typeof window !== "undefined") {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      window.addEventListener("pointerleave", handlePointerLeaveWindow);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.round(entry.contentRect.width), 48);
      const h = Math.max(Math.round(entry.contentRect.height), 48);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let attrTick = 0;

    // Gentle pacing on software WebGL so headless/non-GPU browsers stay super responsive
    const afterDraw = (fn: () => void) => {
      if (isSoftwareGl) {
        timerId = window.setTimeout(fn, 240);
      } else {
        rafId = window.requestAnimationFrame(fn);
      }
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      elapsed += prefersReducedMotion ? dt * 0.15 : dt;

      const speaking = isSpeakingRef.current;
      const hovered = isHoveredRef.current;

      const damping = 1 - Math.exp(-8 * dt);
      currentLook.x += (targetLook.x - currentLook.x) * damping;
      currentLook.y += (targetLook.y - currentLook.y) * damping;

      const targetHover = hovered || speaking ? 1 : 0;
      hoverBlend += (targetHover - hoverBlend) * (1 - Math.exp(-7 * dt));

      const idleBob = Math.sin(elapsed * 2.4) * 0.04;
      const excitedBounce =
        (speaking ? Math.abs(Math.sin(elapsed * 6.5)) * 0.05 : 0) +
        hoverBlend * 0.04;
      bodyRig.position.y = -0.06 + idleBob + excitedBounce;

      const yaw = currentLook.x * 0.34 + Math.sin(elapsed * 1.1) * 0.045;
      const pitch = -currentLook.y * 0.15;
      mascotRoot.rotation.y = yaw * 0.55;
      headRig.rotation.y = yaw * 0.48;
      headRig.rotation.x = pitch + (speaking ? Math.sin(elapsed * 7) * 0.04 : 0);
      headRig.rotation.z = -currentLook.x * 0.06 + hoverBlend * 0.05;

      eyesGroup.position.x = currentLook.x * 0.06;
      eyesGroup.position.y = -0.03 + currentLook.y * 0.04;

      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkProgress = 1;
        blinkTimer = 3.4 + Math.random() * 2.2;
      }
      if (blinkProgress > 0) {
        blinkProgress = Math.max(0, blinkProgress - dt * 5.8);
      }
      const blinkSquash =
        blinkProgress > 0
          ? 1 - Math.sin(blinkProgress * Math.PI) * 0.72
          : 1;
      const eyeScaleY = blinkSquash * (1 + hoverBlend * 0.1);
      leftEyeGroup.scale.y = eyeScaleY;
      rightEyeGroup.scale.y = eyeScaleY;

      const neonPulse = 0.5 + 0.5 * Math.sin(elapsed * 2.8);
      glowHaloMat.opacity =
        0.42 + neonPulse * 0.16 + hoverBlend * 0.16 + (speaking ? Math.sin(elapsed * 9) * 0.1 : 0);
      neonRingMat.opacity = 0.64 + neonPulse * 0.24 + hoverBlend * 0.16;
      const ringScale = 1 + neonPulse * 0.055 + hoverBlend * 0.08;
      neonRing.scale.set(ringScale, ringScale, 1);
      neonAuraMat.opacity = 0.46 + neonPulse * 0.18 + hoverBlend * 0.2;
      underNeonLight.intensity = 1.3 + neonPulse * 0.45 + hoverBlend * 0.5;

      const waveSpeed = hovered || speaking ? 7.8 : 3.2;
      const waveAmp = hovered || speaking ? 0.34 : 0.12;
      rightArmPivot.rotation.z = Math.sin(elapsed * waveSpeed) * waveAmp + hoverBlend * 0.18;
      leftArmPivot.rotation.z = Math.sin(elapsed * 2.2 + 0.6) * 0.06;

      leftEarPivot.rotation.z = 0.26 + Math.sin(elapsed * 2.8) * 0.03 - hoverBlend * 0.05;
      rightEarPivot.rotation.z = -0.26 - Math.sin(elapsed * 2.8 + 0.4) * 0.03 + hoverBlend * 0.05;

      const tailWagSpeed = hovered || speaking ? 6.2 : 2.6;
      const tailWagAmp = hovered || speaking ? 0.22 : 0.09;
      tailPivot.rotation.y = Math.sin(elapsed * tailWagSpeed) * tailWagAmp;
      tailPivot.rotation.z = Math.cos(elapsed * tailWagSpeed * 0.5) * 0.05;

      const shadowScale = 1 - (idleBob + excitedBounce) * 0.7;
      shadowDisc.scale.set(shadowScale, shadowScale, 1);

      renderer.render(scene, camera);

      attrTick++;
      if (attrTick % 6 === 0 && container) {
        container.setAttribute("data-eye-x", currentLook.x.toFixed(2));
        container.setAttribute("data-eye-y", currentLook.y.toFixed(2));
        container.setAttribute("data-yaw", yaw.toFixed(2));
      }

      if (!prefersReducedMotion) {
        afterDraw(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      if (typeof window !== "undefined") {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerleave", handlePointerLeaveWindow);
      }
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
    };
  }, [variant]);

  return (
    <div
      ref={containerRef}
      data-testid={`receptionist-3d-${variant}`}
      data-eye-x="0.00"
      data-eye-y="0.00"
      data-yaw="0.00"
      className={`relative w-full h-full select-none pointer-events-none ${className}`}
    >
      {webglFailed ? (
        <FoxMascotSvgFallback variant={variant} isHovered={isHovered} />
      ) : (
        <div ref={canvasMountRef} className="w-full h-full" />
      )}
    </div>
  );
}

import * as THREE from "three";
import { WayangAudio } from "./audio";
import {
  AdaptiveSave,
  Difficulty,
  ModeId,
  applyRunResult,
  difficultyFor,
  loadSave,
  pickBook,
  storeSave,
  unlockBook,
} from "./adaptive";

type Wall = { minX: number; maxX: number; minZ: number; maxZ: number };

interface Puppet {
  group: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  frozen: boolean;
  phase: number;
  kind: number;
  retreat: number;
  seenLit: number;
  stalkTime: number;
  nearCool: number;
  mat: THREE.MeshBasicMaterial;
}

interface Scroll {
  group: THREE.Group;
  x: number;
  z: number;
  taken: boolean;
  phase: number;
}

const MANTRA = [
  "Hong wilaheng",
  "Sekar jagad",
  "Cahya kencana",
  "Tutup lawang",
  "Bali sunya",
];

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d")!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function woodTexture() {
  return canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#3a2416";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      c.strokeStyle = `rgba(${20 + Math.random() * 40}, ${10 + Math.random() * 20}, 6, 0.35)`;
      c.lineWidth = 1 + Math.random() * 2;
      c.beginPath();
      const y = Math.random() * h;
      c.moveTo(0, y);
      c.bezierCurveTo(w * 0.3, y + 8, w * 0.6, y - 8, w, y + 4);
      c.stroke();
    }
  });
}

function floorTexture() {
  return canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = "#2a2118";
    c.fillRect(0, 0, w, h);
    const tile = 64;
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        c.fillStyle = ((x + y) / tile) % 2 === 0 ? "#3b2c1e" : "#32261b";
        c.fillRect(x + 1, y + 1, tile - 2, tile - 2);
        c.strokeStyle = "rgba(196, 150, 74, 0.18)";
        c.strokeRect(x + 8, y + 8, tile - 16, tile - 16);
        c.beginPath();
        c.arc(x + tile / 2, y + tile / 2, 8, 0, Math.PI * 2);
        c.stroke();
      }
    }
  });
}

function batikTexture() {
  return canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#1c2830";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#c6a15a";
    c.lineWidth = 2;
    for (let y = 16; y < h; y += 32) {
      for (let x = 16; x < w; x += 32) {
        c.beginPath();
        c.moveTo(x, y - 10);
        c.quadraticCurveTo(x + 12, y, x, y + 10);
        c.quadraticCurveTo(x - 12, y, x, y - 10);
        c.stroke();
        c.fillStyle = "rgba(140, 42, 36, 0.55)";
        c.beginPath();
        c.arc(x, y, 3, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
}

function blangkonTexture() {
  return canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#5a3d24";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#d8b46a";
    c.lineWidth = 3;
    for (let y = 20; y < h; y += 40) {
      for (let x = 20; x < w; x += 40) {
        const ox = ((y / 40) % 2) * 20;
        c.beginPath();
        c.moveTo(x + ox, y - 12);
        c.quadraticCurveTo(x + ox + 14, y, x + ox, y + 12);
        c.quadraticCurveTo(x + ox - 14, y, x + ox, y - 12);
        c.stroke();
        c.fillStyle = "#efe0b8";
        c.beginPath();
        c.arc(x + ox, y, 3, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.strokeStyle = "#c9a25a";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, h * 0.82);
    c.lineTo(w, h * 0.82);
    c.stroke();
  });
}

function wayangTexture(kind: number) {
  const palettes = [
    { body: "#1a120c", gold: "#e0b15a", red: "#9c2f28", face: "#d7a15a" },
    { body: "#141820", gold: "#d7c07a", red: "#7d2430", face: "#c99262" },
    { body: "#1c1014", gold: "#f0c36a", red: "#b33a2b", face: "#e0b070" },
    { body: "#10140f", gold: "#c9a24e", red: "#6e2a22", face: "#c4894e" },
  ];
  const p = palettes[kind % palettes.length];
  return canvasTex(256, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, 18);
    // crown
    c.fillStyle = p.gold;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(16, 46);
    c.lineTo(-16, 46);
    c.closePath();
    c.fill();
    c.fillStyle = p.red;
    c.fillRect(-18, 42, 36, 8);
    // head profile facing right
    c.fillStyle = p.face;
    c.beginPath();
    c.moveTo(-16, 52);
    c.quadraticCurveTo(-22, 78, -10, 96);
    c.quadraticCurveTo(8, 104, 18, 86);
    c.lineTo(46, 78);
    c.lineTo(20, 70);
    c.quadraticCurveTo(22, 56, 8, 50);
    c.closePath();
    c.fill();
    c.fillStyle = "#1a0e08";
    c.beginPath();
    c.ellipse(6, 68, 5, 3, -0.3, 0, Math.PI * 2);
    c.fill();
    // torso
    c.fillStyle = p.body;
    c.beginPath();
    c.moveTo(-22, 104);
    c.lineTo(24, 104);
    c.lineTo(30, 210);
    c.lineTo(-28, 214);
    c.closePath();
    c.fill();
    c.strokeStyle = p.gold;
    c.lineWidth = 3;
    c.stroke();
    // punched ornament
    c.fillStyle = p.gold;
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      c.arc(-8 + (i % 3) * 10, 124 + Math.floor(i / 3) * 22, 3.2, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = p.red;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-16, 170);
    c.quadraticCurveTo(0, 186, 18, 168);
    c.stroke();
    // sash
    c.fillStyle = p.red;
    c.fillRect(-26, 200, 54, 12);
    // skirt
    c.fillStyle = p.body;
    c.beginPath();
    c.moveTo(-28, 212);
    c.lineTo(30, 210);
    c.lineTo(42, 330);
    c.lineTo(-44, 334);
    c.closePath();
    c.fill();
    c.strokeStyle = p.gold;
    c.stroke();
    c.fillStyle = p.gold;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        c.beginPath();
        c.arc(-28 + col * 14, 236 + row * 20, 2.4, 0, Math.PI * 2);
        c.fill();
      }
    }
    // front arm long
    c.strokeStyle = p.face;
    c.lineWidth = 8;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(16, 120);
    c.quadraticCurveTo(70, 150, 62, 230);
    c.stroke();
    c.strokeStyle = p.gold;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(62, 230);
    c.lineTo(78, 300);
    c.stroke();
    // back arm
    c.strokeStyle = p.face;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(-16, 124);
    c.quadraticCurveTo(-62, 168, -48, 250);
    c.stroke();
    // legs
    c.strokeStyle = p.body;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(-16, 328);
    c.lineTo(-22, 430);
    c.moveTo(14, 326);
    c.lineTo(24, 428);
    c.stroke();
    c.strokeStyle = p.gold;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-34, 432);
    c.lineTo(-8, 432);
    c.moveTo(12, 430);
    c.lineTo(40, 430);
    c.stroke();
    // gapit rod
    c.strokeStyle = "#6b4423";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 210);
    c.lineTo(0, 490);
    c.stroke();
    c.restore();
  });
}

function glowTexture(inner: string, outer: string) {
  return canvasTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.35, outer);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

export class RumahWayang {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.1, 120);
  readonly audio = new WayangAudio();
  save: AdaptiveSave = loadSave();
  mode: ModeId = "kliwon";
  state: "title" | "play" | "pause" | "won" | "lost" = "title";

  private walls: Wall[] = [];
  private puppets: Puppet[] = [];
  private scrolls: Scroll[] = [];
  private player = new THREE.Group();
  private lantern = new THREE.Group();
  private spot!: THREE.SpotLight;
  private coneMesh!: THREE.Mesh;
  private flame!: THREE.Mesh;
  private px = 0;
  private pz = 13.2;
  private yaw = Math.PI;
  private camYaw = Math.PI;
  private keys = new Set<string>();
  private joy = { active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };
  private look = { active: false, id: -1, lx: 0 };
  private clock = new THREE.Clock();
  private elapsed = 0;
  private hearts = 3;
  private maxHearts = 3;
  private catches = 0;
  private nearMisses = 0;
  private invuln = 0;
  private flicker = 0;
  private nextFlicker = 6;
  private collected = 0;
  private freezeLit = 0;
  private freezeWindow = 0;
  private diff!: Difficulty;
  private auraNow = 2;
  private eased = false;
  private perkWide = 0;
  private perkQuiet = 0;
  private mist: THREE.Points | null = null;
  private fireflies: THREE.Points | null = null;
  private titleAngle = 0;
  private rewardId = 1;
  private consolation = false;
  private shiftNote = "";
  private bob = 0;
  private rig!: THREE.Group;
  private legL!: THREE.Group;
  private legR!: THREE.Group;
  private armRShoulder!: THREE.Group;
  private armRElbow!: THREE.Group;
  private lanternHand!: THREE.Object3D;
  private walking = 0;
  private moving = false;
  private lastCreak = 0;
  onHud: () => void = () => {};
  onEnd: (won: boolean) => void = () => {};
  onToast: (text: string) => void = () => {};

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.45;
    this.scene.background = new THREE.Color("#0c1218");
    this.scene.fog = new THREE.FogExp2("#121820", 0.022);
    this.buildWorld();
    this.buildPlayer();
    this.bindInput(canvas);
    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.renderer.setAnimationLoop(() => this.frame());
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private addWall(minX: number, maxX: number, minZ: number, maxZ: number, height = 3.2, color = "#4a301c") {
    this.walls.push({ minX, maxX, minZ, maxZ });
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(maxX - minX, height, maxZ - minZ),
      new THREE.MeshStandardMaterial({ color, roughness: 0.82, map: woodTexture() }),
    );
    mesh.position.set((minX + maxX) / 2, height / 2, (minZ + maxZ) / 2);
    this.scene.add(mesh);
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(maxX - minX + 0.08, 0.12, maxZ - minZ + 0.08),
      new THREE.MeshStandardMaterial({ color: "#c6a15a", roughness: 0.45, metalness: 0.35 }),
    );
    trim.position.set(mesh.position.x, height, mesh.position.z);
    this.scene.add(trim);
  }

  private pillar(x: number, z: number, h = 4.4) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.28, 0.85),
      new THREE.MeshStandardMaterial({ color: "#2c241c", roughness: 0.7 }),
    );
    base.position.y = 0.14;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, h, 10),
      new THREE.MeshStandardMaterial({ color: "#5a3820", roughness: 0.62, map: woodTexture() }),
    );
    shaft.position.y = h / 2;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: "#d4af62", metalness: 0.55, roughness: 0.35 }),
    );
    band.position.y = h * 0.72;
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.18, 0.7),
      new THREE.MeshStandardMaterial({ color: "#3a2618", roughness: 0.6 }),
    );
    cap.position.y = h;
    g.add(base, shaft, band, cap);
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.walls.push({ minX: x - 0.38, maxX: x + 0.38, minZ: z - 0.38, maxZ: z + 0.38 });
  }

  private roof(cx: number, cz: number, y: number, radius: number, height: number, color: string) {
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 4),
      new THREE.MeshStandardMaterial({ color, roughness: 0.78, flatShading: true }),
    );
    roof.position.set(cx, y, cz);
    roof.name = "roof";
    roof.rotation.y = Math.PI / 4;
    this.scene.add(roof);
    const ridge = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.42, height * 0.55, 4),
      new THREE.MeshStandardMaterial({ color: "#2a1810", roughness: 0.7, flatShading: true }),
    );
    ridge.position.set(cx, y + height * 0.42, cz);
    ridge.name = "roof";
    ridge.rotation.y = Math.PI / 4;
    this.scene.add(ridge);
  }

  private lampPost(x: number, z: number) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 2.1, 6),
      new THREE.MeshStandardMaterial({ color: "#3b2a1c" }),
    );
    pole.position.set(x, 1.05, z);
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color: "#ffcf7a", emissive: "#ff9a3c", emissiveIntensity: 1.6 }),
    );
    glass.position.set(x, 2.15, z);
    const light = new THREE.PointLight("#ffb15a", 1.3, 7, 2);
    light.position.set(x, 2.1, z);
    this.scene.add(pole, glass, light);
  }

  private plant(x: number, z: number, scale = 1) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.22, 0.36, 8),
      new THREE.MeshStandardMaterial({ color: "#6a3a28", roughness: 0.8 }),
    );
    pot.position.y = 0.18;
    g.add(pot);
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 6, 5),
        new THREE.MeshStandardMaterial({ color: i % 2 ? "#1d3a28" : "#244832", roughness: 0.9 }),
      );
      leaf.scale.set(0.45, 1.3, 0.25);
      leaf.position.set(Math.sin(i) * 0.18, 0.7, Math.cos(i * 1.7) * 0.16);
      leaf.rotation.z = (i - 2) * 0.25;
      g.add(leaf);
    }
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    this.scene.add(g);
  }

  private gunungan(x: number, z: number, rot = 0) {
    const tex = canvasTex(256, 384, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = "#1a120c";
      c.beginPath();
      c.moveTo(w / 2, 8);
      c.quadraticCurveTo(w - 8, h * 0.42, w - 28, h - 16);
      c.lineTo(28, h - 16);
      c.quadraticCurveTo(8, h * 0.42, w / 2, 8);
      c.fill();
      c.strokeStyle = "#e0b15a";
      c.lineWidth = 6;
      c.stroke();
      c.strokeStyle = "#9c2f28";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(w / 2, 40);
      c.lineTo(w / 2, h - 36);
      c.stroke();
      c.fillStyle = "#e0b15a";
      for (let i = 0; i < 18; i++) {
        const yy = 70 + i * 14;
        c.beginPath();
        c.arc(w / 2 + Math.sin(i) * 28, yy, 3, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#c6a15a";
      c.fillRect(w / 2 - 36, h - 28, 72, 10);
    });
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.3), mat);
    mesh.position.set(x, 1.7, z);
    mesh.rotation.y = rot;
    this.scene.add(mesh);
  }

  private buildWorld() {
    const hemi = new THREE.HemisphereLight("#b7c6d8", "#3a2818", 1.05);
    this.scene.add(hemi);
    const moon = new THREE.DirectionalLight("#c5d4ea", 1.15);
    moon.position.set(-8, 16, 6);
    this.scene.add(moon);
    const warm = new THREE.PointLight("#ffb060", 3.2, 22, 1.4);
    warm.position.set(0, 3.6, 0);
    this.scene.add(warm);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({ color: "#141810", roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    this.scene.add(ground);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 32),
      new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.86 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;
    this.scene.add(floor);

    const pendopo = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.28, 9.2),
      new THREE.MeshStandardMaterial({ color: "#4a301c", map: woodTexture(), roughness: 0.7 }),
    );
    pendopo.position.set(0, 0.14, 0);
    this.scene.add(pendopo);

    // outer walls
    this.addWall(-16.4, 16.4, -16.5, -15.8, 3.6, "#3a2618");
        this.addWall(-16.5, -15.8, -16.4, 16.4, 3.5, "#3a2618");
    this.addWall(15.8, 16.5, -16.4, 16.4, 3.5, "#3a2618");

    // north chamber walls with doorway
    this.addWall(-12, -1.7, -8.3, -7.7, 3.1, "#4e3420");
    this.addWall(1.7, 12, -8.3, -7.7, 3.1, "#4e3420");
    // west and east galleries
    this.addWall(-8.3, -7.7, -7.6, -1.6, 3.0, "#46301e");
    this.addWall(-8.3, -7.7, 1.6, 7.2, 3.0, "#46301e");
    this.addWall(7.7, 8.3, -7.6, -1.6, 3.0, "#46301e");
    this.addWall(7.7, 8.3, 1.6, 7.2, 3.0, "#46301e");

    this.pillar(-3.1, -3.1);
    this.pillar(3.1, -3.1);
    this.pillar(-3.1, 3.1);
    this.pillar(3.1, 3.1);

    this.roof(0, 0, 8.4, 7.8, 2.2, "#7a4c2c");
    for (let i = 0; i < 4; i++) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(8.6 - i * 1.3, 0.12, 0.16),
        new THREE.MeshStandardMaterial({ color: i % 2 ? "#c6a15a" : "#7a4a2a", roughness: 0.55 }),
      );
      beam.position.set(0, 6.3 + i * 0.32, -3.4 + i * 0.12);
      this.scene.add(beam);
    }
    this.roof(0, 0, 9.6, 4.8, 1.8, "#684028");
    this.roof(0, 0, 10.7, 2.6, 1.4, "#5a3622");

    // side roofs
    this.roof(-11.5, -11.2, 4.6, 4.2, 1.8, "#321c12");
    this.roof(11.5, -11.2, 4.6, 4.2, 1.8, "#321c12");

    this.gunungan(0, -7.45, 0);
    this.gunungan(-7.45, 0, Math.PI / 2);
    this.gunungan(7.45, 0, -Math.PI / 2);

    this.lampPost(-5.6, 6.4);
    this.lampPost(5.6, 6.4);
    this.lampPost(-12.4, 4.5);
    this.lampPost(12.4, 4.5);
    this.lampPost(0, -12.6);

    this.plant(-13.2, 10.5, 1.2);
    this.plant(13.4, 9.8, 1.1);
    this.plant(-13.5, -4.2, 1);
    this.plant(13.2, -3.6, 1.15);
    this.plant(-4.8, 12.4, 0.9);
    this.plant(6.2, 12.6, 1);

    // well
    const well = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.15, 0.7, 14),
      new THREE.MeshStandardMaterial({ color: "#4a463e", roughness: 0.9 }),
    );
    well.position.set(10.6, 0.35, 11.2);
    this.scene.add(well);
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(0.82, 16),
      new THREE.MeshStandardMaterial({ color: "#163038", roughness: 0.2, metalness: 0.4 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(10.6, 0.72, 11.2);
    this.scene.add(water);
    this.walls.push({ minX: 9.5, maxX: 11.7, minZ: 10.1, maxZ: 12.3 });

    // gapura posts at south
    for (const x of [-2.4, 2.4]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 3.4, 0.55),
        new THREE.MeshStandardMaterial({ color: "#5a3822", map: woodTexture() }),
      );
      post.position.set(x, 1.7, 14.6);
      this.scene.add(post);
    }
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.4, 0.7),
      new THREE.MeshStandardMaterial({ color: "#3a2416" }),
    );
    lintel.position.set(0, 3.5, 14.6);
    this.scene.add(lintel);
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(1.3, 0.9, 4),
      new THREE.MeshStandardMaterial({ color: "#2a1810", flatShading: true }),
    );
    crown.position.set(0, 4.15, 14.6);
    crown.rotation.y = Math.PI / 4;
    this.scene.add(crown);

    // offering table
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.55, 0.9),
      new THREE.MeshStandardMaterial({ color: "#3c2818", map: woodTexture() }),
    );
    table.position.set(0, 0.55, -1.2);
    this.scene.add(table);

    this.decorateWayang(-4.6, -5.6, 0.2, 0);
    this.decorateWayang(4.8, -5.4, -0.2, 1);
    this.decorateWayang(-12.2, 1.5, 1.2, 2);
    this.decorateWayang(12.0, 1.2, -1.1, 3);
    this.buildSky();
    this.buildMist();
    this.buildFireflies();
  }


  private decorateWayang(x: number, z: number, rot: number, kind: number) {
    const mat = new THREE.MeshBasicMaterial({ map: wayangTexture(kind), transparent: true, side: THREE.DoubleSide, alphaTest: 0.08 });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.1), mat);
    card.position.set(x, 1.15, z);
    card.rotation.y = rot;
    this.scene.add(card);
  }

  private buildSky() {
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 16, 12),
      new THREE.MeshBasicMaterial({ color: "#f3e2b8" }),
    );
    moon.position.set(10, 16, -20);
    this.scene.add(moon);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture("rgba(255,236,190,0.7)", "rgba(180,190,220,0.18)"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    halo.position.copy(moon.position);
    halo.scale.set(8, 8, 1);
    this.scene.add(halo);
    const count = 120;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 70;
      pos[i * 3 + 1] = 10 + Math.random() * 18;
      pos[i * 3 + 2] = -10 - Math.random() * 30;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: "#f6ecd2", size: 0.18, transparent: true, opacity: 0.8 })));
  }

  private buildMist() {
    const count = 180;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 36;
      pos[i * 3 + 1] = 0.3 + Math.random() * 2.4;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: glowTexture("rgba(210,220,230,0.55)", "rgba(150,170,180,0.18)"),
      transparent: true,
      depthWrite: false,
      size: 2.4,
      opacity: 0.55,
    });
    this.mist = new THREE.Points(geo, mat);
    this.scene.add(this.mist);
  }

  private buildFireflies() {
    const count = 40;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = 0.6 + Math.random() * 2.2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: "#ffd27a",
      size: 0.12,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.fireflies = new THREE.Points(geo, mat);
    this.scene.add(this.fireflies);
  }

  private buildPlayer() {
    // Protagonist: stylized Javanese figure in a dark beskap, crimson stagen,
    // batik jarik with visible legs, blangkon, carrying a petromaks lantern.
    // Local +X is the character's left side (lantern side); local +Z is forward.
    const skinMat = new THREE.MeshStandardMaterial({ color: "#c9966a", roughness: 0.6 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: "#23201d", roughness: 0.78 });
    const jacketTrim = new THREE.MeshStandardMaterial({ color: "#c6a15a", metalness: 0.55, roughness: 0.4 });
    const stagenMat = new THREE.MeshStandardMaterial({ color: "#8d2e28", roughness: 0.62 });
    const jarikMat = new THREE.MeshStandardMaterial({ map: batikTexture(), roughness: 0.75 });
    const trouserMat = new THREE.MeshStandardMaterial({ color: "#1b1a1c", roughness: 0.85 });
    const sandalMat = new THREE.MeshStandardMaterial({ color: "#4a3120", roughness: 0.65 });
    const strapMat = new THREE.MeshStandardMaterial({ color: "#6a472c", roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: "#15100c", roughness: 0.8 });
    const blangkonMat = new THREE.MeshStandardMaterial({ map: blangkonTexture(), roughness: 0.68 });

    const rig = new THREE.Group();
    this.rig = rig;
    this.player.add(rig);

    // ---- Legs (hip pivots) with jarik wrap over the hips ----
    const makeLeg = (side: number) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.095, 0.8, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.26, 4, 10), trouserMat);
      thigh.position.y = -0.19;
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.27, 4, 10), trouserMat);
      shin.position.y = -0.525;
      const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.055, 0.25), sandalMat);
      sandal.position.set(0, -0.755, 0.05);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 6, 12, Math.PI), strapMat);
      strap.position.set(0, -0.725, 0.03);
      hip.add(thigh, shin, sandal, strap);
      rig.add(hip);
      return hip;
    };
    this.legL = makeLeg(1);
    this.legR = makeLeg(-1);

    const jarik = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.225, 0.42, 16), jarikMat);
    jarik.position.y = 0.66;
    jarik.scale.z = 0.86;
    rig.add(jarik);
    const jarikPleat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.4, 0.03), jarikMat);
    jarikPleat.position.set(0, 0.66, 0.19);
    rig.add(jarikPleat);

    // ---- Torso: fitted beskap, slightly wider at the shoulders ----
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.185, 0.46, 16), jacketMat);
    torso.position.y = 1.08;
    torso.scale.z = 0.74;
    rig.add(torso);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 10), jacketMat);
    chest.position.y = 1.24;
    chest.scale.set(1.02, 0.55, 0.76);
    rig.add(chest);
    // gold trim: collar, front placket and hem
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.07, 12), jacketTrim);
    collar.position.y = 1.335;
    rig.add(collar);
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.4, 0.012), jacketTrim);
    placket.position.set(0, 1.08, 0.16);
    rig.add(placket);
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), jacketTrim);
      btn.position.set(0.028, 1.22 - i * 0.075, 0.162);
      rig.add(btn);
    }
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.186, 0.009, 6, 24), jacketTrim);
    hem.rotation.x = Math.PI / 2;
    hem.scale.y = 0.76;
    hem.position.y = 0.855;
    rig.add(hem);
    // crimson stagen waist sash
    const stagen = new THREE.Mesh(new THREE.CylinderGeometry(0.196, 0.2, 0.11, 16), stagenMat);
    stagen.position.y = 0.875;
    stagen.scale.z = 0.8;
    rig.add(stagen);
    const stagenBand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.018, 16), jacketTrim);
    stagenBand.position.y = 0.875;
    stagenBand.scale.z = 0.8;
    rig.add(stagenBand);

    // ---- Shoulders, neck, head, blangkon ----
    for (const side of [1, -1]) {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), jacketMat);
      sh.position.set(side * 0.215, 1.27, 0);
      sh.scale.set(1, 0.9, 0.95);
      rig.add(sh);
    }
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.1, 10), skinMat);
    neck.position.y = 1.38;
    rig.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), skinMat);
    head.position.y = 1.55;
    head.scale.set(0.95, 1.08, 1);
    rig.add(head);
    for (const side of [1, -1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), skinMat);
      ear.position.set(side * 0.15, 1.54, -0.005);
      ear.scale.set(0.6, 1, 0.8);
      rig.add(ear);
    }
    // hair shows only at the nape, below the blangkon
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.3), hairMat);
    hair.position.set(0, 1.55, -0.012);
    hair.scale.set(1, 1, 1.02);
    rig.add(hair);
    const blangkon = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), blangkonMat);
    blangkon.position.y = 1.575;
    blangkon.scale.set(1, 0.95, 1.02);
    rig.add(blangkon);
    const blangkonBand = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.168, 0.05, 16), blangkonMat);
    blangkonBand.position.y = 1.585;
    rig.add(blangkonBand);
    // mondolan: the small knot at the back of a blangkon
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 8), blangkonMat);
    knot.position.set(0, 1.575, -0.16);
    knot.scale.set(1.25, 0.72, 0.62);
    const knotTip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), blangkonMat);
    knotTip.position.set(0.045, 1.55, -0.172);
    knotTip.scale.set(0.8, 1.3, 0.7);
    rig.add(knotTip);
    rig.add(knot);

    // ---- Arms ----
    const sleeveMat = jacketMat;
    const makeArm = (side: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.245, 1.265, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.2, 4, 10), sleeveMat);
      upper.position.y = -0.14;
      const elbow = new THREE.Group();
      elbow.position.y = -0.27;
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.18, 4, 10), sleeveMat);
      fore.position.y = -0.12;
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.025, 10), jacketTrim);
      cuff.position.y = -0.225;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
      hand.position.set(0, side > 0 ? -0.3 : -0.275, side > 0 ? -0.035 : 0);
      hand.scale.set(0.9, 1.1, 0.95);
      elbow.add(fore, cuff, hand);
      shoulder.add(upper, elbow);
      rig.add(shoulder);
      return { shoulder, elbow, hand };
    };
    const armL = makeArm(1);
    const armR = makeArm(-1);
    this.armRShoulder = armR.shoulder;
    this.armRElbow = armR.elbow;
    this.lanternHand = armL.hand;
    // Left arm bent forward at the elbow, holding the lantern out to the side.
    armL.shoulder.rotation.set(-0.3, 0, 0.42);
    // fingers curled over the lantern handle
    for (let i = 0; i < 3; i++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.05, 3, 6), skinMat);
      finger.position.set(-0.022 + i * 0.022, -0.3, 0.04);
      finger.rotation.x = 0.9;
      armL.elbow.add(finger);
    }
    armL.elbow.rotation.x = -0.95;
    // Right arm hangs naturally, slightly bent.
    armR.shoulder.rotation.set(0.02, 0, -0.08);
    armR.elbow.rotation.x = -0.18;

    // ---- Petromaks lantern (origin = grip point at top of handle) ----
    const brass = new THREE.MeshStandardMaterial({ color: "#c6a15a", metalness: 0.7, roughness: 0.32 });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 8), brass);
    tank.position.y = -0.57;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: "#ffe2a8", emissive: "#ffb14a", emissiveIntensity: 1.8, transparent: true, opacity: 0.85 }),
    );
    glass.position.y = -0.32;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.1, 8), brass);
    cap.position.y = -0.14;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.013, 6, 12, Math.PI), brass);
    handle.position.y = -0.085;
    this.flame = glass;
    this.lantern.add(tank, glass, cap, handle);
    this.lantern.position.set(0.5, 0.95, 0.2);
    this.player.add(this.lantern);

    this.spot = new THREE.SpotLight("#ffc27a", 18, 14, 0.55, 0.45, 1.1);
    this.spot.position.set(0.2, 1.35, 0.2);
    this.player.add(this.spot);
    this.spot.target.position.set(0, 0.4, 6);
    this.player.add(this.spot.target);

    const wedge = new THREE.BufferGeometry();
    const segs = 20;
    const verts = [0, 0, 0];
    for (let i = 0; i <= segs; i++) {
      const a = -0.55 + (1.1 * i) / segs;
      verts.push(Math.sin(a), 0, Math.cos(a));
    }
    const idx = [];
    for (let i = 1; i <= segs; i++) idx.push(0, i, i + 1);
    wedge.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    wedge.setIndex(idx);
    this.coneMesh = new THREE.Mesh(
      wedge,
      new THREE.MeshBasicMaterial({
        color: "#ffc27a",
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.coneMesh.position.set(0, 0.06, 0.2);
    this.player.add(this.coneMesh);

    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 24),
      new THREE.MeshBasicMaterial({
        map: glowTexture("rgba(255,196,110,0.55)", "rgba(255,150,60,0.16)"),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.03;
    this.player.add(pool);

    this.scene.add(this.player);
    this.animateRig(0);
  }

  private readonly handWorld = new THREE.Vector3();

  private animateRig(dt: number) {
    if (!this.rig) return;
    const k = Math.min(1, dt * 8);
    this.walking += ((this.moving ? 1 : 0) - this.walking) * (dt > 0 ? k : 1);
    const s = Math.sin(this.bob);
    const amp = this.walking;
    // legs stride
    this.legL.rotation.x = s * 0.55 * amp;
    this.legR.rotation.x = -s * 0.55 * amp;
    // right arm swings opposite to the right leg
    this.armRShoulder.rotation.x = 0.02 + s * 0.42 * amp;
    this.armRElbow.rotation.x = -0.18 - Math.max(0, s) * 0.15 * amp;
    // subtle body sway
    this.rig.rotation.z = s * 0.025 * amp;
    this.rig.rotation.y = s * 0.04 * amp;
    // lantern hangs from the left hand and sways with footsteps
    this.player.updateMatrixWorld(true);
    this.lanternHand.getWorldPosition(this.handWorld);
    this.player.worldToLocal(this.handWorld);
    this.lantern.position.copy(this.handWorld);
    this.lantern.position.y -= 0.045;
    this.lantern.rotation.x = s * 0.16 * (0.35 + amp);
    this.lantern.rotation.z = Math.cos(this.bob) * 0.07 * (0.35 + amp);
  }

  private makePuppet(kind: number): Puppet {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ map: wayangTexture(kind), transparent: true, side: THREE.DoubleSide, alphaTest: 0.08 });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.3), mat);
    card.position.y = 1.2;
    group.add(card);
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 2.6),
      new THREE.MeshBasicMaterial({
        map: glowTexture("rgba(255,210,120,0.0)", "rgba(255,190,80,0.0)"),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glow.position.y = 1.2;
    glow.position.z = -0.02;
    group.add(glow);
    this.scene.add(group);
    return { group, x: 0, z: 0, yaw: 0, frozen: false, phase: Math.random() * 6, kind, retreat: 0, seenLit: 0, stalkTime: 0, nearCool: 0, mat };
  }

  private makeScroll(): Scroll {
    const group = new THREE.Group();
    const paper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 1.05, 8),
      new THREE.MeshStandardMaterial({ color: "#e6d3a1", emissive: "#c9a24a", emissiveIntensity: 0.7, roughness: 0.6 }),
    );
    paper.rotation.z = Math.PI / 2;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture("rgba(255,230,160,0.9)", "rgba(255,180,70,0.28)"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    glow.scale.set(2.4, 2.4, 1);
    group.add(paper, glow);
    const light = new THREE.PointLight("#ffd27a", 0.8, 4, 2);
    group.add(light);
    this.scene.add(group);
    return { group, x: 0, z: 0, taken: false, phase: Math.random() * 5 };
  }

  start(mode: ModeId) {
    this.mode = mode;
    this.state = "play";
    this.elapsed = 0;
    this.collected = 0;
    this.catches = 0;
    this.nearMisses = 0;
    this.invuln = 0;
    this.flicker = 0;
    this.freezeLit = 0;
    this.freezeWindow = 0;
    this.eased = false;
    this.perkWide = 0;
    this.perkQuiet = 0;
    this.auraNow = this.save.aura;
    this.diff = difficultyFor(this.auraNow, mode);
    this.maxHearts = mode === "pusaka" ? 4 : 3;
    this.hearts = this.maxHearts;
    this.px = 0;
    this.pz = 12.6;
    this.yaw = Math.PI;
    this.camYaw = Math.PI;
    this.nextFlicker = this.diff.flickerEvery;

    for (const p of this.puppets) this.scene.remove(p.group);
    for (const s of this.scrolls) this.scene.remove(s.group);
    this.puppets = [];
    this.scrolls = [];

    const spots: [number, number][] = [
      [0, -12.2],
      [-12.4, -1.2],
      [12.3, -0.6],
      [-11.6, 8.6],
      [8.2, 8.8],
    ];
    spots.forEach(([x, z], i) => {
      const s = this.makeScroll();
      s.x = x;
      s.z = z;
      s.phase = i;
      s.group.position.set(x, 1.05, z);
      this.scrolls.push(s);
    });

    const homes: [number, number][] = [
      [-3.8, 2.4],
      [4.2, 1.2],
      [-6.2, -5.6],
      [6.4, -5.2],
      [-12.4, 4.2],
      [12.2, 3.6],
      [0.4, -11.4],
      [-10.2, -6.2],
    ];
    for (let i = 0; i < this.diff.puppetCount; i++) {
      const p = this.makePuppet(i);
      const home = homes[i % homes.length];
      p.x = home[0];
      p.z = home[1];
      p.group.position.set(p.x, 0, p.z);
      this.puppets.push(p);
    }
    this.audio.setDistortion(this.diff.distortion);
    this.onHud();
  }

  pause() {
    if (this.state === "play") this.state = "pause";
    this.onHud();
  }
  resume() {
    if (this.state === "pause") this.state = "play";
    this.onHud();
  }
  toTitle() {
    this.state = "title";
    this.onHud();
  }

  private bindInput(canvas: HTMLCanvasElement) {
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.key.toLowerCase());
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key.toLowerCase())) e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));

    const joyEl = document.getElementById("joystick");
    const knob = document.getElementById("knob");
    if (joyEl) {
      joyEl.addEventListener("pointerdown", (e) => {
        this.joy.active = true;
        this.joy.id = e.pointerId;
        const r = joyEl.getBoundingClientRect();
        this.joy.ox = r.left + r.width / 2;
        this.joy.oy = r.top + r.height / 2;
        joyEl.setPointerCapture(e.pointerId);
        this.moveJoy(e.clientX, e.clientY, knob);
      });
      joyEl.addEventListener("pointermove", (e) => {
        if (!this.joy.active || e.pointerId !== this.joy.id) return;
        this.moveJoy(e.clientX, e.clientY, knob);
      });
      const end = (e: PointerEvent) => {
        if (e.pointerId !== this.joy.id) return;
        this.joy.active = false;
        this.joy.dx = 0;
        this.joy.dy = 0;
        if (knob) knob.style.transform = "translate(-50%, -50%)";
      };
      joyEl.addEventListener("pointerup", end);
      joyEl.addEventListener("pointercancel", end);
    }

    canvas.addEventListener("pointerdown", (e) => {
      if (e.clientX < window.innerWidth * 0.38 && e.clientY > window.innerHeight * 0.55) return;
      this.look.active = true;
      this.look.id = e.pointerId;
      this.look.lx = e.clientX;
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.look.active || e.pointerId !== this.look.id) return;
      const dx = e.clientX - this.look.lx;
      this.look.lx = e.clientX;
      this.yaw -= dx * 0.008;
      this.camYaw = this.yaw;
    });
    const endLook = (e: PointerEvent) => {
      if (e.pointerId === this.look.id) this.look.active = false;
    };
    canvas.addEventListener("pointerup", endLook);
    canvas.addEventListener("pointercancel", endLook);
  }

  private moveJoy(x: number, y: number, knob: HTMLElement | null) {
    let dx = x - this.joy.ox;
    let dy = y - this.joy.oy;
    const max = 42;
    const len = Math.hypot(dx, dy) || 1;
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    this.joy.dx = dx / max;
    this.joy.dy = dy / max;
    if (knob) knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  private blocked(x: number, z: number, r = 0.38) {
    if (x < -15.3 || x > 15.3 || z < -15.3 || z > 15.3) return true;
    for (const w of this.walls) {
      if (x + r > w.minX && x - r < w.maxX && z + r > w.minZ && z - r < w.maxZ) return true;
    }
    return false;
  }

  private los(ax: number, az: number, bx: number, bz: number) {
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      for (const w of this.walls) {
        if (x > w.minX && x < w.maxX && z > w.minZ && z < w.maxZ) return false;
      }
    }
    return true;
  }

  private tryMove(x: number, z: number, nx: number, nz: number, r = 0.38) {
    let ox = x;
    let oz = z;
    if (!this.blocked(nx, z, r)) ox = nx;
    if (!this.blocked(ox, nz, r)) oz = nz;
    return { x: ox, z: oz };
  }

  private frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    if (this.state === "title" || this.state === "won" || this.state === "lost") this.updateTitleCamera(dt, t);
    else this.updatePlay(dt, t);
    this.animateAmbient(t);
    this.renderer.render(this.scene, this.camera);
  }

  private updateTitleCamera(dt: number, t: number) {
    this.titleAngle += dt * 0.08;
    const r = 15.5;
    this.camera.position.set(Math.sin(this.titleAngle * 0.5) * 3.2, 6.2, 22.5);
    this.camera.lookAt(0, 1.6, -2);
    this.player.visible = this.state !== "title";
    if (this.state === "title") {
      this.player.position.set(0, 0, 8);
    }
    void t;
  }

  private animateAmbient(t: number) {
    if (this.mist) this.mist.rotation.y = t * 0.015;
    if (this.fireflies) {
      this.fireflies.position.y = Math.sin(t * 0.7) * 0.15;
      (this.fireflies.material as THREE.PointsMaterial).opacity = 0.55 + Math.sin(t * 2.2) * 0.25;
    }
    for (const s of this.scrolls) {
      if (s.taken) continue;
      s.group.position.y = 1.05 + Math.sin(t * 2 + s.phase) * 0.12;
      s.group.rotation.y = t * 0.8;
    }
  }

  private updatePlay(dt: number, t: number) {
    this.player.visible = true;
    if (this.state === "pause") {
      this.placeCamera();
      return;
    }
    this.elapsed += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.perkWide = Math.max(0, this.perkWide - dt);
    this.perkQuiet = Math.max(0, this.perkQuiet - dt);

    let ix = 0;
    let iz = 0;
    if (this.keys.has("w") || this.keys.has("arrowup")) iz -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) iz += 1;
    if (this.keys.has("a")) ix -= 1;
    if (this.keys.has("d")) ix += 1;
    if (this.keys.has("arrowleft") || this.keys.has("q")) this.yaw += dt * 1.8;
    if (this.keys.has("arrowright") || this.keys.has("e")) this.yaw -= dt * 1.8;
    if (this.joy.active) {
      ix += this.joy.dx;
      iz += this.joy.dy;
    }
    const mag = Math.hypot(ix, iz);
    this.moving = false;
    if (mag > 0.12) {
      const nx = ix / Math.max(1, mag);
      const nz = iz / Math.max(1, mag);
      const fx = Math.sin(this.camYaw);
      const fz = Math.cos(this.camYaw);
      const rx = Math.cos(this.camYaw);
      const rz = -Math.sin(this.camYaw);
      const mx = rx * nx + fx * -nz;
      const mz = rz * nx + fz * -nz;
      const speed = 3.35;
      const moved = this.tryMove(this.px, this.pz, this.px + mx * speed * dt, this.pz + mz * speed * dt);
      this.moving = Math.hypot(moved.x - this.px, moved.z - this.pz) > 1e-4;
      this.px = moved.x;
      this.pz = moved.z;
      if (!this.look.active && !this.keys.has("q") && !this.keys.has("e") && !this.keys.has("arrowleft") && !this.keys.has("arrowright")) {
        const target = Math.atan2(mx, mz);
        let diff = target - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 8);
      }
      this.bob += dt * 9;
    }

    this.nextFlicker -= dt;
    if (this.nextFlicker <= 0 && this.flicker <= 0) {
      this.flicker = 0.55;
      this.nextFlicker = this.diff.flickerEvery + Math.random() * 2;
      this.audio.flicker();
      this.onToast("Lentera berkelip…");
    }
    if (this.flicker > 0) this.flicker -= dt;

    const flick = this.flicker > 0 ? 0.25 + Math.random() * 0.25 : 0.92 + Math.sin(t * 17) * 0.06 + Math.sin(t * 7.3) * 0.04;
    this.spot.intensity = 16 * flick;
    const cone = this.diff.cone + (this.perkWide > 0 ? 0.12 : 0) + (this.eased ? 0.08 : 0);
    this.spot.angle = cone;
    const range = this.diff.range + (this.eased ? 1.2 : 0);
    this.spot.distance = range + 2;
    this.coneMesh.scale.set(range * Math.tan(cone) / Math.tan(0.55), 1, range);
    this.coneMesh.rotation.y = 0;
    (this.coneMesh.material as THREE.MeshBasicMaterial).opacity = 0.10 + flick * 0.08;
    (this.flame.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.1 + flick * 1.2;

    this.player.position.set(this.px, Math.abs(Math.sin(this.bob)) * 0.03, this.pz);
    this.player.rotation.y = this.yaw;
    this.animateRig(dt);

    this.updatePuppets(dt, t, cone, range, flick);
    this.updateScrolls();
    this.placeCamera();
    this.audio.update(t, Math.min(1, this.puppets.filter((p) => Math.hypot(p.x - this.px, p.z - this.pz) < 6).length / 3));
    if (t - this.lastCreak > 7) {
      this.lastCreak = t;
      if (Math.random() < 0.7) this.audio.creak();
    }
    this.onHud();
  }

  private updatePuppets(dt: number, t: number, cone: number, range: number, flick: number) {
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    for (const p of this.puppets) {
      p.nearCool = Math.max(0, p.nearCool - dt);
      p.retreat = Math.max(0, p.retreat - dt);
      const dx = p.x - this.px;
      const dz = p.z - this.pz;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirx = dx / dist;
      const dirz = dz / dist;
      const facingDot = fx * dirx + fz * dirz;
      const ang = Math.acos(Math.max(-1, Math.min(1, facingDot)));
      const inCone = ang < cone && dist < range && flick > 0.45 && this.los(this.px, this.pz, p.x, p.z);
      p.frozen = inCone && p.retreat <= 0;
      if (dist < 8) {
        p.stalkTime += dt;
        if (p.frozen) p.seenLit += dt;
      }
      this.freezeWindow += dist < 8 ? dt : 0;
      this.freezeLit += p.frozen && dist < 8 ? dt : 0;

      if (!p.frozen) {
        const behind = facingDot < 0.15;
        let spd = this.diff.speed * (behind ? 1.35 : 0.72);
        if (this.perkQuiet > 0) spd *= 0.7;
        if (this.eased) spd *= 0.72;
        if (p.retreat > 0) spd = -1.6;
        const flank = Math.sin(t * 0.7 + p.phase) * this.diff.flank;
        const px = -dirz;
        const pz = dirx;
        let vx = -dirx + px * flank * 0.55;
        let vz = -dirz + pz * flank * 0.55;
        if (p.retreat > 0) {
          vx = dirx;
          vz = dirz;
        }
        const vl = Math.hypot(vx, vz) || 1;
        const step = this.tryMove(p.x, p.z, p.x + (vx / vl) * spd * dt, p.z + (vz / vl) * spd * dt, 0.32);
        p.x = step.x;
        p.z = step.z;
        p.yaw = Math.atan2(this.px - p.x, this.pz - p.z);
        if (Math.random() < dt * 0.4) this.audio.clack();
      }

      const nd = Math.hypot(p.x - this.px, p.z - this.pz);
      if (!p.frozen && nd < 1.55 && nd > 0.95 && p.nearCool <= 0) {
        this.nearMisses += 1;
        p.nearCool = 3;
        this.perkQuiet = 4;
        this.onToast("Nyaris tersentuh · Langkah Sunyi");
      }
      if (!p.frozen && nd < 0.92 && this.invuln <= 0 && p.retreat <= 0) {
        this.catches += 1;
        this.hearts -= 1;
        this.invuln = 2.4;
        p.retreat = 2.2;
        this.audio.caught();
        this.onToast("Wayang menyentuhmu!");
        if (this.catches >= 2 && !this.eased) {
          this.eased = true;
          this.auraNow = Math.max(1, this.auraNow - 1);
          this.diff = difficultyFor(this.auraNow, this.mode);
          this.onToast("Aura mereda · lentera melebar");
        }
        if (this.hearts <= 0) {
          this.finish(false);
          return;
        }
      }

      const sway = p.frozen ? 0 : Math.sin(t * 3 + p.phase) * 0.08;
      p.group.position.set(p.x, p.frozen ? 0 : Math.abs(Math.sin(t * 4 + p.phase)) * 0.04, p.z);
      p.group.rotation.y = p.yaw + sway;
      p.group.rotation.z = p.frozen ? 0 : Math.sin(t * 2.2 + p.phase) * 0.04;
      p.mat.color.set(p.frozen ? "#ffe6b0" : "#ffffff");
      p.group.scale.setScalar(p.frozen ? 1 : 1.02);
    }
  }

  private updateScrolls() {
    for (const s of this.scrolls) {
      if (s.taken) continue;
      if (Math.hypot(s.x - this.px, s.z - this.pz) < 1.25) {
        s.taken = true;
        s.group.visible = false;
        this.collected += 1;
        this.audio.pickup();
        this.onToast(`Potongan Mantra · ${MANTRA[this.collected - 1]}`);
        if (this.collected === 2) {
          this.perkWide = 18;
          this.onToast("Minyak Wangi · kerucut lentera melebar");
        }
        if (this.collected === 3 && this.catches === 0 && this.elapsed < 70) {
          this.auraNow = Math.min(5, this.auraNow + 1);
          this.diff = difficultyFor(this.auraNow, this.mode);
          this.audio.setDistortion(this.diff.distortion);
          this.onToast("Aura Makin Pekat");
        }
        if (this.collected >= 5) {
          this.finish(true);
          return;
        }
      }
    }
  }

  private finish(won: boolean) {
    if (this.state !== "play") return;
    this.state = won ? "won" : "lost";
    const discipline = this.freezeWindow > 0 ? this.freezeLit / this.freezeWindow : 0;
    const result = applyRunResult(this.save, {
      mode: this.mode,
      elapsed: this.elapsed,
      scrolls: this.collected,
      catches: this.catches,
      nearMisses: this.nearMisses,
      freezeDiscipline: discipline,
      won,
    });
    this.save = result.save;
    this.shiftNote = result.reason;
    this.consolation = !won;
    this.rewardId = pickBook(this.save, !won);
    this.save = unlockBook(this.save, this.rewardId);
    storeSave(this.save);
    this.audio.gong(won);
    this.onEnd(won);
    this.onHud();
  }

  private placeCamera() {
    const dist = 6.2;
    const height = 3.15;
    const cx = this.px - Math.sin(this.camYaw) * dist;
    const cz = this.pz - Math.cos(this.camYaw) * dist;
    this.camera.position.lerp(new THREE.Vector3(cx, height, cz), 0.18);
    this.camera.lookAt(this.px + Math.sin(this.yaw) * 2.2, 2.4, this.pz + Math.cos(this.yaw) * 2.2);
  }

  nearestScroll() {
    let best: Scroll | null = null;
    let bd = Infinity;
    for (const s of this.scrolls) {
      if (s.taken) continue;
      const d = Math.hypot(s.x - this.px, s.z - this.pz);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (!best) return null;
    const ang = Math.atan2(best.x - this.px, best.z - this.pz);
    let rel = ang - this.yaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    return { dist: bd, rel, compass: this.diff?.compass ?? 1 };
  }

  hud() {
    return {
      state: this.state,
      mode: this.mode,
      collected: this.collected,
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      elapsed: this.elapsed,
      aura: this.auraNow,
      auraLabel: this.diff?.label ?? "",
      catches: this.catches,
      nearMisses: this.nearMisses,
      eased: this.eased,
      flicker: this.flicker > 0,
      rewardId: this.rewardId,
      consolation: this.consolation,
      shiftNote: this.shiftNote,
      save: this.save,
      puppets: this.puppets.length,
      frozen: this.puppets.filter((p) => p.frozen).length,
      compass: this.nearestScroll(),
      discipline: this.freezeWindow > 0 ? this.freezeLit / this.freezeWindow : 0,
    };
  }

  debug() {
    return {
      ...this.hud(),
      px: this.px,
      pz: this.pz,
      yaw: this.yaw,
      puppetsPos: this.puppets.map((p) => ({ x: p.x, z: p.z, frozen: p.frozen })),
      scrolls: this.scrolls.map((s) => ({ x: s.x, z: s.z, taken: s.taken })),
      diff: this.diff,
    };
  }

  teleport(x: number, z: number, yaw?: number) {
    this.px = x;
    this.pz = z;
    if (yaw != null) {
      this.yaw = yaw;
      this.camYaw = yaw;
    }
  }

  setAura(n: number) {
    this.save.aura = Math.max(1, Math.min(5, n));
    storeSave(this.save);
  }
}

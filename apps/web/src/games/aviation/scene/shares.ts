import { BackSide, CylinderGeometry, Group, HemisphereLight, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, RepeatWrapping, SphereGeometry, TorusGeometry, Vector3, type CanvasTexture, type Material } from "three";
import { evaluate } from "@isputnik/games-engine/aviation/design/performance";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { canvasOf, light, scatter, textureOf } from "./advert";
import { Aircraft } from "./aircraft";
import { pad } from "./cabin-parts";
import { dressed } from "./dress";
import { Stage, gallery } from "./stage";

// Pictures for the staff's shares: what lies on the desk when crews get only their pay, when they
// get shares, and when they get a part of the profit; and the room where the board meets.

export type ShareView = "none" | "some" | "lot" | "bonus" | "seat";
export interface ShareShot { view: ShareView; name: string; paint: { tail: string; accent: string; base: string; belly: string }; design: Design; /** What the papers say. */ words: { title: string; below: string } }

class Studio extends Stage {
  take(shot: ShareShot): string {
    if (shot.view === "seat") this.board(shot); else this.desk(shot);
    return this.shoot();
  }

  private wood(dark: string, grain: string, across: number): MeshPhysicalMaterial {
    const next = scatter(31);
    const map = this.keep(textureOf(canvasOf(2048, 1024, (g) => {
      g.fillStyle = dark; g.fillRect(0, 0, 2048, 1024);
      for (let at = 0; at < 620; at++) {
        const [y, wave, tall] = [next() * 1024, next() * 7, 4 + next() * 9];
        g.strokeStyle = grain; g.globalAlpha = 0.03 + next() * 0.15; g.lineWidth = 0.6 + next() * 3;
        g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 2048; x += 64) g.lineTo(x, y + Math.sin(x / 430 + wave) * tall + Math.sin(x / 130 + wave * 3) * 1.6); g.stroke();
      }
      g.globalAlpha = 1;
    })));
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.set(across, across);
    return this.keep(new MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35 }));
  }
  /** The airline's own aircraft as a model on a stand. */
  private model({ design: shape, paint, name }: ShareShot, size: number, x: number, y: number, z: number, turn: number): void {
    const design: Design = { ...shape, livery: { ...paint, title: name.toUpperCase() } };
    const made = new Aircraft(8, false);
    made.build(design, dressed(design, evaluate(design)));
    made.finish();
    this.used.push(made);
    made.wheels.visible = false;
    made.group.position.set(-design.length * 0.48, 0, 0);
    made.group.traverse((each) => { each.castShadow = each.receiveShadow = true; });
    const held = new Group();
    held.add(made.group);
    held.scale.setScalar(size / design.length);
    held.rotation.z = -0.12;
    held.position.y = size * 0.3;
    const one = new Group();
    one.position.set(x, y, z);
    one.rotation.y = turn;
    one.add(held);
    this.scene.add(one);
    const steel = this.stuff("#d5d9dc", 0.2, 0.95);
    this.put(new CylinderGeometry(size * 0.11, size * 0.12, size * 0.022, 48), steel, 0, size * 0.011, 0, one);
    this.bar(new Vector3(0, 0, 0), new Vector3(size * 0.02, size * 0.28, 0), size * 0.009, steel, one);
  }
  private paper(map: CanvasTexture, wide: number, deep: number, x: number, y: number, z: number, turn: number): void {
    const one = new Group(); one.position.set(x, y, z); one.rotation.y = turn; this.scene.add(one);
    this.box(wide, 0.012, deep, this.stuff("#efeadf", 0.9), 0, 0, 0, one);
    const face = this.put(new PlaneGeometry(wide, deep), this.keep(new MeshStandardMaterial({ map, roughness: 0.85 })), 0, 0.0075, 0, one);
    face.rotation.x = -Math.PI / 2;
    face.castShadow = false;
  }
  /** A share: fine lines around it, the airline's name, and its colours. */
  private share({ name, paint, words }: ShareShot): CanvasTexture {
    return this.keep(textureOf(canvasOf(1400, 1000, (g) => {
      const ink = light(paint.tail) ? "#26384a" : paint.tail;
      const fall = g.createLinearGradient(0, 0, 1400, 1000); fall.addColorStop(0, "#fbf7ea"); fall.addColorStop(1, "#f1ead6");
      g.fillStyle = fall; g.fillRect(0, 0, 1400, 1000);
      // Woven lines, the way banknotes are made hard to copy.
      g.strokeStyle = ink; g.lineWidth = 1.2;
      for (let turn = 0; turn < 26; turn++) { g.globalAlpha = 0.5; g.beginPath(); for (let x = 40; x <= 1360; x += 6) { const y = 74 + Math.sin(x / 24 + (turn / 26) * Math.PI * 2) * 24; if (x === 40) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); g.beginPath(); for (let x = 40; x <= 1360; x += 6) { const y = 926 + Math.sin(x / 24 + (turn / 26) * Math.PI * 2) * 24; if (x === 40) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
      for (const at of [74, 1326]) for (let turn = 0; turn < 26; turn++) { g.beginPath(); for (let y = 98; y <= 902; y += 6) { const x = at + Math.sin(y / 24 + (turn / 26) * Math.PI * 2) * 24; if (y === 98) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
      g.globalAlpha = 0.1; for (let turn = 0; turn < 60; turn++) { g.beginPath(); g.ellipse(700, 520, 330, 120, (turn / 60) * Math.PI, 0, Math.PI * 2); g.stroke(); }
      g.globalAlpha = 1; g.lineWidth = 4; g.strokeRect(36, 36, 1328, 928); g.strokeRect(118, 118, 1164, 764);
      g.fillStyle = ink; g.textAlign = "center";
      const line = (text: string, size: number, y: number, face: string): void => { let now = size; do { g.font = `${face.replace("#", String(now))}`; now -= 3; } while (now > 18 && g.measureText(text).width > 1040); g.fillText(text, 700, y); };
      line(name.toUpperCase(), 96, 268, "700 #px Georgia, serif");
      g.fillStyle = paint.accent; g.fillRect(400, 306, 600, 6);
      g.fillStyle = ink; line(words.title, 124, 480, "600 #px Georgia, serif");
      line(words.below, 54, 590, "400 #px Georgia, serif");
      g.strokeStyle = "#4b4b4b"; g.lineWidth = 2; for (const x of [230, 850]) { g.beginPath(); g.moveTo(x, 800); g.lineTo(x + 320, 800); g.stroke(); }
      g.strokeStyle = "#1d3f8f"; g.lineWidth = 4; for (const x of [260, 880]) { g.beginPath(); g.moveTo(x, 790); g.bezierCurveTo(x + 40, 700, x + 70, 830, x + 110, 760); g.bezierCurveTo(x + 150, 700, x + 140, 830, x + 250, 750); g.stroke(); }
    })));
  }
  private slip({ name, paint, words }: ShareShot): CanvasTexture {
    return this.keep(textureOf(canvasOf(1000, 1400, (g) => {
      g.fillStyle = "#fbfbf9"; g.fillRect(0, 0, 1000, 1400);
      g.fillStyle = paint.tail; g.fillRect(0, 0, 1000, 150);
      g.fillStyle = light(paint.tail) ? "#14202c" : "#fff"; g.font = "700 62px system-ui, sans-serif"; g.fillText(name.toUpperCase(), 70, 98, 860);
      g.fillStyle = "#1f2a33"; g.font = "600 84px system-ui, sans-serif"; g.fillText(words.title, 70, 290, 860);
      for (let at = 0; at < 9; at++) { const y = 400 + at * 84; g.fillStyle = at % 2 ? "#f3f5f6" : "#e7ecef"; g.fillRect(70, y, 860, 70); g.fillStyle = "#a5afb6"; g.fillRect(96, y + 27, 200 + ((at * 97) % 190), 15); g.fillRect(780, y + 27, 120, 15); }
      g.fillStyle = "#1f2a33"; g.fillRect(70, 1190, 860, 5); g.fillRect(96, 1230, 220, 24); g.fillRect(740, 1230, 160, 24);
    })));
  }

  /** A desk by a window. One is ten centimetres here. */
  private desk(shot: ShareShot): void {
    const { view, paint, name, words } = shot;
    this.put(new PlaneGeometry(60, 40), this.wood("#6d4529", "#2e1809", 3), 0, 0, 0).rotation.x = -Math.PI / 2;
    const [black, gold, china] = [this.keep(new MeshPhysicalMaterial({ color: "#15191d", roughness: 0.22, clearcoat: 0.8 })), this.stuff("#d2a94e", 0.24, 0.95), this.keep(new MeshPhysicalMaterial({ color: "#f6f6f3", roughness: 0.2, clearcoat: 0.7 }))];
    /** A pen that lies there. */
    const pen = (x: number, z: number, turn: number, y = 0.06): void => {
      const one = new Group(); one.position.set(x, y, z); one.rotation.set(0, turn, 0); this.scene.add(one);
      this.bar(new Vector3(-0.66, 0, 0), new Vector3(0.5, 0, 0), 0.055, black, one);
      this.bar(new Vector3(-0.04, 0, 0), new Vector3(0.01, 0, 0), 0.058, gold, one);
      this.bar(new Vector3(0.5, 0, 0), new Vector3(0.56, 0, 0), 0.04, gold, one);
      const tip = this.put(new CylinderGeometry(0.004, 0.04, 0.17, 20), gold, 0.64, 0, 0, one); tip.rotation.z = -Math.PI / 2;
      this.bar(new Vector3(-0.62, 0.066, 0), new Vector3(-0.22, 0.066, 0), 0.012, gold, one);
    };
    const cup = (x: number, z: number): void => {
      const one = new Group(); one.position.set(x, 0, z); this.scene.add(one);
      this.put(new CylinderGeometry(0.72, 0.5, 0.07, 48), china, 0, 0.05, 0, one);
      const wall = this.put(new CylinderGeometry(0.41, 0.3, 0.62, 48, 1, true), china, 0, 0.4, 0, one);
      const inner = this.put(new CylinderGeometry(0.395, 0.29, 0.6, 48, 1, true), this.keep(new MeshPhysicalMaterial({ color: "#f3f3ef", roughness: 0.3, side: BackSide })), 0, 0.41, 0, one);
      wall.castShadow = true; inner.castShadow = false;
      this.put(new TorusGeometry(0.402, 0.012, 12, 60), china, 0, 0.71, 0, one).rotation.x = Math.PI / 2;
      this.put(new CylinderGeometry(0.382, 0.382, 0.01, 48), this.stuff("#1c0c05", 0.35), 0, 0.61, 0, one);
      this.put(new TorusGeometry(0.17, 0.04, 14, 40), china, 0.44, 0.42, 0, one);
    };
    /** The seal on a share. */
    const seal = (x: number, y: number, z: number): void => { this.put(new CylinderGeometry(0.25, 0.27, 0.035, 48), gold, x, y, z); this.put(new TorusGeometry(0.19, 0.018, 10, 50), gold, x, y + 0.018, z).rotation.x = Math.PI / 2; };
    if (view === "none") { this.paper(this.slip(shot), 2.1, 2.94, -0.35, 0.01, 0.15, 0.16); pen(1.05, 0.75, 1.1); cup(1.9, -0.75); }
    if (view === "some") { this.paper(this.share(shot), 3.5, 2.5, -0.35, 0.01, 0.2, 0.1); seal(-0.28, 0.035, 1.0); pen(1.35, 1.12, 0.5, 0.075); this.model(shot, 2.5, 1.75, 0, -1.35, 0.5); }
    if (view === "lot") {
      const face = this.share(shot);
      // A whole heap of them, and one more on top.
      for (let at = 0; at < 9; at++) this.paper(face, 3.5, 2.5, -0.45 + Math.sin(at * 2.1) * 0.09, 0.01 + at * 0.03, 0.15 + Math.cos(at * 1.7) * 0.08, 0.1 + Math.sin(at * 3.3) * 0.05);
      this.paper(face, 3.5, 2.5, -0.35, 0.29, 0.25, 0.1);
      seal(-0.28, 0.315, 1.05); pen(1.05, 1.22, 0.5, 0.355); this.model(shot, 2.9, 1.95, 0, -1.3, 0.5);
      this.paper(face, 3.5, 2.5, -2.9, 0.012, -1.2, 0.5);
    }
    if (view === "bonus") {
      // Envelopes in the airline's colours, and a card that says thank you.
      const cover = this.keep(textureOf(canvasOf(1100, 560, (g) => { g.fillStyle = "#f4f2ec"; g.fillRect(0, 0, 1100, 560); g.fillStyle = paint.tail; g.fillRect(0, 440, 1100, 120); g.fillStyle = paint.accent; g.fillRect(0, 424, 1100, 16); g.fillStyle = light(paint.tail) ? "#22303c" : paint.tail; g.font = "700 62px system-ui, sans-serif"; g.fillText(name.toUpperCase(), 60, 120, 900); g.fillStyle = "#b7bdc1"; for (const [y, wide] of [[240, 380], [286, 300]] as const) g.fillRect(60, y, wide, 14); })));
      for (let at = 0; at < 7; at++) this.paper(cover, 2.2, 1.12, -1.35 + Math.sin(at * 2.4) * 0.05, 0.02 + at * 0.045, 0.5 + Math.cos(at * 1.9) * 0.05, 0.34 + Math.sin(at * 2.9) * 0.05);
      const card = this.keep(textureOf(canvasOf(1000, 720, (g) => { g.fillStyle = "#fdfbf5"; g.fillRect(0, 0, 1000, 720); g.strokeStyle = paint.accent; g.lineWidth = 10; g.strokeRect(34, 34, 932, 652); g.fillStyle = light(paint.tail) ? "#22303c" : paint.tail; g.textAlign = "center"; let size = 150; do { g.font = `italic 600 ${size}px Georgia, serif`; size -= 6; } while (size > 40 && g.measureText(words.title).width > 820); g.fillText(words.title, 500, 350); g.font = "400 58px Georgia, serif"; g.fillText(words.below, 500, 490, 820); })));
      const stand = new Group(); stand.position.set(0.75, 0, -0.25); stand.rotation.y = -0.16; this.scene.add(stand);
      for (const way of [-1, 1]) { const half = this.box(2.1, 1.5, 0.018, this.stuff("#fdfbf5", 0.85), 0, 0.735, way * 0.28, stand); half.rotation.x = -way * 0.36; if (way > 0) { const face = this.put(new PlaneGeometry(2.06, 1.47), this.keep(new MeshStandardMaterial({ map: card, roughness: 0.85 })), 0, 0, 0.0105, half); face.castShadow = false; } }
      pen(0.55, 1.15, 0.22);
    }
    // The room behind, out of focus: a window with the evening in it.
    const room = this.shows(textureOf(canvasOf(1024, 512, (g) => { const fall = g.createLinearGradient(0, 0, 0, 512); fall.addColorStop(0, "#33414c"); fall.addColorStop(1, "#1f262c"); g.fillStyle = fall; g.fillRect(0, 0, 1024, 512); g.filter = "blur(14px)"; for (const x of [90, 400, 710]) { const sky = g.createLinearGradient(0, 30, 0, 420); sky.addColorStop(0, "#8fb4d2"); sky.addColorStop(0.7, "#f2dcc0"); sky.addColorStop(1, "#b9a58e"); g.fillStyle = sky; g.fillRect(x, 20, 270, 420); } g.filter = "none"; })));
    this.put(new PlaneGeometry(40, 16), room, 0, 5.5, -11).castShadow = false;
    this.scene.add(new HemisphereLight("#eef4fa", "#6b5238", 0.55));
    this.sun(-5, 8, 3.5, 2.5, 5, "#ffe9cf");
    this.look([0.15, 3.5, 4.6], [0, 0.28, -0.15], 40, 0.95, 0.42);
  }

  /** The board's room over the airport: one chair has the airline's own colour, and a plate that says whose it is. */
  private board(shot: ShareShot): void {
    const { paint, words, design: shape, name } = shot;
    const next = scatter(14);
    const carpet = this.keep(textureOf(canvasOf(512, 512, (g) => { g.fillStyle = "#4a525a"; g.fillRect(0, 0, 512, 512); for (let at = 0; at < 30000; at++) { g.fillStyle = next() > 0.5 ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.1)"; g.fillRect(next() * 512, next() * 512, 2, 2); } })));
    carpet.wrapS = carpet.wrapT = RepeatWrapping; carpet.repeat.set(7, 7);
    this.put(new PlaneGeometry(16, 14), this.keep(new MeshStandardMaterial({ map: carpet, roughness: 1 })), 0, 0, 0).rotation.x = -Math.PI / 2;
    const [wall, frame, hide, steel, plastic] = [this.stuff("#d9d6cf", 0.9), this.stuff("#2b3238", 0.5, 0.4), this.stuff("#23282d", 0.5), this.stuff("#c9ced1", 0.22, 0.9), this.stuff("#15191c", 0.5)];
    // The airport outside, with an aircraft of its own.
    const sky = this.shows(textureOf(canvasOf(64, 1024, (g) => { const fall = g.createLinearGradient(0, 0, 0, 1024); fall.addColorStop(0, "#5f93c2"); fall.addColorStop(0.62, "#cfe0ea"); fall.addColorStop(0.72, "#f3e6d3"); g.fillStyle = fall; g.fillRect(0, 0, 64, 1024); })));
    this.put(new PlaneGeometry(700, 230), sky, 0, 40, -240).castShadow = false;
    const field = this.put(new PlaneGeometry(700, 234), this.stuff("#9ba19f", 0.95), 0, -9, -123); field.rotation.x = -Math.PI / 2;
    const grass = this.put(new PlaneGeometry(700, 90), this.stuff("#7f9468", 1), 0, -8.95, -185); grass.rotation.x = -Math.PI / 2;
    const design: Design = { ...shape, livery: { ...paint, title: name.toUpperCase() } };
    const figures = dressed(design, evaluate(design));
    const made = new Aircraft(8, false);
    made.build(design, figures); made.finish(); this.used.push(made);
    const parked = new Group(); parked.add(made.group); made.group.position.set(-design.length / 2, -figures.layout.ground, 0); parked.rotation.y = 0.35; parked.position.set(4, -9, -52 - design.length * 0.3); this.scene.add(parked);
    // The window wall.
    for (let x = -7.5; x <= 7.5; x += 2.5) this.box(0.08, 3.1, 0.14, frame, x, 1.55, -3.6);
    for (const y of [0.05, 3.05]) this.box(16, 0.12, 0.16, frame, 0, y, -3.6);
    this.box(16, 0.06, 0.1, frame, 0, 0.95, -3.6);
    for (const way of [-1, 1]) this.put(new PlaneGeometry(14, 3.1), wall, way * 7, 1.55, 0).rotation.y = -way * (Math.PI / 2);
    this.put(new PlaneGeometry(16, 14), this.stuff("#efeee9", 0.95), 0, 3.1, 0).rotation.x = Math.PI / 2;
    const lamp = this.glows("#fff6e6"); for (const x of [-2.4, 0, 2.4]) this.box(1.5, 0.03, 0.12, lamp, x, 3.07, -0.3);
    // The table.
    this.soft(6.6, 0.07, 1.7, 0.03, this.wood("#80542f", "#341b0a", 1), 0, 0.74, 0);
    for (const x of [-2.1, 2.1]) this.soft(0.5, 0.7, 0.9, 0.04, frame, x, 0.35, 0);
    const chair = (x: number, z: number, turn: number, stuff: Material): void => {
      const one = new Group(); one.position.set(x, 0, z); one.rotation.y = turn; this.scene.add(one);
      this.add(pad(0.52, 0.11, 0.52, 0.05), stuff, 0, 0.48, 0, one);
      const back = new Group(); back.position.set(0, 0.5, 0.25); back.rotation.x = 0.12; one.add(back);
      this.add(pad(0.5, 0.72, 0.09, 0.042), stuff, 0, 0.4, 0, back);
      this.soft(0.46, 0.66, 0.02, 0.01, stuff === hide ? plastic : stuff, 0, 0.4, 0.05, back);
      for (const side of [-1, 1]) { this.soft(0.05, 0.035, 0.34, 0.015, plastic, side * 0.3, 0.68, 0.02, one); this.bar(new Vector3(side * 0.3, 0.67, 0.08), new Vector3(side * 0.27, 0.45, 0.08), 0.014, steel, one); }
      this.bar(new Vector3(0, 0.1, 0), new Vector3(0, 0.44, 0), 0.03, steel, one);
      for (let leg = 0; leg < 5; leg++) { const at = (leg / 5) * Math.PI * 2; this.bar(new Vector3(0, 0.11, 0), new Vector3(Math.cos(at) * 0.3, 0.07, Math.sin(at) * 0.3), 0.018, steel, one); this.put(new SphereGeometry(0.03, 14, 10), plastic, Math.cos(at) * 0.3, 0.03, Math.sin(at) * 0.3, one); }
    };
    for (const x of [-2.55, -1.55, -0.55, 0.45, 1.45, 2.45]) chair(x, -1.2, Math.PI + (next() - 0.5) * 0.12, hide);
    for (const x of [-2.55, -1.55, 1.75, 2.75]) chair(x, 1.22, (next() - 0.5) * 0.14, hide);
    const own = this.keep(new MeshPhysicalMaterial({ color: paint.tail, roughness: 0.45, clearcoat: 0.15 }));
    chair(0.15, 1.5, -0.42, own);
    // Its plate, paper and water at the other places.
    const plate = this.keep(textureOf(canvasOf(900, 260, (g) => { g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 900, 260); g.fillStyle = paint.accent; g.fillRect(0, 226, 900, 34); g.fillStyle = "#1b2630"; g.textAlign = "center"; let size = 150; do { g.font = `600 ${size}px system-ui, sans-serif`; size -= 5; } while (size > 40 && g.measureText(words.title).width > 800); g.fillText(words.title, 450, 168); })));
    const sign = this.box(0.66, 0.19, 0.012, this.stuff("#fbfaf6", 0.7), 0.0, 0.865, 0.42); sign.rotation.x = -0.3;
    const face = this.put(new PlaneGeometry(0.66, 0.19), this.keep(new MeshBasicMaterial({ map: plate })), 0, 0, 0.0065, sign); face.castShadow = false;
    const [sheet, glass] = [this.stuff("#f7f6f1", 0.9), this.keep(new MeshPhysicalMaterial({ color: "#eef6f8", roughness: 0.05, transparent: true, opacity: 0.35 }))];
    for (const x of [-2.55, -1.55, -0.55, 0.45, 1.45, 2.45]) { this.box(0.21, 0.006, 0.3, sheet, x, 0.778, -0.52).rotation.y = (next() - 0.5) * 0.2; this.put(new CylinderGeometry(0.033, 0.028, 0.11, 24), glass, x + 0.22, 0.83, -0.42); }
    for (const x of [-2.55, -1.55, 1.75, 2.75]) { this.box(0.21, 0.006, 0.3, sheet, x, 0.778, 0.55).rotation.y = (next() - 0.5) * 0.2; this.put(new CylinderGeometry(0.033, 0.028, 0.11, 24), glass, x + 0.22, 0.83, 0.4); }
    this.scene.add(new HemisphereLight("#eaf3fb", "#8a8076", 0.9));
    this.sun(-7, 9, -9, 2.1, 9, "#fff0d8");
    const warm = new PointLight("#ffe7c8", 5, 9); warm.position.set(0.5, 2.7, 2.2); this.scene.add(warm);
    this.look([-1.75, 1.78, 4.15], [0.35, 0.92, -0.6], 46, 0.95, 0.45);
  }
}

/** Takes the picture, or gives the one it has. */
export const sharePicture = gallery(12, (shot: ShareShot): string => {
  const studio = new Studio();
  try { return studio.take(shot); } finally { studio.dispose(); }
});

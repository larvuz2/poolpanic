// The lettering of the Aqua Disco's plant room and its doors, in the game's own font, painted once as the room is built. Each
// returns a picture, or null where there is no page to paint on (the checks). The room's words are one picture (`roomSigns`)
// with `AT` saying where each lies in it, so that they are one mesh.
import { canvasTexture } from "../disco.mjs";
import { letterFont, letterPlate, fitSize } from "../kit.mjs";

const paint = (w, width, height, draw) => (w.headless ? null : canvasTexture(w, width, height, draw).texture);

// A word as a tube of neon: its glow, the tube in its colour and the white-hot line inside it.
function neon(c, text, x, y, width, height, colour) {
  const style = { italic: true, spacing: 0.07 };
  c.shadowColor = colour;
  c.shadowBlur = height * 0.3;
  c.fillStyle = colour;
  letterPlate(c, text, x, y, width, height, style);
  letterPlate(c, text, x, y, width, height, style);
  c.shadowBlur = 0;
  c.fillStyle = "rgba(255,255,255,0.8)";
  letterPlate(c, text, x, y, width, height, style);
}

function drawNeon(c, W, H) {
  c.fillStyle = "#150a24";
  c.fillRect(0, 0, W, H);
  c.strokeStyle = "#d9a94a";
  c.lineWidth = 8;
  c.strokeRect(22, 22, W - 44, H - 44);
  neon(c, "AQUA", W / 2, H * 0.3, W * 0.72, H * 0.3, "#2fe4ff");
  neon(c, "DISCO", W / 2, H * 0.7, W * 0.82, H * 0.3, "#ff3fb4");
}
function drawDoor(c, W, H) {
  c.clearRect(0, 0, W, H);
  const gold = "#e6b24a";
  c.strokeStyle = gold;
  c.lineCap = "round";
  for (let i = -4; i <= 4; i++) {
    const a = (i / 4) * 1.15;
    c.lineWidth = 12 - Math.abs(i);
    c.beginPath();
    c.moveTo(W / 2 + Math.sin(a) * 26, 110 - Math.cos(a) * 26);
    c.lineTo(W / 2 + Math.sin(a) * (100 - Math.abs(i) * 8), 110 - Math.cos(a) * (100 - Math.abs(i) * 8));
    c.stroke();
  }
  c.fillStyle = gold;
  c.fillRect(6, 104, W - 12, 146);
  c.fillStyle = "#180c28";
  c.fillRect(18, 116, W - 36, 122);
  c.strokeStyle = gold;
  c.lineWidth = 3;
  c.strokeRect(28, 126, W - 56, 102);
  c.fillStyle = "#ffe9b8";
  letterPlate(c, "PLANT ROOM", W / 2, 177, W - 90, 66);
}
function drawBass(c, W, H) {
  c.fillStyle = "#ffd34a";
  c.fillRect(0, 0, W, H);
  c.fillStyle = "#1a0f2a";
  letterPlate(c, "BASS", W / 2, H / 2, W - 40, H * 0.66);
}
function drawGauge(c, W) {
  const m = W / 2;
  c.fillStyle = "#f3ead2";
  c.fillRect(0, 0, W, W);
  c.lineWidth = 44;
  for (const [from, to, colour] of [
    [-1, -0.36, "#2fb8d8"],
    [-0.33, 0.33, "#8a4cff"],
    [0.36, 1, "#ff3f8a"],
  ]) {
    c.strokeStyle = colour;
    c.beginPath();
    c.arc(m, m, m - 52, -Math.PI / 2 + from * 2.1, -Math.PI / 2 + to * 2.1);
    c.stroke();
  }
  c.fillStyle = "#1a0f2a";
  const word = (text, x, y, width, size = 50) => {
    c.font = letterFont(size);
    letterPlate(c, text, x, y, width, size * 0.75, { size: Math.min(size, fitSize(c, text, width, size)) });
  };
  word("SLOW", m - 112, m + 32, 120);
  word("GROOVY", m, m - 100, 200, 62);
  word("TOO", m + 112, m + 4, 120);
  word("GROOVY", m + 112, m + 62, 150);
  c.strokeStyle = "#b9201c";
  c.lineWidth = 16;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(m, m + 40);
  c.lineTo(m + Math.sin(1.55) * 180, m + 40 - Math.cos(1.55) * 180);
  c.stroke();
  c.fillStyle = "#b9201c";
  c.beginPath();
  c.arc(m, m + 40, 28, 0, Math.PI * 2);
  c.fill();
}

export const doorSign = (w) => paint(w, 512, 256, drawDoor);

// Where each lies in the room's picture: [x, y, width, height] of 1024 x 1024.
export const AT = {
  neon: [0, 0, 1024, 416],
  door: [0, 416, 512, 256],
  bass: [0, 672, 256, 112],
  gauge: [512, 416, 512, 512],
};
export const roomSigns = (w) =>
  paint(w, 1024, 1024, (c) => {
    for (const [name, draw] of Object.entries({
      neon: drawNeon,
      door: drawDoor,
      bass: drawBass,
      gauge: drawGauge,
    })) {
      const [x, y, width, height] = AT[name];
      c.save();
      c.translate(x, y);
      draw(c, width, height);
      c.restore();
    }
  });

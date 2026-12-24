'use strict';

// সব অবস্থান ও মাপ এখান থেকে বদলান (design.jpg এর পিক্সেল অনুযায়ী)
const CONFIG = {
  photo: { x: 1314, y: 342, width: 1060, height: 1110 },  // mask.png এর অবস্থান
  name: { x: 665, y: 1055, size: 92, weight: 700, color: '#2e3192' },
  title: { x: 665, y: 1155, size: 60, weight: 500, color: '#921b55' },
  maxTextWidth: 1000,
  font: '"Hind Siliguri", sans-serif',
};

const $ = (id) => document.getElementById(id);
const canvas = $('card');
const ctx = canvas.getContext('2d');
const inputs = { photo: $('photo'), name: $('name'), title: $('title'), zoom: $('zoom') };
const state = { design: null, mask: null, photo: null, offsetX: 0, offsetY: 0, drag: null };

const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
const setStatus = (message) => { $('status').textContent = message; };

// ছবি আলাদা ক্যানভাসে এঁকে ঢেউ আকৃতির মাস্ক দিয়ে কাটা হয়
const layer = document.createElement('canvas');
const layerCtx = layer.getContext('2d');

function drawPhoto() {
  if (!state.photo) return;
  const { x, y, width: boxW, height: boxH } = CONFIG.photo;
  layer.width = boxW;
  layer.height = boxH;

  const { width, height } = state.photo;
  const scale = Math.max(boxW / width, boxH / height) * Number(inputs.zoom.value);
  const w = width * scale;
  const h = height * scale;
  state.offsetX = clamp(state.offsetX, (w - boxW) / 2);
  state.offsetY = clamp(state.offsetY, (h - boxH) / 2);

  layerCtx.drawImage(state.photo, (boxW - w) / 2 + state.offsetX, (boxH - h) / 2 + state.offsetY, w, h);
  layerCtx.globalCompositeOperation = 'destination-in';
  layerCtx.drawImage(state.mask, 0, 0, boxW, boxH);
  ctx.drawImage(layer, x, y);
}

// লেখা লম্বা হলে অক্ষর নিজে থেকেই ছোট হয়
function drawText(text, { x, y, size, weight, color }) {
  if (!text) return;
  let fontSize = size;
  do {
    ctx.font = `${weight} ${fontSize}px ${CONFIG.font}`;
    fontSize -= 2;
  } while (ctx.measureText(text).width > CONFIG.maxTextWidth && fontSize > 28);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y, CONFIG.maxTextWidth);
}

function render() {
  if (!state.design) return;
  ctx.drawImage(state.design, 0, 0);
  drawPhoto();
  drawText(inputs.name.value.trim(), CONFIG.name);
  drawText(inputs.title.value.trim(), CONFIG.title);
}

async function loadFonts() {
  const sample = `অ A ${inputs.name.value} ${inputs.title.value}`;
  try {
    await Promise.all([500, 700].map((w) => document.fonts.load(`${w} 60px "Hind Siliguri"`, sample)));
  } catch {
    // ফন্ট না এলে ফোনের নিজস্ব ফন্ট ব্যবহার হবে
  }
  render();
}

inputs.photo.addEventListener('change', async () => {
  const file = inputs.photo.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    state.photo = await loadImage(url);
    state.offsetX = state.offsetY = 0;
    inputs.zoom.value = 1;
    setStatus('');
    render();
  } catch {
    setStatus('ছবিটি খোলা যায়নি। JPG বা PNG ছবি দিন।');
  } finally {
    URL.revokeObjectURL(url);
  }
});

[inputs.name, inputs.title].forEach((el) => el.addEventListener('input', loadFonts));
inputs.zoom.addEventListener('input', render);

canvas.addEventListener('pointerdown', (e) => {
  state.drag = { x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!state.drag || !state.photo) return;
  const ratio = canvas.width / canvas.clientWidth;
  state.offsetX += (e.clientX - state.drag.x) * ratio;
  state.offsetY += (e.clientY - state.drag.y) * ratio;
  state.drag = { x: e.clientX, y: e.clientY };
  render();
});
['pointerup', 'pointercancel'].forEach((type) =>
  canvas.addEventListener(type, () => { state.drag = null; }));

$('download').addEventListener('click', async () => {
  if (!state.design || !state.photo || !inputs.name.value.trim() || !inputs.title.value.trim()) {
    setStatus('ছবি, নাম ও পদবি তিনটিই দিন।');
    return;
  }
  await loadFonts();
  canvas.toBlob((blob) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'invitation-card.jpg';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    setStatus('কার্ড ডাউনলোড হচ্ছে।');
  }, 'image/jpeg', 0.92);
});

(async () => {
  try {
    [state.design, state.mask] = await Promise.all([loadImage('design.jpg'), loadImage('mask.png')]);
    canvas.width = state.design.width;
    canvas.height = state.design.height;
    await loadFonts();
  } catch {
    setStatus('design.jpg বা mask.png পাওয়া যায়নি।');
  }
})();

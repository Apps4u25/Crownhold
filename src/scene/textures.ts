import * as THREE from 'three';
import { TileDefinition } from '../game/types';

function applyTextureDefaults(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createTileTexture(
  tile: TileDefinition,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const isCorner =
    tile.kind === 'start' ||
    tile.kind === 'hold' ||
    tile.kind === 'exchange' ||
    tile.kind === 'court';

  const w = 512;
  const h = isCorner ? 512 : 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm travertine / architectural parchment base
  ctx.fillStyle = isCorner ? '#ede5d5' : '#f4efe4';
  ctx.fillRect(0, 0, w, h);

  // Subtle paper/stone grain
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % w;
    const y = (i * 137) % h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(110, 92, 65, 0.035)' : 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(x, y, 3, 3);
  }

  // Outer inset architectural hairline border
  ctx.strokeStyle = '#3b3328';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  if (tile.kind === 'property' && tile.districtColor) {
    // District header band
    const bandH = 128;
    ctx.fillStyle = tile.districtColor;
    ctx.fillRect(14, 14, w - 28, bandH);

    // Subtle brass divider under banner
    ctx.fillStyle = '#241e16';
    ctx.fillRect(14, 14 + bandH, w - 28, 6);

    // District small label inside band
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((tile.districtName || '').toUpperCase(), w / 2, 14 + bandH / 2);

    // Property Name
    ctx.fillStyle = '#1b1712';
    ctx.font = '700 44px "Fraunces", Georgia, serif';
    const words = tile.name.split(' ');
    if (words.length >= 2 && tile.name.length > 12) {
      const mid = Math.ceil(words.length / 2);
      ctx.fillText(words.slice(0, mid).join(' '), w / 2, 260);
      ctx.fillText(words.slice(mid).join(' '), w / 2, 315);
    } else {
      ctx.fillText(tile.name, w / 2, 285);
    }

    // Subtle divider
    ctx.strokeStyle = 'rgba(59, 51, 40, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(84, 400);
    ctx.lineTo(w - 84, 400);
    ctx.stroke();

    // Base Rent preview
    ctx.fillStyle = '#5c5040';
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`BASE RENT $${tile.baseRent}`, w / 2, 465);

    // Price at bottom
    ctx.fillStyle = '#1b1712';
    ctx.font = '700 46px "JetBrains Mono", monospace';
    ctx.fillText(`$${tile.price}`, w / 2, h - 75);
  } else if (tile.kind === 'transit') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(14, 14, w - 28, 108);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TRANSIT HUB', w / 2, 68);

    // Emblem wheel/compass icon
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(w / 2, 275, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 2 - 42, 275);
    ctx.lineTo(w / 2 + 42, 275);
    ctx.moveTo(w / 2, 275 - 42);
    ctx.lineTo(w / 2, 275 + 42);
    ctx.stroke();

    ctx.fillStyle = '#1b1712';
    ctx.font = '700 40px "Fraunces", Georgia, serif';
    ctx.fillText(tile.name, w / 2, 415);

    ctx.fillStyle = '#1e293b';
    ctx.font = '700 44px "JetBrains Mono", monospace';
    ctx.fillText(`$${tile.price}`, w / 2, h - 75);
  } else if (tile.kind === 'market') {
    ctx.fillStyle = '#854d0e';
    ctx.fillRect(14, 14, w - 28, 104);
    ctx.fillStyle = '#fef3c7';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LEDGER EVENT', w / 2, 66);

    // Diamond emblem
    ctx.save();
    ctx.translate(w / 2, 275);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-44, -44, 88, 88);
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 5;
    ctx.strokeRect(-30, -30, 60, 60);
    ctx.restore();

    ctx.fillStyle = '#1b1712';
    ctx.font = '700 40px "Fraunces", Georgia, serif';
    const words = tile.name.split(' ');
    ctx.fillText(words[0], w / 2, 420);
    if (words[1]) ctx.fillText(words[1], w / 2, 470);

    ctx.fillStyle = '#78350f';
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DRAW DISPATCH', w / 2, h - 75);
  } else if (tile.kind === 'tax') {
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(14, 14, w - 28, 104);
    ctx.fillStyle = '#fee2e2';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TREASURY LEVY', w / 2, 66);

    ctx.fillStyle = '#1b1712';
    ctx.font = '700 42px "Fraunces", Georgia, serif';
    ctx.fillText(tile.name, w / 2, 285);

    ctx.fillStyle = '#7f1d1d';
    ctx.font = '700 46px "JetBrains Mono", monospace';
    ctx.fillText(`-$${tile.taxAmount}`, w / 2, h - 90);
  } else {
    // Corner tiles
    const cornerAccent =
      tile.kind === 'start'
        ? '#b45309'
        : tile.kind === 'exchange'
        ? '#0f766e'
        : tile.kind === 'court'
        ? '#991b1b'
        : '#334155';

    ctx.strokeStyle = cornerAccent;
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.fillStyle = cornerAccent;
    ctx.beginPath();
    ctx.arc(w / 2, 165, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8f5ee';
    ctx.font = '700 44px "Fraunces", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyph =
      tile.kind === 'start'
        ? '→'
        : tile.kind === 'exchange'
        ? '⚖'
        : tile.kind === 'court'
        ? '§'
        : '⏳';
    ctx.fillText(glyph, w / 2, 168);

    ctx.fillStyle = '#1b1712';
    ctx.font = '700 40px "Fraunces", Georgia, serif';
    const words = tile.name.split(' ');
    if (words.length >= 2) {
      ctx.fillText(words[0], w / 2, 285);
      ctx.fillText(words.slice(1).join(' '), w / 2, 336);
    } else {
      ctx.fillText(tile.name, w / 2, 310);
    }

    ctx.fillStyle = '#4a4033';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tile.subtitle.toUpperCase(), w / 2, 420);
  }

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
}

export function createCenterCourtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep emerald-slate baize felt
  const grad = ctx.createRadialGradient(size / 2, size / 2, 60, size / 2, size / 2, size * 0.7);
  grad.addColorStop(0, '#182b27');
  grad.addColorStop(1, '#0e1918');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle felt weave noise
  for (let i = 0; i < 4500; i++) {
    const x = (i * 199) % size;
    const y = (i * 313) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Architectural brass inlay rings
  ctx.strokeStyle = 'rgba(212, 168, 79, 0.32)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, size - 72, size - 72);
  ctx.strokeRect(52, 52, size - 104, size - 104);

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 340, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 168, 79, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 250, 0, Math.PI * 2);
  ctx.stroke();

  // Compass radial lines
  for (let a = 0; a < 12; a++) {
    const angle = (a / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(size / 2 + Math.cos(angle) * 210, size / 2 + Math.sin(angle) * 210);
    ctx.lineTo(size / 2 + Math.cos(angle) * 340, size / 2 + Math.sin(angle) * 340);
    ctx.stroke();
  }

  // Title engraving
  ctx.fillStyle = 'rgba(212, 168, 79, 0.42)';
  ctx.font = '700 44px "Fraunces", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CROWNHOLD', size / 2, size / 2 - 285);
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SOVEREIGN PROPERTY EXCHANGE', size / 2, size / 2 + 285);

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
}

export function createWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d1c12';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.04) * 14 + Math.cos(y * 0.11) * 6;
    const tone = 30 + Math.floor((Math.sin(y * 0.09 + wave * 0.05) + 1) * 14);
    ctx.fillStyle = `rgb(${tone + 18}, ${tone + 2}, ${Math.max(8, tone - 8)})`;
    ctx.fillRect(0, y, size, 2);
  }

  const tex = applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export function createParquetFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#12161d';
  ctx.fillRect(0, 0, size, size);

  const plankW = 64;
  const plankH = 128;
  for (let x = 0; x < size; x += plankW) {
    for (let y = 0; y < size; y += plankH) {
      const shade = ((x / plankW + y / plankH) % 3) * 4;
      ctx.fillStyle = `rgb(${18 + shade}, ${22 + shade}, ${30 + shade})`;
      ctx.fillRect(x + 2, y + 2, plankW - 4, plankH - 4);
    }
  }

  const tex = applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

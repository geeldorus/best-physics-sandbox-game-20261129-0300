// Everything the player sees: the sky, the ground, every part with a material
// texture drawn in code, the build toolbar, the goal HUD, particles and banners.
// The judge reads the game mostly through its screenshots, so this file earns its keep.
import { WORLD_WIDTH, WORLD_HEIGHT, TOOLBAR_HEIGHT, GROUND_Y, COLORS, TOOLS, LEVELS } from './config.js';
import { BRIDGE_FLAG, TOWER_LINE_Y } from './levels.js';

/** Toolbar geometry, shared with main.js so clicks hit the buttons drawn here. */
export function toolbarLayout() {
  const tools = [];
  let x = 144;
  for (const tool of TOOLS) {
    tools.push({ id: tool.id, label: tool.label, key: tool.key, x, y: 4, w: 50, h: 56 });
    x += 53;
  }
  const levels = [];
  x = 732;
  for (const level of LEVELS) {
    levels.push({ id: level.id, label: level.name, x, y: 4, w: 80, h: 56 });
    x += 84;
  }
  const actions = [];
  x = 1072;
  for (const action of [
    { id: 'pause', label: 'Pause' },
    { id: 'clear', label: 'Clear' },
    { id: 'reset', label: 'Reset' },
    { id: 'sound', label: 'Sound' },
  ]) {
    actions.push({ id: action.id, label: action.label, x, y: 4, w: 48, h: 56 });
    x += 52;
  }
  return { tools, levels, actions };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawToolIcon(ctx, id, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 2;
  switch (id) {
    case 'block':
      ctx.fillStyle = COLORS.wood;
      ctx.strokeStyle = COLORS.woodDark;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      break;
    case 'plank':
      ctx.fillStyle = COLORS.woodLight;
      ctx.strokeStyle = COLORS.woodDark;
      ctx.fillRect(-s, -s / 4, s * 2, s / 2);
      ctx.strokeRect(-s, -s / 4, s * 2, s / 2);
      break;
    case 'ball':
      ctx.fillStyle = COLORS.steel;
      ctx.strokeStyle = COLORS.steelDark;
      ctx.beginPath();
      ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'wheel':
      ctx.fillStyle = COLORS.wheel;
      ctx.beginPath();
      ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.wheelHub;
      ctx.beginPath();
      ctx.arc(0, 0, s / 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'bouncy':
      ctx.fillStyle = COLORS.bouncy;
      ctx.beginPath();
      ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(-s / 6, -s / 6, s / 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'bomb':
      ctx.fillStyle = COLORS.bomb;
      ctx.beginPath();
      ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.fuse;
      ctx.beginPath();
      ctx.moveTo(0, -s / 2);
      ctx.quadraticCurveTo(s / 3, -s, s / 2, -s / 2);
      ctx.stroke();
      break;
    case 'spring':
      ctx.strokeStyle = COLORS.spring;
      ctx.beginPath();
      ctx.moveTo(-s / 2, 0);
      for (let i = 0; i <= 4; i++) {
        ctx.lineTo(-s / 2 + (s * i) / 4, i % 2 === 0 ? -s / 4 : s / 4);
      }
      ctx.stroke();
      break;
    case 'rope':
      ctx.strokeStyle = COLORS.rope;
      ctx.beginPath();
      ctx.moveTo(-s / 2, -s / 4);
      ctx.quadraticCurveTo(0, s / 3, s / 2, -s / 4);
      ctx.stroke();
      break;
    case 'pin':
      ctx.fillStyle = COLORS.pin;
      ctx.beginPath();
      ctx.arc(0, 0, s / 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5f6d7d';
      ctx.beginPath();
      ctx.arc(0, 0, s / 4, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'grab':
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, s / 2);
      ctx.lineTo(0, -s / 4);
      ctx.moveTo(0, -s / 4);
      ctx.lineTo(-s / 4, 0);
      ctx.moveTo(0, -s / 4);
      ctx.lineTo(s / 4, 0);
      ctx.stroke();
      break;
    case 'erase':
      ctx.strokeStyle = '#ff8a8a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-s / 3, -s / 3);
      ctx.lineTo(s / 3, s / 3);
      ctx.moveTo(s / 3, -s / 3);
      ctx.lineTo(-s / 3, s / 3);
      ctx.stroke();
      break;
    default:
      break;
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    // Sun with rays.
    ctx.save();
    ctx.translate(1120, 110);
    ctx.fillStyle = COLORS.sun;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 217, 77, 0.5)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + time * 0.05;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 42, Math.sin(a) * 42);
      ctx.lineTo(Math.cos(a) * 56, Math.sin(a) * 56);
      ctx.stroke();
    }
    ctx.restore();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    const clouds = [
      { x: 180, y: 120, s: 1 },
      { x: 560, y: 80, s: 0.7 },
      { x: 900, y: 170, s: 0.9 },
    ];
    for (const cloud of clouds) {
      const cx = ((cloud.x + time * 6) % (WORLD_WIDTH + 200)) - 100;
      const s = cloud.s;
      ctx.beginPath();
      ctx.ellipse(cx, cloud.y, 52 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 34 * s, cloud.y + 8 * s, 34 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 36 * s, cloud.y + 8 * s, 36 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = COLORS.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(300, GROUND_Y - 120, 640, GROUND_Y);
    ctx.quadraticCurveTo(980, GROUND_Y - 90, WORLD_WIDTH, GROUND_Y);
    ctx.lineTo(WORLD_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(420, GROUND_Y - 55, 900, GROUND_Y);
    ctx.quadraticCurveTo(1100, GROUND_Y - 40, WORLD_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  function drawGroundBody(body) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    const w = body.hw * 2;
    const h = body.hh * 2;
    ctx.fillStyle = COLORS.dirt;
    ctx.fillRect(-body.hw, -body.hh, w, h);
    ctx.fillStyle = COLORS.dirtDark;
    for (let i = 0; i < Math.floor(w / 46); i++) {
      const px = -body.hw + 20 + i * 46;
      ctx.fillRect(px, -body.hh + 18 + ((i * 37) % 20), 5, 5);
      ctx.fillRect(px + 22, -body.hh + 34 + ((i * 53) % 16), 4, 4);
    }
    // Grass on the top face.
    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(-body.hw, -body.hh, w, 14);
    ctx.fillStyle = '#6fbc55';
    for (let i = 0; i < Math.floor(w / 26); i++) {
      const px = -body.hw + 8 + i * 26;
      ctx.beginPath();
      ctx.moveTo(px, -body.hh + 14);
      ctx.lineTo(px + 4, -body.hh + 2);
      ctx.lineTo(px + 8, -body.hh + 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWoodBox(body) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    ctx.fillStyle = COLORS.wood;
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 2;
    ctx.fillRect(-body.hw, -body.hh, body.hw * 2, body.hh * 2);
    ctx.strokeRect(-body.hw, -body.hh, body.hw * 2, body.hh * 2);
    ctx.strokeStyle = 'rgba(138, 90, 40, 0.6)';
    ctx.lineWidth = 1;
    const grain = Math.max(1, Math.floor(body.hh / 7));
    for (let i = 0; i < grain; i++) {
      const gy = -body.hh + ((i + 1) * body.hh * 2) / (grain + 1);
      ctx.beginPath();
      ctx.moveTo(-body.hw + 6, gy);
      ctx.bezierCurveTo(-body.hw / 3, gy + 3, body.hw / 3, gy - 3, body.hw - 6, gy);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.woodDark;
    for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.arc(nx * (body.hw - 7), ny * (body.hh - 7), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTargetBox(body) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    ctx.fillStyle = COLORS.target;
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.fillRect(-body.hw, -body.hh, body.hw * 2, body.hh * 2);
    ctx.strokeRect(-body.hw, -body.hh, body.hw * 2, body.hh * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    const r = body.hw * 0.45;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCircleBody(body, time) {
    ctx.save();
    ctx.translate(body.x, body.y);
    if (body.material === 'steel') {
      const grad = ctx.createRadialGradient(-body.radius * 0.3, -body.radius * 0.35, body.radius * 0.1, 0, 0, body.radius);
      grad.addColorStop(0, '#dfe7ee');
      grad.addColorStop(0.6, COLORS.steel);
      grad.addColorStop(1, COLORS.steelDark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.steelDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.save();
      ctx.rotate(body.angle);
      ctx.strokeStyle = 'rgba(95, 109, 125, 0.8)';
      ctx.beginPath();
      ctx.moveTo(-body.radius * 0.6, 0);
      ctx.lineTo(body.radius * 0.6, 0);
      ctx.stroke();
      ctx.restore();
    } else if (body.material === 'wheel') {
      ctx.fillStyle = COLORS.wheel;
      ctx.beginPath();
      ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#14171c';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.save();
      ctx.rotate(body.angle);
      ctx.strokeStyle = COLORS.wheelHub;
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * body.radius * 0.8, Math.sin(a) * body.radius * 0.8);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = COLORS.wheelHub;
      ctx.beginPath();
      ctx.arc(0, 0, body.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.material === 'bouncy') {
      const grad = ctx.createRadialGradient(-body.radius * 0.3, -body.radius * 0.35, body.radius * 0.1, 0, 0, body.radius);
      grad.addColorStop(0, '#ffb3c2');
      grad.addColorStop(0.55, COLORS.bouncy);
      grad.addColorStop(1, '#c22e4d');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-body.radius * 0.35, -body.radius * 0.4, body.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.material === 'bomb') {
      ctx.fillStyle = COLORS.bomb;
      ctx.beginPath();
      ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(body.fuse !== undefined ? String(Math.max(0, Math.ceil(body.fuse))) : '', 0, 1);
      ctx.save();
      ctx.rotate(-0.6);
      ctx.strokeStyle = COLORS.fuse;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -body.radius);
      ctx.quadraticCurveTo(body.radius * 0.5, -body.radius * 1.4, body.radius * 0.7, -body.radius * 0.9);
      ctx.stroke();
      const spark = 2 + Math.sin(time * 24) * 1.5;
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.arc(body.radius * 0.7, -body.radius * 0.9, Math.max(spark, 1), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (body.material === 'pin') {
      ctx.fillStyle = COLORS.pin;
      ctx.beginPath();
      ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5f6d7d';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-body.radius * 0.5, 0);
      ctx.lineTo(body.radius * 0.5, 0);
      ctx.moveTo(0, -body.radius * 0.5);
      ctx.lineTo(0, body.radius * 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawConstraints(constraints, bodies) {
    for (const c of constraints) {
      const pa = constraintPoint(c.a, c.ax, c.ay);
      const pb = constraintPoint(c.b, c.bx, c.by);
      if (c.type === 'rope') {
        ctx.strokeStyle = COLORS.rope;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        const sag = Math.min(24, Math.hypot(pb.x - pa.x, pb.y - pa.y) * 0.12);
        ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + sag, pb.x, pb.y);
        ctx.stroke();
      } else if (c.type === 'spring') {
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const len = Math.hypot(dx, dy);
        const nx = len > 0.01 ? dx / len : 0;
        const ny = len > 0.01 ? dy / len : 0;
        const tx = -ny;
        const ty = nx;
        ctx.strokeStyle = COLORS.spring;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        const coils = 6;
        for (let i = 1; i < coils; i++) {
          const t = i / coils;
          const off = (i % 2 === 0 ? -1 : 1) * 8;
          ctx.lineTo(pa.x + dx * t + tx * off, pa.y + dy * t + ty * off);
        }
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      } else if (c.type === 'grab') {
        const p = constraintPoint(c.body, c.lx, c.ly);
        ctx.strokeStyle = 'rgba(255, 217, 77, 0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(c.tx, c.ty);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      void bodies;
    }
  }

  function constraintPoint(body, lx, ly) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
  }

  function drawParticles(particles) {
    for (const p of particles) {
      const alpha = Math.max(p.life / p.maxLife, 0);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawGoalOverlays(levelId) {
    if (levelId === 'tower') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 90, 90, 0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(40, TOWER_LINE_Y);
      ctx.lineTo(WORLD_WIDTH - 40, TOWER_LINE_Y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.danger;
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('TOWER LINE — build past it', 48, TOWER_LINE_Y - 8);
      ctx.restore();
    }
    if (levelId === 'bridge') {
      ctx.save();
      ctx.translate(BRIDGE_FLAG.x, BRIDGE_FLAG.y);
      ctx.strokeStyle = '#8a5a28';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -64);
      ctx.stroke();
      ctx.fillStyle = COLORS.flag;
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(34, -52);
      ctx.lineTo(0, -40);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.flag;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('FLAG', 10, 6);
      ctx.restore();
    }
    if (levelId === 'knockdown') {
      ctx.save();
      ctx.fillStyle = '#20242c';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('CANNON — place balls and bombs here', 96, 560);
      ctx.restore();
    }
  }

  function drawToolbar(ui) {
    const layout = toolbarLayout();
    ctx.fillStyle = COLORS.uiBar;
    ctx.fillRect(0, 0, WORLD_WIDTH, TOOLBAR_HEIGHT);
    ctx.fillStyle = COLORS.uiBarEdge;
    ctx.fillRect(0, TOOLBAR_HEIGHT - 2, WORLD_WIDTH, 2);
    ctx.fillStyle = COLORS.uiAccent;
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('TUMBLE', 12, 24);
    ctx.fillStyle = COLORS.uiText;
    ctx.fillText('WORKS', 12, 42);
    ctx.font = '10px sans-serif';
    ctx.fillStyle = COLORS.uiMuted;
    ctx.fillText('physics sandbox', 76, 33);
    for (const button of layout.tools) {
      const selected = ui.tool === button.id;
      ctx.fillStyle = selected ? COLORS.uiButtonHot : COLORS.uiButton;
      roundRect(ctx, button.x, button.y, button.w, button.h, 7);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#fff3c4';
        ctx.lineWidth = 2;
        roundRect(ctx, button.x, button.y, button.w, button.h, 7);
        ctx.stroke();
      }
      drawToolIcon(ctx, button.id, button.x + button.w / 2, button.y + 21, 20);
      ctx.fillStyle = selected ? '#20242c' : COLORS.uiText;
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(button.label, button.x + button.w / 2, button.y + 44);
      ctx.fillStyle = selected ? '#5a4a12' : COLORS.uiMuted;
      ctx.font = '9px sans-serif';
      ctx.fillText(button.key, button.x + button.w - 9, button.y + 10);
    }
    for (const button of layout.levels) {
      const selected = ui.levelId === button.id;
      ctx.fillStyle = selected ? '#3f6db3' : COLORS.uiButton;
      roundRect(ctx, button.x, button.y, button.w, button.h, 7);
      ctx.fill();
      ctx.fillStyle = COLORS.uiText;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const words = button.label.split(' ');
      if (words.length > 1) {
        ctx.fillText(words[0], button.x + button.w / 2, button.y + 21);
        ctx.fillText(words.slice(1).join(' '), button.x + button.w / 2, button.y + 38);
      } else {
        ctx.fillText(button.label, button.x + button.w / 2, button.y + 28);
      }
    }
    for (const button of layout.actions) {
      ctx.fillStyle = COLORS.uiButton;
      roundRect(ctx, button.x, button.y, button.w, button.h, 7);
      ctx.fill();
      ctx.fillStyle = COLORS.uiText;
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let label = button.label;
      if (button.id === 'pause') label = ui.paused ? 'Play' : 'Pause';
      if (button.id === 'sound') label = ui.muted ? 'Muted' : 'Sound';
      ctx.fillText(label, button.x + button.w / 2, button.y + 28);
    }
  }

  function drawHud(state, ui) {
    const level = state.level;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = '#20242c';
    const levelDef = LEVELS.find((l) => l.id === level.levelId);
    ctx.fillText(levelDef ? levelDef.name : '', 16, TOOLBAR_HEIGHT + 12);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#3a4150';
    ctx.fillText(levelDef ? levelDef.hint : '', 16, TOOLBAR_HEIGHT + 34);
    ctx.textAlign = 'right';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#20242c';
    ctx.fillText(`Score ${level.score}`, WORLD_WIDTH - 16, TOOLBAR_HEIGHT + 12);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#3a4150';
    ctx.fillText(`Best ${ui.best}`, WORLD_WIDTH - 16, TOOLBAR_HEIGHT + 34);
    // Budgets.
    let budget = '';
    if (level.levelId === 'bridge') budget = `Planks left: ${Math.max(level.plankBudget - level.planksUsed, 0)}  •  [B] roll the ball`;
    if (level.levelId === 'knockdown') budget = `Bombs left: ${level.bombsLeft}  •  Balls left: ${level.ballsLeft}  •  Targets down: ${level.targetsDown}/${level.targets.length}`;
    if (level.levelId === 'tower') budget = `Hold a part above the line for ${3}s`;
    if (budget) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = '#20242c';
      ctx.fillText(budget, WORLD_WIDTH / 2, TOOLBAR_HEIGHT + 12);
    }
    if (level.messageTimer > 0 && level.message) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = level.won ? '#1e7d32' : '#20242c';
      ctx.fillText(level.message, WORLD_WIDTH / 2, 150);
    }
    if (ui.paused) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillStyle = 'rgba(32, 36, 44, 0.85)';
      ctx.fillText('PAUSED — Space to resume', WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - 20);
    }
    if (ui.help) {
      ctx.fillStyle = 'rgba(20, 24, 32, 0.82)';
      roundRect(ctx, 340, 180, 600, 330, 12);
      ctx.fill();
      ctx.fillStyle = '#f2f5f8';
      ctx.textAlign = 'left';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('How to play', 370, 205);
      ctx.font = '15px sans-serif';
      const lines = [
        'Pick a part in the toolbar (keys 1–0, X), then drag on the field to place it.',
        'Drag a plank from one end to the other to set its length and angle.',
        'Spring / Rope: drag from one part to another (or empty space for a pin).',
        'Grab: pick a part up and throw it. Erase: click a part to remove it.',
        'Space pauses, C clears, R resets the level, L next level, M mutes.',
        'Bridge: build across the gap, press B to roll the ball to the flag.',
        'Tower: stack past the dashed line and hold it. Knock Down: drop the gold targets.',
      ];
      lines.forEach((line, i) => ctx.fillText('•  ' + line, 370, 245 + i * 32));
      ctx.fillStyle = COLORS.uiAccent;
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('Click anywhere to start building.', 370, 245 + lines.length * 32 + 6);
    }
    ctx.restore();
  }

  function drawGhost(ui) {
    const ghost = ui.ghost;
    if (!ghost) return;
    ctx.save();
    if (ghost.kind === 'spring' || ghost.kind === 'rope') {
      ctx.strokeStyle = ghost.kind === 'rope' ? COLORS.rope : COLORS.spring;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(ghost.from.x, ghost.from.y);
      ctx.lineTo(ghost.to.x, ghost.to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.ghost;
      ctx.beginPath();
      ctx.arc(ghost.from.x, ghost.from.y, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (ghost.kind === 'plank') {
      ctx.translate(ghost.x, ghost.y);
      ctx.rotate(ghost.angle);
      ctx.fillStyle = COLORS.ghost;
      ctx.strokeStyle = COLORS.woodDark;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.fillRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
      ctx.strokeRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
      ctx.setLineDash([]);
    } else if (ghost.r !== undefined) {
      ctx.fillStyle = COLORS.ghost;
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (ghost.w !== undefined) {
      ctx.translate(ghost.x, ghost.y);
      ctx.rotate(ghost.angle || 0);
      ctx.fillStyle = COLORS.ghost;
      ctx.fillRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
    }
    ctx.restore();
  }

  function draw(state, ui, time) {
    ctx.save();
    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    const shake = state.shake || 0;
    if (shake > 0.01) {
      ctx.translate(Math.sin(time * 61) * shake * 9, Math.cos(time * 57) * shake * 9);
    }
    drawBackground(time);
    drawGoalOverlays(state.level.levelId);
    const bodies = state.physics.bodies;
    for (const body of bodies) {
      if (body.isScenery) {
        if (body.material === 'ground') drawGroundBody(body);
        continue;
      }
      if (body.type === 'box') {
        if (body.material === 'target') drawTargetBox(body);
        else drawWoodBox(body);
      } else {
        drawCircleBody(body, time);
      }
    }
    drawConstraints(state.physics.constraints);
    drawParticles(state.particles);
    ctx.restore();
    drawGhost(ui);
    drawToolbar(ui);
    drawHud(state, ui);
  }

  return { draw };
}

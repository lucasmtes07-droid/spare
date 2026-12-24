import { VAULT, showPlate } from './scene/keys';

/** 1200×675 PNG: the visitor's own root, engraved. Drawn in the browser. The wallet address is not on it. */
export async function shareCard(root: string): Promise<Blob> {
  const W = 1200, H = 675, metalCanvas = document.createElement('canvas');
  metalCanvas.width = W; metalCanvas.height = 480;
  const font = (size: number, wide = true) => `${wide ? '700 expanded' : '400'} ${size}px "Archivo Variable"`;
  await Promise.all([document.fonts.load(font(80)), document.fonts.load(font(26, false))]);
  const plate = await showPlate(metalCanvas, VAULT, root, [-0.22, -0.08], 26);
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d')!;
  g.fillStyle = '#161311'; g.fillRect(0, 0, W, H);
  plate.engrave(root); // Render and copy in the same task: WebGL clears its buffer afterwards.
  g.drawImage(metalCanvas, 0, 128, W, 480);
  plate.dispose();
  g.fillStyle = '#bcc3c6'; g.font = font(68); g.letterSpacing = '-3px'; g.fillText('My wallet has a spare key.', 48, 104);
  g.letterSpacing = '0px'; g.font = font(24, false);
  g.fillText('SPARE. A demo, not the official PQ Key Registry.', 48, H - 38);
  g.textAlign = 'right'; g.fillText(location.host, W - 48, H - 38);
  return new Promise((ok, no) => out.toBlob((b) => (b ? ok(b) : no(new Error('The image could not be made.'))), 'image/png'));
}

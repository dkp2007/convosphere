const sharp = require('sharp');
const path = require('path');

const SRC = 'C:/Users/kumar/.gemini/antigravity-ide/brain/684a93e3-60cb-4647-9c26-b8faa8f3be4b/.user_uploaded/media_1791097954646.png';
const OUT = 'C:/Users/kumar/.gemini/antigravity-ide/brain/684a93e3-60cb-4647-9c26-b8faa8f3be4b/scratch';

async function main() {
  const meta = await sharp(SRC).metadata();
  const W = meta.width;
  const H = meta.height;
  console.log('Source image:', W, 'x', H, meta.format);

  // Logo mark: top portion centered circle
  const logoLeft   = Math.round(W * 0.28);
  const logoTop    = Math.round(H * 0.07);
  const logoWidth  = Math.round(W * 0.44);
  const logoHeight = Math.round(H * 0.47);

  // Wordmark: bottom portion
  const wmLeft   = Math.round(W * 0.05);
  const wmTop    = Math.round(H * 0.55);
  const wmWidth  = Math.round(W * 0.90);
  const wmHeight = Math.round(H * 0.42);

  console.log('Logo crop:', { left: logoLeft, top: logoTop, width: logoWidth, height: logoHeight });
  console.log('Wordmark crop:', { left: wmLeft, top: wmTop, width: wmWidth, height: wmHeight });

  await sharp(SRC)
    .extract({ left: logoLeft, top: logoTop, width: logoWidth, height: logoHeight })
    .resize(512, 512, { fit: 'contain', background: { r: 245, g: 230, b: 200, alpha: 255 } })
    .png()
    .toFile(OUT + '/convosphere-logo.png');
  console.log('Logo saved to', OUT + '/convosphere-logo.png');

  await sharp(SRC)
    .extract({ left: wmLeft, top: wmTop, width: wmWidth, height: wmHeight })
    .resize(1200, null, { fit: 'inside' })
    .png()
    .toFile(OUT + '/convosphere-wordmark.png');
  console.log('Wordmark saved to', OUT + '/convosphere-wordmark.png');
}

main().catch(console.error);

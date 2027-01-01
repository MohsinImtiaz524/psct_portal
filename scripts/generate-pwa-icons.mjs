import sharp from "sharp";
import { writeFile } from "node:fs/promises";

const source = "public/brand/openmind-favicon.svg";
const background = "#212B22";
const frames = [];

async function renderIcon(size) {
  const margin = Math.round(size * 0.12);
  return sharp(source)
    .resize(size - margin * 2, size - margin * 2, { fit: "contain" })
    .extend({ top: margin, bottom: margin, left: margin, right: margin, background })
    .flatten({ background })
    .ensureAlpha()
    .png()
    .toBuffer();
}

for (const size of [16, 32, 48]) frames.push({ size, image: await renderIcon(size) });
await writeFile("src/app/favicon.ico", buildIconFile(frames));
await writeFile("public/pwa-icon-192.png", await renderIcon(192));
await writeFile("public/pwa-icon-512.png", await renderIcon(512));
await writeFile("public/apple-touch-icon.png", await renderIcon(180));

function buildIconFile(icons) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(icons.length, 4);

  const entries = Buffer.alloc(16 * icons.length);
  let offset = header.length + entries.length;
  icons.forEach(({ size, image }, index) => {
    const entryOffset = index * 16;
    entries.writeUInt8(size === 256 ? 0 : size, entryOffset);
    entries.writeUInt8(size === 256 ? 0 : size, entryOffset + 1);
    entries.writeUInt8(0, entryOffset + 2);
    entries.writeUInt8(0, entryOffset + 3);
    entries.writeUInt16LE(1, entryOffset + 4);
    entries.writeUInt16LE(32, entryOffset + 6);
    entries.writeUInt32LE(image.length, entryOffset + 8);
    entries.writeUInt32LE(offset, entryOffset + 12);
    offset += image.length;
  });

  return Buffer.concat([header, entries, ...icons.map(({ image }) => image)]);
}

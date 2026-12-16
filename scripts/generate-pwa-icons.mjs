import sharp from "sharp";

const source = "public/pwa-icon.svg";
await sharp(source).resize(192, 192).png().toFile("public/pwa-icon-192.png");
await sharp(source).resize(512, 512).png().toFile("public/pwa-icon-512.png");

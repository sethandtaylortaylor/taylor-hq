import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="#2E6A55"/>
  <path d="M256 86 L338 214 H300 L372 318 H328 L404 430 H108 L184 318 H140 L212 214 H174 Z" fill="#F7EEE4"/>
</svg>`;

await mkdir("public/icons", { recursive: true });
const image = sharp(Buffer.from(svg));
await image.clone().resize(192, 192).png().toFile("public/icons/icon-192.png");
await image.clone().resize(512, 512).png().toFile("public/icons/icon-512.png");
await image.clone().resize(180, 180).png().toFile("public/icons/apple-touch-icon.png");
await image.clone().resize(32, 32).png().toFile("public/favicon.png");

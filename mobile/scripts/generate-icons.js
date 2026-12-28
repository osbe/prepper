import fs from 'fs';
import path from 'path';

// Create SVG icon for Prepper Vault
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="50%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#090d16"/>
    </linearGradient>
    <linearGradient id="shield" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3b82f6"/>
      <stop offset="50%" stop-color="#2563eb"/>
      <stop offset="100%" stop-color="#1d4ed8"/>
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10b981"/>
      <stop offset="100%" stop-color="#059669"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#000000" flood-opacity="0.5"/>
    </filter>
  </defs>

  <!-- Background Card -->
  <rect width="512" height="512" rx="110" fill="url(#bg)"/>

  <!-- Outer Glow Ring -->
  <circle cx="256" cy="256" r="210" fill="none" stroke="#3b82f6" stroke-width="4" stroke-opacity="0.3"/>
  <circle cx="256" cy="256" r="180" fill="none" stroke="#10b981" stroke-width="2" stroke-dasharray="8 8" stroke-opacity="0.4"/>

  <!-- Shield Shape -->
  <path d="M 256 90 L 370 140 C 370 270 320 370 256 420 C 192 370 142 270 142 140 Z" 
        fill="url(#shield)" filter="url(#shadow)"/>

  <!-- Inner Inventory / Vault Box Icon -->
  <path d="M 206 200 L 306 200 L 336 240 L 176 240 Z" fill="#93c5fd"/>
  <rect x="186" y="240" width="140" height="100" rx="12" fill="url(#accent)"/>
  <rect x="236" y="270" width="40" height="40" rx="8" fill="#ffffff" opacity="0.9"/>
  <circle cx="256" cy="290" r="8" fill="#047857"/>

  <!-- Tactical Grid Lines -->
  <line x1="256" y1="120" x2="256" y2="170" stroke="#60a5fa" stroke-width="4" stroke-linecap="round"/>
</svg>`;

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

fs.writeFileSync(path.join(publicDir, 'favicon.svg'), svgContent);
console.log('Saved favicon.svg');

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const srcDir = path.resolve(__dirname, '../dist');
const destDir = path.resolve(__dirname, '../../backend/public');

if (!fs.existsSync(srcDir)) {
  console.error('Error: Source directory "dist" does not exist. Run "vite build" first.');
  process.exit(1);
}

// Clean or create destination directory
if (fs.existsSync(destDir)) {
  fs.rmSync(destDir, { recursive: true, force: true });
}
fs.mkdirSync(destDir, { recursive: true });

// Copy all files and folders
fs.cpSync(srcDir, destDir, { recursive: true });
console.log('✓ Build output successfully copied to backend/public');

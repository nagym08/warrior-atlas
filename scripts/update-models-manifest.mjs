import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_MODELS_DIR = path.join(ROOT_DIR, 'public', 'models');
const MANIFEST_PATH = path.join(ROOT_DIR, 'models-manifest.json');
const CI_STUB_MARKER = path.join(PUBLIC_MODELS_DIR, '.ci-stubs');

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function main() {
  if (fs.existsSync(CI_STUB_MARKER)) {
    throw new Error(
      'Cannot update models-manifest.json from CI stub GLBs; populate real models in public/models/ first.',
    );
  }

  if (!fs.existsSync(PUBLIC_MODELS_DIR)) {
    throw new Error('public/models/ directory does not exist.');
  }

  const glbFiles = fs
    .readdirSync(PUBLIC_MODELS_DIR)
    .filter((name) => name.endsWith('.glb'))
    .sort();

  if (glbFiles.length === 0) {
    throw new Error('No .glb files found in public/models/.');
  }

  const models = glbFiles.map((fileName) => {
    const fullPath = path.join(PUBLIC_MODELS_DIR, fileName);
    const stat = fs.statSync(fullPath);
    if (stat.size > 5 * 1024 * 1024) {
      throw new Error(
        `${fileName} exceeds 5 MB budget (${stat.size} bytes).`,
      );
    }
    const baseSlug = path.basename(fileName, '.glb');
    return {
      id: `eq_${baseSlug}`,
      file: fileName,
      sizeBytes: stat.size,
      sha256: sha256File(fullPath),
    };
  });

  const manifest = {
    version: 1,
    models,
  };

  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(
    `✔ Updated models-manifest.json with ${models.length} verified 3D model(s).`,
  );
}

main();

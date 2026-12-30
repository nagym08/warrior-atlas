import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_MODELS_DIR = path.join(ROOT_DIR, 'public', 'models');
const MANIFEST_PATH = path.join(ROOT_DIR, 'models-manifest.json');
const CI_STUB_MARKER = path.join(PUBLIC_MODELS_DIR, '.ci-stubs');

const args = new Set(process.argv.slice(2));
const forceDownload = args.has('--force');
const ciStubIfUnconfigured = args.has('--ci-stub-if-unconfigured');

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function resolveCdnBaseUrl() {
  const direct = (process.env.MODELS_CDN_BASE_URL || '').trim();
  if (direct) {
    return direct.replace(/\/+$/, '');
  }
  const viteUrl = (process.env.VITE_MODELS_BASE_URL || '').trim();
  if (/^https?:\/\//i.test(viteUrl)) {
    return viteUrl.replace(/\/+$/, '');
  }
  return '';
}

function buildMinimalGlbStub(nodeName) {
  const positions = new Float32Array([
    -0.08, -0.08, 0.0,
    0.08, -0.08, 0.0,
    0.0, 0.08, 0.0,
  ]);
  const normals = new Float32Array([
    0.0, 0.0, 1.0,
    0.0, 0.0, 1.0,
    0.0, 0.0, 1.0,
  ]);
  const binBuf = Buffer.concat([
    Buffer.from(positions.buffer),
    Buffer.from(normals.buffer),
  ]);

  const gltfJson = {
    asset: { version: '2.0', generator: 'warrior-atlas-ci-stub' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: nodeName, mesh: 0 }],
    meshes: [
      {
        name: nodeName,
        primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, material: 0 }],
      },
    ],
    materials: [
      {
        name: 'mat_ci_stub',
        pbrMetallicRoughness: {
          baseColorFactor: [0.55, 0.52, 0.48, 1.0],
          metallicFactor: 0.4,
          roughnessFactor: 0.6,
        },
      },
    ],
    buffers: [{ byteLength: binBuf.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
      { buffer: 0, byteOffset: 36, byteLength: 36, target: 34962 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [-0.08, -0.08, 0.0],
        max: [0.08, 0.08, 0.0],
      },
      {
        bufferView: 1,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0.0, 0.0, 1.0],
        max: [0.0, 0.0, 1.0],
      },
    ],
  };

  let jsonStr = JSON.stringify(gltfJson);
  const rem = Buffer.byteLength(jsonStr, 'utf8') % 4;
  if (rem !== 0) {
    jsonStr += ' '.repeat(4 - rem);
  }
  const jsonBuf = Buffer.from(jsonStr, 'utf8');

  const totalLength = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 4, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonHeader.write('JSON', 4, 4, 'ascii');

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuf.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);

  return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]);
}

async function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error('models-manifest.json not found at repository root.');
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const entries = Array.isArray(manifest.models) ? manifest.models : [];
  if (entries.length === 0) {
    throw new Error('models-manifest.json contains 0 model entries.');
  }

  fs.mkdirSync(PUBLIC_MODELS_DIR, { recursive: true });
  const cdnBaseUrl = resolveCdnBaseUrl();

  const missingOrStale = [];
  for (const entry of entries) {
    const destPath = path.join(PUBLIC_MODELS_DIR, entry.file);
    if (!forceDownload && fs.existsSync(destPath)) {
      const buf = fs.readFileSync(destPath);
      if (buf.length === entry.sizeBytes && sha256Buffer(buf) === entry.sha256) {
        continue;
      }
    }
    missingOrStale.push(entry);
  }

  if (missingOrStale.length === 0) {
    if (fs.existsSync(CI_STUB_MARKER)) {
      fs.rmSync(CI_STUB_MARKER, { force: true });
    }
    console.log(
      `✔ All ${entries.length} 3D models in public/models/ match models-manifest.json SHA-256 hashes.`,
    );
    return;
  }

  if (!cdnBaseUrl) {
    if (ciStubIfUnconfigured) {
      for (const entry of missingOrStale) {
        const destPath = path.join(PUBLIC_MODELS_DIR, entry.file);
        fs.writeFileSync(destPath, buildMinimalGlbStub(entry.id));
      }
      fs.writeFileSync(
        CI_STUB_MARKER,
        'Generated minimal glTF 2.0 stubs because MODELS_CDN_BASE_URL is unconfigured.\n',
        'utf8',
      );
      console.warn(
        `⚠ MODELS_CDN_BASE_URL is not configured; generated ${missingOrStale.length} minimal glTF 2.0 stub(s) in public/models/ for CI verification.`,
      );
      return;
    }

    console.error(
      `\n✖ Missing or outdated local 3D model(s) (${missingOrStale.map((e) => e.file).join(', ')}).\n` +
        '  Set MODELS_CDN_BASE_URL=https://<your-cdn>/models and re-run `pnpm models:pull`,\n' +
        '  or copy verified .glb files from warrior-atlas-assets into public/models/.\n',
    );
    process.exit(1);
  }

  console.log(
    `▶ Pulling ${missingOrStale.length} 3D model(s) from ${cdnBaseUrl}...`,
  );

  for (const entry of missingOrStale) {
    const url = `${cdnBaseUrl}/${encodeURIComponent(entry.file)}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const actualSha = sha256Buffer(buf);

    if (buf.length !== entry.sizeBytes || actualSha !== entry.sha256) {
      throw new Error(
        `Integrity verification failed for ${entry.file}: expected ${entry.sizeBytes}B (${entry.sha256}), got ${buf.length}B (${actualSha}).`,
      );
    }

    const tmpPath = path.join(PUBLIC_MODELS_DIR, `.${entry.file}.tmp`);
    const destPath = path.join(PUBLIC_MODELS_DIR, entry.file);
    fs.writeFileSync(tmpPath, buf);
    fs.renameSync(tmpPath, destPath);
    console.log(`  ✔ Pulled & verified ${entry.file} (${entry.sizeBytes} bytes)`);
  }

  if (fs.existsSync(CI_STUB_MARKER)) {
    fs.rmSync(CI_STUB_MARKER, { force: true });
  }
  console.log(`✔ All ${entries.length} 3D models synced and verified.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

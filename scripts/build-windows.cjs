const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join, resolve} = require('node:path');
const {inject} = require('postject');
const {buildSync} = require('esbuild');

const nodeVersion = '24.22.3';
const checksums = {
  x64: '86fc4785327db5f5c7558dc6156c543b433c313e813a222e088086222ab4afa6',
  arm64: '172e320db179ce416fc012b96b9917dacfb442beb081de57c4deaed7b5a24644'
};
const sentinel = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

function unsignedPE(buffer) {
  const pe = buffer.readUInt32LE(0x3c);
  if (buffer.toString('ascii', pe, pe + 4) !== 'PE\0\0' || buffer.readUInt16LE(pe + 24) !== 0x20b) {
    throw new Error('Verwacht een 64-bits Windows-programma.');
  }
  const securityDirectory = pe + 24 + 112 + 4 * 8;
  const certificateOffset = buffer.readUInt32LE(securityDirectory);
  const certificateSize = buffer.readUInt32LE(securityDirectory + 4);
  if (!certificateOffset && !certificateSize) return buffer;
  if (!certificateSize || certificateOffset + certificateSize !== buffer.length) {
    throw new Error('Onverwachte indeling van de Windows-handtekening.');
  }
  // Embedding the app invalidates the original Node.js signature.
  buffer.fill(0, securityDirectory, securityDirectory + 8);
  return buffer.subarray(0, certificateOffset);
}

async function build() {
  if (process.versions.node !== nodeVersion) throw new Error('Gebruik Node.js ' + nodeVersion + ' voor de Windows-build.');
  const architectures = process.argv.slice(2);
  if (!architectures.length) architectures.push('x64', 'arm64');
  if (architectures.some(arch => !Object.hasOwn(checksums, arch))) throw new Error('Gebruik x64 of arm64.');
  const root = resolve(__dirname, '..');
  const output = join(root, 'dist');
  const temp = mkdtempSync(join(tmpdir(), 'denet-windows-'));
  try {
    const blob = join(temp, 'app.blob');
    const config = join(temp, 'sea.json');
    const main = join(temp, 'server.cjs');
    buildSync({entryPoints: [join(root, 'server.cjs')], outfile: main,
      bundle: true, platform: 'node', format: 'cjs', target: 'node24'});
    const assets = Object.fromEntries(['index.html', 'style.css', 'app.js', 'activity.js', 'ranking-history.js', 'units.js', 'i18n.js'].map(file => [file, join(root, 'public', file)]));
    assets['AndroidManifest.xml'] = join(root, 'android', 'AndroidManifest.xml');
    writeFileSync(config, JSON.stringify({
      main, output: blob, assets,
      disableExperimentalSEAWarning: true, useSnapshot: false, useCodeCache: false
    }));
    execFileSync(process.execPath, ['--experimental-sea-config', config], {stdio: 'inherit'});
    const app = readFileSync(blob);
    mkdirSync(output, {recursive: true});
    for (const arch of architectures) {
      const url = 'https://nodejs.org/dist/v' + nodeVersion + '/win-' + arch + '/node.exe';
      const response = await fetch(url, {signal: AbortSignal.timeout(120000)});
      if (!response.ok) throw new Error('Download mislukt met HTTP ' + response.status);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (createHash('sha256').update(bytes).digest('hex') !== checksums[arch]) {
        throw new Error('SHA-256-controle mislukt voor ' + url);
      }
      const filename = 'DeNet-Tracker-Windows-' + arch + '.exe';
      const executable = join(temp, filename);
      writeFileSync(executable, unsignedPE(bytes));
      await inject(executable, 'NODE_SEA_BLOB', app, {sentinelFuse: sentinel});
      writeFileSync(join(output, filename), readFileSync(executable));
      console.log(filename + ' gereed.');
    }
  } finally {
    rmSync(temp, {recursive: true, force: true});
  }
}

build().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

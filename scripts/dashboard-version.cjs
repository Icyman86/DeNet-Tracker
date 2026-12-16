const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {getAsset, isSea} = require('node:sea');

function dashboardVersion(html) {
  const manifest = isSea() ? getAsset('AndroidManifest.xml', 'utf8') :
    readFileSync(join(__dirname, '../android/AndroidManifest.xml'), 'utf8');
  const version = /android:versionName="([0-9]+(?:\.[0-9]+)+(?:-[A-Za-z0-9.-]+)?)"/.exec(manifest);
  if (!version) throw new Error('Missing app version in AndroidManifest.xml');
  return html.toString().replaceAll('{{appVersion}}', version[1]);
}

if (require.main === module && !isSea()) process.stdout.write(dashboardVersion(readFileSync(process.argv[2])));
module.exports = {dashboardVersion};

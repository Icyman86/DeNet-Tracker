import './mobile.js';
import {recordRanking} from '../public/activity.js';

async function run() {
  const settings = JSON.parse(localStorage.getItem('denet-settings'));
  if (settings?.wallets?.length) await recordRanking(new Date().toISOString().slice(0, 10));
}
run().then(() => { document.title = 'recorded'; }, () => { document.title = 'retry'; });

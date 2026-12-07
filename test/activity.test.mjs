import {test} from 'node:test';
import assert from 'node:assert/strict';
import {licensePayments, describeInput} from '../public/activity.js';

test('only proven payments entirely attributable to owned licenses are visible', () => {
  const assigned = {kind: 'pool', status: 'assigned', licenseIds: ['20']};
  const shared = {...assigned, status: 'shared', licenseIds: ['20', '1177']};
  const rows = [assigned, shared, {...shared, licenseIds: ['20', '123']},
    {...assigned, kind: 'other'}, {...assigned, status: 'unknown'}, {...assigned, licenseIds: []}];
  assert.deepEqual(licensePayments(rows, [{id: '20'}, {id: 1177}]), [assigned, shared]);
  assert.deepEqual(licensePayments(rows, []), []);
});
test('input method labels cover all six supplied selectors plus observed batches', () => {
  assert.deepEqual(['ab8d3936','dcfd5bb0','8929ed2f','bd12599d','f456307e','bdd859e9','7177db87','ffffffff']
    .map(selector => describeInput('0x' + selector + '00'.repeat(32)).key),
    ['joinPool','confirmReach','nodeSnapshot','userSnapshot','networkStorage','userStorage','batchCall','unknownMethod']);
  assert.equal(describeInput('0x'), null);
});

test('historical success rate needs complete index coverage and at least one attempt', async () => {
  const {historyValue} = await import('../public/ranking-history.js');
  const data = {values:new Map([['20', {attempts:120,failed:7}]]), indexed:1, total:2};
  assert.equal(historyValue(data,'20','successRate'),null);
  assert.equal(historyValue(data,'21','attempts'),null);
  data.indexed = 2;
  assert.equal(historyValue(data,'20','successRate'),100*113/120);
  assert.equal(historyValue(data,'21','attempts'),0);
  assert.equal(historyValue(data,'21','successRate'),null);
});

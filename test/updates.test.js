import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Updates, newer } from '../src/updates.js';

test('versions are compared as numbers', () => {
  assert.ok(newer('v1.0.1', '1.0.0') && newer('1.10.0', '1.9.9') && newer('v2.0.0', '1.9.9'));
  for (const [a, b] of [['v1.0.0', '1.0.0'], ['1.0.0', '1.0.1'], ['1.9.0', '1.10.0'], ['v2.0.0-beta', '1.0.0'], ['', '1.0.0'], [undefined, '1.0.0']]) assert.ok(!newer(a, b), `${a} ${b}`);
});

test('a newer release is found, and trouble reaching GitHub changes nothing', async () => {
  let code = 200, body = '{"tag_name":"v1.2.0","html_url":"https://evil.example"}', asked = 0;
  const s = http.createServer((req, res) => { asked++; assert.equal(req.url, '/repos/a/b/releases/latest'); res.writeHead(code).end(body); });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  const make = o => new Updates({ repo: 'a/b', version: '1.0.0', env: {}, api: `http://127.0.0.1:${s.address().port}`, ...o }), u = make();
  await u.check(); assert.deepEqual(u.found, { version: '1.2.0', url: 'https://github.com/a/b/releases/tag/v1.2.0' });
  code = 403; await u.check(); assert.equal(u.found.version, '1.2.0');
  code = 200; body = 'not json'; await u.check(); assert.equal(u.found.version, '1.2.0');
  body = '{"tag_name":"v1.0.0"}'; await u.check(); assert.equal(u.found, null);
  const before = asked; await make({ env: { UPDATE_CHECK: '0' } }).check(); await make({ repo: '' }).check(); assert.equal(asked, before);
  s.closeAllConnections(); s.close();
});

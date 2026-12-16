import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedHost, hopPath, rewriteLocation, rewriteSlotUrls, injectBase, rewriteCookie } from './slot-proxy.ts';

test('only slotslaunch and pragmatic hosts are proxied', () => {
  assert.equal(allowedHost('demogamesfree.pragmaticplay.net'), true);
  assert.equal(allowedHost('slotslaunch.com'), true);
  assert.equal(allowedHost('a.b.pragmaticplay.com'), true);
  assert.equal(allowedHost('notslotslaunch.com'), false);
  assert.equal(allowedHost('pragmaticplay.net.evil.com'), false);
  assert.equal(allowedHost('evil.com'), false);
});

test('slot urls are rewritten onto the hop and other hosts stay', () => {
  const html = '<script src="https://demogamesfree.pragmaticplay.net/gs2c/game.js"></script><script src="/gs2c/common.js"></script><img src="https://cdn.example.com/a.png"><script src="//slotslaunch.com/x.js"></script>';
  const out = rewriteSlotUrls(html, 'demogamesfree.pragmaticplay.net');
  assert.match(out, /src="\/api\/casino\/hop\/demogamesfree\.pragmaticplay\.net\/gs2c\/game\.js"/);
  assert.match(out, /src="\/api\/casino\/hop\/demogamesfree\.pragmaticplay\.net\/gs2c\/common\.js"/);
  assert.match(out, /src="\/api\/casino\/hop\/slotslaunch\.com\/x\.js"/);
  assert.match(out, /https:\/\/cdn\.example\.com\/a\.png/);
  const escaped = rewriteSlotUrls('https:\\/\\/demogamesfree.pragmaticplay.net\\/gs2c\\/a.js', 'demogamesfree.pragmaticplay.net');
  assert.equal(escaped, '\\/api\\/casino\\/hop\\/demogamesfree.pragmaticplay.net\\/gs2c\\/a.js');
});

test('redirects stay on the hop and cookies are scoped to it', () => {
  assert.equal(hopPath('https://demogamesfree.pragmaticplay.net/gs2c/html5Game.do?symbol=vs20'),
    '/api/casino/hop/demogamesfree.pragmaticplay.net/gs2c/html5Game.do?symbol=vs20');
  assert.equal(rewriteLocation('/gs2c/x', 'https://demogamesfree.pragmaticplay.net/gs2c/html5Game.do'),
    '/api/casino/hop/demogamesfree.pragmaticplay.net/gs2c/x');
  assert.equal(rewriteLocation('https://evil.com/a', 'https://slotslaunch.com/iframe/1'), null);
  assert.equal(rewriteCookie('sid=1; Domain=.pragmaticplay.net; Path=/gs2c; Secure', 'demogamesfree.pragmaticplay.net'),
    'sid=1; Path=/api/casino/hop/demogamesfree.pragmaticplay.net; Secure');
  assert.match(injectBase('<head><title>x</title>', 'https://slotslaunch.com/iframe/12'), /<base href="\/api\/casino\/hop\/slotslaunch\.com\/iframe\/">/);
});

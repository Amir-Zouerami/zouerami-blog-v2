import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const file = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../../../${path}`, import.meta.url)), 'utf8');
const conf = file('nginx/prod.conf');

describe('production caching', () => {
  it('never lets a browser keep an error: every long cache time depends on the status', () => {
    // a fixed value with `always` is sent on 404 and 502 answers too
    expect(conf).not.toMatch(/add_header\s+Cache-Control\s+"[^"]*max-age[^"]*"\s+always/);
    for (const name of ['cache_day', 'cache_assets']) {
      const map = new RegExp(`map \\$status \\$${name} \\{([^}]*)\\}`).exec(conf)?.[1];
      expect(map, name).toMatch(/default\s+"no-store";/);
      expect(map, name).not.toMatch(/\b[45]\d\d\s+"/);
    }
  });
  it('keeps uploaded pictures and fonts for one day', () => {
    expect(conf).not.toContain('max-age=2592000');
    expect(conf).toMatch(/200\s+"public, max-age=86400";/);
  });
  it('restarts nginx on deploy when its config changed (it is only read at start)', () => {
    expect(file('compose.prod.yaml')).toContain('NGINX_CONFIG_HASH');
    expect(file('deploy/deploy.sh')).toContain('setenv NGINX_CONFIG_HASH');
  });
});

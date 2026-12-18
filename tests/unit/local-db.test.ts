import { describe, expect, it } from 'vitest';
import {
  pendingMigrations,
  checkLocalTarget,
  checkFunctions,
  checkLocalKeys,
} from '../../scripts/local-db';

describe('local Supabase checks', () => {
  it('reports unapplied versions and refuses divergent history', () => {
    const applied = { local: '20261218104138', remote: '20261218104138' };
    const pending = { local: '20261218105500', remote: '' };
    expect(pendingMigrations({ migrations: [applied, pending] })).toEqual([
      pending.local,
    ]);
    expect(pendingMigrations({ migrations: [applied] })).toEqual([]);
    expect(() =>
      pendingMigrations({
        migrations: [{ local: '', remote: applied.remote }],
      }),
    ).toThrow(/diverged/);
    expect(() => pendingMigrations({ migrations: [] })).toThrow();
    expect(() => pendingMigrations({})).toThrow();
  });
  it('allows local aliases on the same port only', () => {
    const url = 'http://127.0.0.1:54321';
    expect(() =>
      checkLocalTarget(url, 'http://localhost:54321/'),
    ).not.toThrow();
    expect(() => checkLocalTarget(url, 'http://127.0.0.1:55321')).toThrow(
      /ports/,
    );
    for (const other of [
      'https://example.com',

      'http://localhost:54321/not-local',
      'malformed',
    ]) {
      expect(() => checkLocalTarget(url, other)).toThrow();
      expect(() => checkLocalTarget(other, other)).toThrow();
    }
  });
});

it('reports required operations absent from the live API schema', () => {
  const api = {
    paths: {
      '/rpc/reserve_media_upload': { post: {} },
      '/rpc/delete_media_asset': {},
    },
  };
  expect(() => checkFunctions(api, ['reserve_media_upload'])).not.toThrow();
  expect(() =>
    checkFunctions(api, ['delete_media_asset', 'confirm_media_upload']),
  ).toThrow(/delete_media_asset, confirm_media_upload/);
});

it('checks both supported key pairs against CLI status without printing key material', () => {
  const stack = {
    PUBLISHABLE_KEY: 'publishable',
    ANON_KEY: 'anon',
    SECRET_KEY: 'secret',
    SERVICE_ROLE_KEY: 'service',
  };
  expect(() => checkLocalKeys(stack, 'publishable', 'secret')).not.toThrow();
  expect(() => checkLocalKeys(stack, 'anon', 'service')).not.toThrow();
  expect(() => checkLocalKeys(stack, 'secret', 'service')).toThrow(
    /^Public key does not match local Supabase\.$/,
  );
  expect(() => checkLocalKeys(stack, 'publishable', 'invalid')).toThrow(
    /^Server key does not match local Supabase\.$/,
  );
});

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../..');
const DEPLOY_DIR = path.join(REPO_ROOT, 'supabase/deploy');

describe('production-only Supabase operations SQL helpers', () => {
  it('defines idempotent 5-minute pg_cron sweepers outside declarative schemas', () => {
    const filePath = path.join(DEPLOY_DIR, 'pg-cron-sweepers.sql');
    const sql = fs.readFileSync(filePath, 'utf8');

    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS pg_cron');
    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS pg_net');
    expect(sql).toContain('cron.unschedule');
    expect(sql).toContain('thywedding_expire_stale_pending_media');
    expect(sql).toContain('thywedding_reclaim_stale_generation_runs');
    expect(sql).toContain('*/5 * * * *');
    expect(sql).toContain('public.expire_stale_pending_media()');
    expect(sql).toContain('net.http_post');
    expect(sql).toContain("name = 'media_sweep_url'");
    expect(sql).toContain("name = 'media_sweep_secret'");
    expect(sql).toContain('public.reclaim_stale_generation_runs()');

    // Exactly two cron.schedule calls for the two named jobs
    const scheduleCalls = sql.match(/cron\.schedule\s*\(/g) ?? [];
    expect(scheduleCalls).toHaveLength(2);
  });

  it('preserves net.http_post media sweep and idempotency in supabase/deploy/media.sql', () => {
    const sql = fs.readFileSync(path.join(DEPLOY_DIR, 'media.sql'), 'utf8');

    expect(sql).toContain('cron.unschedule');
    expect(sql).toContain('thywedding_expire_stale_pending_media');
    expect(sql).toContain('public.expire_stale_pending_media()');
    expect(sql).toContain('net.http_post');
    expect(sql).toContain('media_sweep_url');
    expect(sql).toContain('media_sweep_secret');
  });

  it('bootstraps founder is_saas_admin strictly in raw_app_meta_data and verifies the claim', () => {
    const filePath = path.join(DEPLOY_DIR, 'bootstrap-saas-admin.sql');
    const sql = fs.readFileSync(filePath, 'utf8');

    expect(sql).toContain('UPDATE auth.users');
    expect(sql).toContain('raw_app_meta_data');
    expect(sql).toContain('"is_saas_admin": true');
    expect(sql).toContain('SELECT');
    expect(sql).toContain("raw_app_meta_data -> 'is_saas_admin'");

    // Never writes to raw_user_meta_data
    expect(sql).not.toMatch(/SET[\s\S]*raw_user_meta_data/i);
    expect(sql).not.toMatch(/raw_user_meta_data\s*=/i);
  });

  it('keeps pg_cron activation out of supabase/schemas so local db diff stays zero-drift', () => {
    const schemasDir = path.join(REPO_ROOT, 'supabase/schemas');
    const schemaFiles = fs.readdirSync(schemasDir);

    for (const file of schemaFiles) {
      const content = fs.readFileSync(path.join(schemasDir, file), 'utf8');
      expect(content).not.toContain('cron.schedule');
      expect(content).not.toContain('CREATE EXTENSION IF NOT EXISTS pg_cron');
    }
  });
});

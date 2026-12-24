import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import vector from './vector.json';

/** The built program, as a user runs it. */
const run = (args: string[], input?: string) => spawnSync(process.execPath, [fileURLToPath(new URL('../dist/cli.js', import.meta.url)), ...args], { input, encoding: 'utf8' });

it('derive rebuilds the fixed root, from an argument or from standard input', () => {
  const a = run(['derive', '--signature', vector.signature]);
  expect(a.status).toBe(0);
  expect(a.stdout).toContain(`Root  ${vector.root}`);
  const b = run(['derive', '--signature', '-', '--json'], `${vector.signature}\n`);
  expect(JSON.parse(b.stdout)).toMatchObject({ root: vector.root, memo: `SPARE:v1:${vector.root}` });
  expect(a.stdout + b.stdout).not.toContain(vector.signature);
});
it('fails with code 2 and one plain line', () => {
  for (const args of [['derive'], ['derive', '--signature', 'xyz'], ['verify'], ['verify', 'hello'], ['verify', 'x', '--network', 'moon'], ['dance'], ['--what']]) {
    const { status, stderr } = run(args);
    expect(status).toBe(2);
    expect(stderr.trim().split('\n').length).toBeLessThan(3);
  }
});
it('prints help and version', () => {
  expect(run(['--help']).stdout).toContain('spare-keys verify');
  expect(run(['--version']).stdout.trim()).toMatch(/^\d+\.\d+\.\d+$/);
});

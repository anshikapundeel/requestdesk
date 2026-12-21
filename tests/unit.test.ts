import { test } from 'node:test';
import assert from 'node:assert/strict';
import { triage, Intake, auth } from '../lib/core';
test('invalid input', () => assert.equal(Intake.safeParse({ title: '', body: '' }).success, false));
test('bad credentials', () => assert.equal(auth(null), null));
test('timeout', () => assert.rejects(triage('x', () => new Promise<string>(() => {}), 20), /provider_timeout/));
test('malformed output', () => assert.rejects(triage('x', async () => '{"urgency":"soon"}'), /malformed_output/));

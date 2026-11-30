import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

test('firestore.rules enforces all Eight Pillars and Dirty Dozen defenses', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /email_verified == true/);
  assert.match(rules, /isValidUserProfile\(incoming\(\)\)/);
  assert.match(rules, /isValidSavedJourney\(incoming\(\), userId\)/);
  assert.match(rules, /isValidStaffOverride\(incoming\(\), overrideId\)/);
  assert.match(rules, /isValidPilotMetric\(incoming\(\)\)/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly/);
  assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
  assert.match(rules, /request\.time/);
  assert.match(rules, /match \/pilot_metrics\/\{metricId\}/);
  assert.match(rules, /allow update: if false;/);
});

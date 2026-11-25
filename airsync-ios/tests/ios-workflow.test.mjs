import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const iosRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(iosRoot, '..');

test('airsync-ios/app.json defines SyncVault LiveContainer config and local networking ATS', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(iosRoot, 'app.json'), 'utf8'));
  const { expo } = appJson;

  assert.equal(expo.name, 'SyncVault');
  assert.equal(expo.slug, 'syncvault');
  assert.equal(expo.version, '1.0.0');
  assert.equal(expo.scheme, 'syncvault');
  assert.equal(expo.icon, './assets/icon.png');

  assert.equal(expo.ios.bundleIdentifier, 'com.syncvault.app');
  assert.equal(expo.ios.supportsTablet, true);
  assert.equal(expo.ios.config?.usesNonExemptEncryption, false);
  assert.ok(expo.ios.infoPlist?.UIBackgroundModes?.includes('audio'));
  assert.ok(
    typeof expo.ios.infoPlist?.NSLocalNetworkUsageDescription === 'string' &&
      expo.ios.infoPlist.NSLocalNetworkUsageDescription.length > 0
  );
  assert.equal(expo.ios.infoPlist?.NSAppTransportSecurity?.NSAllowsLocalNetworking, true);

  const iconPath = path.join(iosRoot, expo.icon);
  assert.equal(fs.existsSync(iconPath), true);
  assert.ok(fs.statSync(iconPath).size > 0);
});

test('airsync-ios/package.json and package-lock.json are valid and aligned', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(iosRoot, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'syncvault-ios');
  assert.equal(pkg.version, '1.0.0');
  assert.equal(pkg.scripts?.typecheck, 'tsc --noEmit');
  assert.equal(pkg.scripts?.test, 'node --test tests/*.test.mjs');

  const lockPath = path.join(iosRoot, 'package-lock.json');
  assert.equal(fs.existsSync(lockPath), true);
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  assert.ok(lock.lockfileVersion >= 2);
  assert.ok(lock.packages?.['node_modules/expo']);
  assert.ok(lock.packages?.['node_modules/react-native']);
});

test('Sync/.github/workflows/build-ios.yml builds unsigned SyncVault IPA from airsync-ios', () => {
  const workflowPath = path.join(repoRoot, '.github', 'workflows', 'build-ios.yml');
  assert.equal(fs.existsSync(workflowPath), true);
  const yaml = fs.readFileSync(workflowPath, 'utf8');

  const requiredSnippets = [
    'runs-on: macos-15',
    'airsync-ios/package-lock.json',
    'working-directory: airsync-ios',
    'npm ci',
    'npm run typecheck',
    'npm test',
    'expo prebuild --platform ios',
    'working-directory: airsync-ios/ios',
    'pod install',
    'CODE_SIGNING_ALLOWED=NO',
    'CODE_SIGNING_REQUIRED=NO',
    'CODE_SIGN_IDENTITY=""',
    'PROVISIONING_PROFILE_SPECIFIER=""',
    'Payload',
    'SyncVault-unsigned.ipa',
    'softprops/action-gh-release@v2',
  ];

  for (const snippet of requiredSnippets) {
    assert.ok(yaml.includes(snippet), `Missing expected workflow snippet: ${snippet}`);
  }
});

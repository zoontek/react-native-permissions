import type {ExportedConfig} from '@expo/config-plugins';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterEach, beforeEach, test} from 'node:test';
import {withPermissions} from '../extras/expo.ts';

type PluginProps = Parameters<typeof withPermissions>[1];

const podfile = `require File.join(File.dirname(\`node --print "require.resolve('react-native/package.json')"\`), "scripts/react_native_pods")

platform :ios, '15.1'
prepare_react_native_project!
`;

let platformProjectRoot: string;

const runIosMod = async (props?: PluginProps): Promise<void> => {
  const config: ExportedConfig = withPermissions({name: 'app', slug: 'app'}, props);
  const dangerousMod = config.mods?.ios?.dangerous;

  assert.ok(dangerousMod);

  await dangerousMod({
    ...config,
    modResults: undefined,
    modRawConfig: config,
    modRequest: {
      projectRoot: path.dirname(platformProjectRoot),
      platformProjectRoot,
      modName: 'dangerous',
      platform: 'ios',
      introspect: false,
    },
  });
};

beforeEach(() => {
  platformProjectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rnp-expo-'));
  fs.writeFileSync(path.join(platformProjectRoot, 'Podfile'), podfile);
});

afterEach(() => fs.rmSync(platformProjectRoot, {recursive: true, force: true}));

test('writes react-native-permissions.json next to the Podfile', async () => {
  await runIosMod({iosPermissions: ['Camera', 'Contacts']});

  assert.equal(
    fs.readFileSync(path.join(platformProjectRoot, 'react-native-permissions.json'), 'utf8'),
    '[\n  "Camera",\n  "Contacts"\n]\n',
  );
});

test('writes react-native-permissions.json when the project has no Podfile', async () => {
  fs.rmSync(path.join(platformProjectRoot, 'Podfile'));

  await runIosMod({iosPermissions: ['Camera']});

  assert.equal(
    fs.readFileSync(path.join(platformProjectRoot, 'react-native-permissions.json'), 'utf8'),
    '[\n  "Camera"\n]\n',
  );

  assert.equal(fs.existsSync(path.join(platformProjectRoot, 'Podfile')), false);
});

test('deletes a stale react-native-permissions.json when no iOS permission is listed', async () => {
  const jsonPath = path.join(platformProjectRoot, 'react-native-permissions.json');
  const emptyProps: PluginProps[] = [undefined, {iosPermissions: []}];

  for (const props of emptyProps) {
    await runIosMod({iosPermissions: ['Camera']});
    assert.equal(fs.existsSync(jsonPath), true);

    await runIosMod(props);
    assert.equal(fs.existsSync(jsonPath), false);
  }
});

test('removes its Podfile changes when no iOS permission is listed', async () => {
  const podfilePath = path.join(platformProjectRoot, 'Podfile');
  const emptyProps: PluginProps[] = [undefined, {iosPermissions: []}];

  for (const props of emptyProps) {
    await runIosMod({iosPermissions: ['Camera']});
    assert.notEqual(fs.readFileSync(podfilePath, 'utf8'), podfile);

    await runIosMod(props);
    assert.equal(fs.readFileSync(podfilePath, 'utf8'), podfile);
  }
});

test('keeps the code that another plugin generated with the same tag', async () => {
  const podfilePath = path.join(platformProjectRoot, 'Podfile');
  const contents = `${podfile}# @generated begin setup - expo prebuild (DO NOT MODIFY) sync-0
setup_something_else!
# @generated end setup
`;

  fs.writeFileSync(podfilePath, contents);
  await runIosMod();

  assert.equal(fs.readFileSync(podfilePath, 'utf8'), contents);
});

test('edits the Podfile exactly like the CocoaPods-only plugin did', async () => {
  // Output of the plugin before Swift Package Manager support (commit 4f9f820)
  const expected = `require File.join(File.dirname(\`node --print "require.resolve('react-native/package.json')"\`), "scripts/react_native_pods")
# @generated begin require - expo prebuild (DO NOT MODIFY) sync-0b3d11245f758d271ec25750612913aa85ad0f45
require File.join(File.dirname(\`node --print "require.resolve('react-native-permissions/package.json')"\`), "scripts/setup")
# @generated end require

platform :ios, '15.1'
prepare_react_native_project!
# @generated begin setup - expo prebuild (DO NOT MODIFY) sync-e86b8bdd37bd005c5d6b8201e93e692a48c8bd5d
setup_permissions([
  'Camera',
  'Contacts',
  'LocationWhenInUse',
])
# @generated end setup
`;

  await runIosMod({iosPermissions: ['Camera', 'Contacts', 'LocationWhenInUse']});

  assert.equal(fs.readFileSync(path.join(platformProjectRoot, 'Podfile'), 'utf8'), expected);
});

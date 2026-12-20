const fs = require('node:fs/promises');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

module.exports = (config) => {
  config = withAndroidManifest(config, (mod) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);
    activity['meta-data'] ??= [];
    activity['meta-data'] = activity['meta-data'].filter((item) => item.$['android:name'] !== 'android.app.shortcuts');
    activity['meta-data'].push({
      $: { 'android:name': 'android.app.shortcuts', 'android:resource': '@xml/teag_scanner_shortcuts' },
    });
    return mod;
  });

  return withDangerousMod(config, ['android', async (mod) => {
    const target = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    await fs.mkdir(target, { recursive: true });
    const shortcuts = await fs.readFile(path.join(__dirname, 'android/shortcuts.xml'), 'utf8');
    await fs.writeFile(
      path.join(target, 'teag_scanner_shortcuts.xml'),
      shortcuts.replaceAll('__PACKAGE__', mod.android.package),
    );
    return mod;
  }]);
};

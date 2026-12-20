const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');

const legacyWindow = /^#if os\(iOS\) \|\| os\(tvOS\)\n\s+window = UIWindow\(frame: UIScreen\.main\.bounds\)[\s\S]*?^#endif\n/m;

module.exports = function withIosScene(config) {
  config = withInfoPlist(config, (mod) => {
    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [{
          UISceneConfigurationName: 'teag.me',
          UISceneDelegateClassName: 'TeagSceneDelegate',
        }],
      },
    };
    return mod;
  });

  return withAppDelegate(config, (mod) => {
    if (mod.modResults.language !== 'swift') throw new Error('teag.me requires a Swift iOS AppDelegate');
    const source = mod.modResults.contents;
    if (source.includes('@objc(TeagSceneDelegate)')) return mod;
    if (!legacyWindow.test(source)) throw new Error('The Expo AppDelegate window template changed');
    const scene = readFileSync(join(__dirname, 'ios', 'TeagSceneDelegate.swift'), 'utf8');
    mod.modResults.contents = `${source.replace(legacyWindow, '').trimEnd()}\n\n${scene}`;
    return mod;
  });
};

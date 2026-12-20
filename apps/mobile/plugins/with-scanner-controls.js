const withTargets = require('@bacons/apple-targets/app.plugin');
const { withXcodeProjectBeta } = require('@bacons/apple-targets/build/with-bacons-xcode');

const scannerTargets = new Set(['TeagScannerControl', 'TeagLockedScanner']);

module.exports = (config) => {
  config = withXcodeProjectBeta(config, (mod) => {
    const project = mod.modResults.rootObject;
    const main = project.getMainAppTarget('ios');
    for (const configuration of main.props.buildConfigurationList.props.buildConfigurations) {
      const settings = configuration.props.buildSettings;
      const existing = settings.SWIFT_ACTIVE_COMPILATION_CONDITIONS ?? '$(inherited)';
      const flags = Array.isArray(existing) ? existing : existing.split(/\s+/);
      settings.SWIFT_ACTIVE_COMPILATION_CONDITIONS = [...new Set([...flags, 'TEAG_SCANNER_HOST'])].join(' ');
    }

    const lockedScanner = project.props.targets.find(target => target.props.name === 'TeagLockedScanner');
    if (!lockedScanner?.props.productReference) {
      throw new Error('The locked-scanner ExtensionKit target was not generated.');
    }
    lockedScanner.props.productReference.props.path = 'TeagLockedScanner.appex';
    lockedScanner.setBuildSetting('IPHONEOS_DEPLOYMENT_TARGET', '18.0');

    const embedExtension = main.props.buildPhases.find(phase => phase.props.name === 'Embed ExtensionKit Extensions');
    if (!embedExtension) throw new Error('The ExtensionKit embed phase was not generated.');
    // Embed relative to the app wrapper so Archive and Build use the same layout.
    embedExtension.props.dstSubfolderSpec = 1;
    embedExtension.props.dstPath = 'Extensions';

    for (const target of project.props.targets) {
      if (scannerTargets.has(target.props.name)) {
        target.setBuildSetting('MARKETING_VERSION', config.version ?? '1.0.0');
        target.setBuildSetting('CURRENT_PROJECT_VERSION', config.ios?.buildNumber ?? '1');
      }
    }
    return mod;
  });
  return withTargets(config);
};

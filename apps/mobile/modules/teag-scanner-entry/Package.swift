// swift-tools-version: 6.2
import PackageDescription

// Expo's SwiftPM plugin builds this manifest through a symlink to this directory at
// `<app>/ios/build/generated/autolinking/expo/direct/teag-scanner-entry`. Relative package paths
// such as `../ExpoModulesCoreHeaders` resolve against that symlink, not against this directory.
let package = Package(
  name: "teag-scanner-entry",
  platforms: [
    .iOS("16.4")
  ],
  products: [
    .library(name: "TeagScannerEntry", targets: ["TeagScannerEntry"])
  ],
  dependencies: [
    .package(path: "../ExpoModulesCoreHeaders")
  ],
  targets: [
    .target(
      name: "TeagScannerEntry",
      dependencies: [
        .product(name: "ExpoModulesCoreHeaders", package: "ExpoModulesCoreHeaders")
      ],
      path: "ios",
      exclude: ["TeagScannerEntry.podspec"]
    )
  ],
  swiftLanguageModes: [.v5]
)

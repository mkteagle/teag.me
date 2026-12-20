Pod::Spec.new do |s|
  s.name = 'TeagScannerEntry'
  s.version = '1.0.0'
  s.summary = 'Routes native iOS scanner invocations to the teag.me app.'
  s.homepage = 'https://teag.me'
  s.license = { :type => 'Proprietary' }
  s.author = 'teag.me'
  s.platform = :ios, '16.4'
  s.source = { :git => '' }
  s.source_files = '**/*.swift'
  s.swift_version = '5.0'
  s.static_framework = true
  s.weak_frameworks = 'LockedCameraCapture'
  s.dependency 'ExpoModulesCore'
end

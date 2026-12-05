Pod::Spec.new do |s|
  s.name           = 'TimoWellbeing'
  s.version        = '1.0.0'
  s.summary        = 'Screen Time monitoring and shields for Timo'
  s.description    = 'FamilyControls, DeviceActivity and ManagedSettings bridge.'
  s.license        = 'UNLICENSED'
  s.author         = 'Timo'
  s.homepage       = 'https://localhost'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://localhost' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'FamilyControls', 'ManagedSettings', 'DeviceActivity'

  s.source_files = "**/*.swift"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end

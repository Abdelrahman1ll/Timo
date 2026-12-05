const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// timo: short native build path';

// On Windows, ninja fails past 260 characters and React Native's generated C++ object
// paths exceed that from a normal project folder. Building them under a short folder at
// the drive root (or TIMO_CXX_DIR) lets CMake keep every path within the limit.
const BLOCK = `
${MARKER}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
    android.externalNativeBuild.cmake.buildStagingDirectory =
        file(System.getenv('TIMO_CXX_DIR') ?: new File(rootDir.toPath().root.toFile(), 'tcxx').path)
    // Autolinked C++ libraries spell out their whole source path; CMake hashes names that run long.
    android.defaultConfig.externalNativeBuild.cmake.arguments '-DCMAKE_OBJECT_PATH_MAX=240'
}
`;

module.exports = (config) =>
  withAppBuildGradle(config, (gradle) => {
    if (!gradle.modResults.contents.includes(MARKER)) gradle.modResults.contents += BLOCK;
    return gradle;
  });

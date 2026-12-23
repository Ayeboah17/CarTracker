/* global __dirname */
const {
  withAndroidManifest,
  withAppBuildGradle,
  withProjectBuildGradle,
} = require('expo/config-plugins');
const path = require('path');

const WINDOWS_CXX_STAGING_SNIPPET = `
// Avoid Windows 260-char MAX_PATH failures in Ninja/CMake RelWithDebInfo builds
if (System.getProperty("os.name").toLowerCase().contains("windows")) {
  subprojects { sub ->
    sub.plugins.withId("com.android.library") {
      if (sub.name in ["react-native-reanimated", "react-native-gesture-handler", "react-native-worklets", "expo-modules-core"]) {
        def shortId = Integer.toHexString(sub.path.hashCode())
        sub.android.externalNativeBuild.cmake.buildStagingDirectory = new File(System.getProperty("user.home"), ".ct-cxx/\${shortId}")
      }
    }
  }
}
`;

/**
 * Adds optional Android USB Host feature (for vLinker FS USB & ELM327 USB OTG adapters),
 * ensures Bluetooth permissions & USB Serial Gradle 9 compatibility are applied,
 * and avoids Windows MAX_PATH CMake failures on Release builds.
 */
module.exports = function withObdHardware(config) {
  try {
    require(path.join(__dirname, '..', 'scripts', 'patch-obd-android.js'));
  } catch {
    // Patch script is optional if already applied
  }

  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;

    if (!manifest['uses-feature']) {
      manifest['uses-feature'] = [];
    }

    const features = [
      { name: 'android.hardware.usb.host', required: 'false' },
      { name: 'android.hardware.bluetooth', required: 'false' },
      { name: 'android.hardware.bluetooth_le', required: 'false' },
    ];

    for (const feat of features) {
      const exists = manifest['uses-feature'].some(
        (item) => item.$?.['android:name'] === feat.name,
      );
      if (!exists) {
        manifest['uses-feature'].push({
          $: {
            'android:name': feat.name,
            'android:required': feat.required,
          },
        });
      }
    }

    return modConfig;
  });

  config = withProjectBuildGradle(config, (modConfig) => {
    if (!modConfig.modResults.contents.includes('.ct-cxx')) {
      modConfig.modResults.contents += WINDOWS_CXX_STAGING_SNIPPET;
    }
    return modConfig;
  });

  config = withAppBuildGradle(config, (modConfig) => {
    if (!modConfig.modResults.contents.includes('.ct-cxx/app')) {
      modConfig.modResults.contents = modConfig.modResults.contents.replace(
        /signingConfigs\s*\{/,
        `if (System.getProperty("os.name").toLowerCase().contains("windows")) {\n        externalNativeBuild {\n            cmake {\n                buildStagingDirectory = new File(System.getProperty("user.home"), ".ct-cxx/app")\n            }\n        }\n    }\n    signingConfigs {`,
      );
    }
    if (!modConfig.modResults.contents.includes('safeareacontext_autolinked_build')) {
      modConfig.modResults.contents += `
if (System.getProperty("os.name").toLowerCase().contains("windows")) {
    tasks.matching { it.name == "generateAutolinkingNewArchitectureFiles" }.configureEach {
        doLast {
            def cmakeFile = file("\${buildDir}/generated/autolinking/src/main/jni/Android-autolinking.cmake")
            if (cmakeFile.exists()) {
                cmakeFile.text = cmakeFile.text
                    .replace("safeareacontext_autolinked_build", "sac_b")
                    .replace("rngesturehandler_codegen_autolinked_build", "gh_b")
                    .replace("rnscreens_autolinked_build", "scr_b")
                    .replace("rnsvg_autolinked_build", "svg_b")
            }
        }
    }
}
`;
    }
    return modConfig;
  });

  return config;
};

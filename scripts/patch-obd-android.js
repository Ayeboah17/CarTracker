/* global __dirname */
const fs = require('fs');
const path = require('path');

/**
 * Patches react-native-usb-serialport-for-android for Gradle 9+ and AGP 8+ compatibility:
 * - Removes deprecated jcenter() calls (removed in Gradle 9)
 * - Adds namespace "com.bastengao.usbserialport" required by AGP 8+
 * - Uses rootProject compileSdkVersion / minSdkVersion / targetSdkVersion
 * - Removes deprecated package="..." attribute from library AndroidManifest.xml
 */
function patchUsbSerialAndroid() {
  const pkgRoot = path.join(
    __dirname,
    '..',
    'node_modules',
    'react-native-usb-serialport-for-android',
    'android',
  );

  const buildGradlePath = path.join(pkgRoot, 'build.gradle');
  if (fs.existsSync(buildGradlePath)) {
    let gradle = fs.readFileSync(buildGradlePath, 'utf8');
    let changed = false;

    if (gradle.includes('jcenter()')) {
      gradle = gradle.replace(/^\s*jcenter\(\)\s*\r?\n/gm, '');
      changed = true;
    }

    if (!gradle.includes('namespace ')) {
      gradle = gradle.replace(
        /android\s*\{/,
        `android {\n    namespace "com.bastengao.usbserialport"`,
      );
      changed = true;
    }

    if (gradle.includes("safeExtGet('UsbSerialportForAndroid_compileSdkVersion', 30)")) {
      gradle = gradle.replace(
        "safeExtGet('UsbSerialportForAndroid_compileSdkVersion', 30)",
        "safeExtGet('compileSdkVersion', 36)",
      );
      changed = true;
    }
    if (gradle.includes("safeExtGet('UsbSerialportForAndroid_minSdkVersion', 16)")) {
      gradle = gradle.replace(
        "safeExtGet('UsbSerialportForAndroid_minSdkVersion', 16)",
        "safeExtGet('minSdkVersion', 24)",
      );
      changed = true;
    }
    if (gradle.includes("safeExtGet('UsbSerialportForAndroid_targetSdkVersion', 30)")) {
      gradle = gradle.replace(
        "safeExtGet('UsbSerialportForAndroid_targetSdkVersion', 30)",
        "safeExtGet('targetSdkVersion', 36)",
      );
      changed = true;
    }

    if (changed) {
      fs.writeFileSync(buildGradlePath, gradle, 'utf8');
      console.log('[patch-obd-android] Patched react-native-usb-serialport-for-android/android/build.gradle');
    }
  }

  const manifestPath = path.join(pkgRoot, 'src', 'main', 'AndroidManifest.xml');
  if (fs.existsSync(manifestPath)) {
    let manifest = fs.readFileSync(manifestPath, 'utf8');
    if (manifest.includes('package="com.bastengao.usbserialport"')) {
      manifest = manifest.replace(/\s*package="com\.bastengao\.usbserialport"/g, '');
      fs.writeFileSync(manifestPath, manifest, 'utf8');
      console.log('[patch-obd-android] Patched react-native-usb-serialport-for-android AndroidManifest.xml');
    }
  }
}

patchUsbSerialAndroid();

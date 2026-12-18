#!/usr/bin/env bash
set -euo pipefail
mkdir -p android-evidence
apk=android/app/build/outputs/apk/debug/app-debug.apk
testapk=android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
pkg=de.heikeamthor.lesegeschichten.band1.test
adb install "$apk"
adb install "$testapk"
adb shell pm clear "$pkg"
adb shell svc wifi disable
adb shell svc data disable
adb shell cmd connectivity airplane-mode enable
adb shell settings get global airplane_mode_on | tee android-evidence/airplane.txt
grep -q '^1' android-evidence/airplane.txt
adb shell getprop ro.build.version.sdk | tee android-evidence/api.txt
adb shell dumpsys webviewupdate > android-evidence/webview.txt
adb logcat -c
adb shell am instrument -w "$pkg.test/de.heikeamthor.lesegeschichten.OfflineCheck" | tee android-evidence/instrumentation.txt
adb shell dumpsys meminfo "$pkg" > android-evidence/meminfo.txt
adb logcat -d > android-evidence/logcat.txt
grep -q 'BAND1_ACCEPTANCE=PASS' android-evidence/instrumentation.txt
! grep -q 'BAND1_ACCEPTANCE=FAIL' android-evidence/instrumentation.txt

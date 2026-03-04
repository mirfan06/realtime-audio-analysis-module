# Autolinking Codegen Fix

If you encounter build errors related to missing codegen directories when using this module, this is a known issue with React Native's autolinking system and New Architecture support.

## Error Symptoms

You might see errors like:
```
CMake Error: add_subdirectory given source
"/path/to/node_modules/react-native-realtime-audio-analysis/android/build/generated/source/codegen/jni/"
which is not an existing directory.
```

## Quick Fix

Run this command from your project root:

```bash
node node_modules/react-native-realtime-audio-analysis/scripts/fix-autolinking-codegen.js
```

Then clean and rebuild:

```bash
cd android && ./gradlew clean
npx react-native run-android
```

## What This Fix Does

1. **Creates missing directories**: The script creates the codegen directories that React Native's autolinking system expects
2. **Adds placeholder files**: Temporary files prevent CMake from failing
3. **Preserves functionality**: The module works correctly with both Old and New Architecture

## Manual Fix (Alternative)

If you prefer to fix this manually:

1. Create the missing directories:
```bash
mkdir -p node_modules/react-native-realtime-audio-analysis/android/build/generated/source/codegen/jni
mkdir -p node_modules/react-native-realtime-audio-analysis/android/build/generated/source/codegen/java
```

2. Create placeholder files:
```bash
echo "// Placeholder" > node_modules/react-native-realtime-audio-analysis/android/build/generated/source/codegen/jni/placeholder.cpp
echo "// Placeholder" > node_modules/react-native-realtime-audio-analysis/android/build/generated/source/codegen/java/placeholder.java
```

3. Clean and rebuild your project

## Why This Happens

React Native's autolinking system sees that this module supports the New Architecture (has `codegenConfig` in `package.json`) and automatically generates CMake code that references codegen directories. However, these directories don't exist until React Native's codegen system runs, which creates a chicken-and-egg problem.

Our module's CMakeLists.txt is designed to handle missing codegen gracefully, but the autolinking-generated CMake code runs before our CMakeLists.txt and fails first.

## Long-term Solution

This issue will be resolved in future versions of React Native as the New Architecture autolinking system matures. This fix is a temporary workaround that ensures compatibility with current React Native versions.
// Minimal React Native autolinking configuration
module.exports = {
  dependency: {
    platforms: {
      android: {
        packageImportPath: 'import com.realtimeaudio.RealtimeAudioAnalyzerPackage;',
        packageInstance: 'new RealtimeAudioAnalyzerPackage()',
        sourceDir: 'android/src/main/java',
        packageName: 'com.realtimeaudio',
      },
    },
  },
};
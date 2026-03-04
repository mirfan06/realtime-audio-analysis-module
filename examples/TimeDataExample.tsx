/**
 * Example demonstrating continuous PCM buffer access
 * This example shows how to access raw time domain audio data
 */

import React, { useEffect, useState } from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';
import RealtimeAudioAnalyzer, { AudioAnalysisEvent } from '../src';

interface TimeDataStats {
  length: number;
  min: string;
  max: string;
  rms: string;
}

const TimeDataExample: React.FC = () => {
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [timeDataEnabled, setTimeDataEnabled] = useState<boolean>(true);
  const [audioData, setAudioData] = useState<AudioAnalysisEvent | null>(null);
  const [timeDataStats, setTimeDataStats] = useState<TimeDataStats>({
    length: 0,
    min: '0',
    max: '0',
    rms: '0'
  });

  useEffect(() => {
    const subscription = RealtimeAudioAnalyzer.onData((data: AudioAnalysisEvent) => {
      setAudioData(data);
      
      // Calculate statistics for time domain data
      if (data.timeData && data.timeData.length > 0) {
        const timeData = data.timeData;
        const min = Math.min(...timeData);
        const max = Math.max(...timeData);
        const rms = Math.sqrt(timeData.reduce((sum: number, val: number) => sum + val * val, 0) / timeData.length);
        
        setTimeDataStats({
          length: timeData.length,
          min: min.toFixed(4),
          max: max.toFixed(4),
          rms: rms.toFixed(4)
        });
      } else {
        setTimeDataStats({
          length: 0,
          min: '0',
          max: '0',
          rms: '0'
        });
      }
    });

    return () => subscription.remove();
  }, []);

  const startAnalysis = async (): Promise<void> => {
    try {
      await RealtimeAudioAnalyzer.startAnalysis({
        fftSize: 1024,
        sampleRate: 44100,
        enableTimeData: timeDataEnabled,
        smoothing: 0.8
      });
      setIsAnalyzing(true);
    } catch (error) {
      console.error('Failed to start analysis:', error);
    }
  };

  const stopAnalysis = async (): Promise<void> => {
    try {
      await RealtimeAudioAnalyzer.stopAnalysis();
      setIsAnalyzing(false);
    } catch (error) {
      console.error('Failed to stop analysis:', error);
    }
  };

  const toggleTimeData = async (): Promise<void> => {
    const newEnabled = !timeDataEnabled;
    try {
      await RealtimeAudioAnalyzer.setTimeDataConfig(newEnabled);
      setTimeDataEnabled(newEnabled);
    } catch (error) {
      console.error('Failed to toggle time data:', error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Time Domain Data Example</Text>
      
      <View style={styles.controls}>
        <Button
          title={isAnalyzing ? "Stop Analysis" : "Start Analysis"}
          onPress={isAnalyzing ? stopAnalysis : startAnalysis}
        />
        
        <Button
          title={`Time Data: ${timeDataEnabled ? 'ON' : 'OFF'}`}
          onPress={toggleTimeData}
          disabled={isAnalyzing}
        />
      </View>

      <View style={styles.stats}>
        <Text style={styles.sectionTitle}>Audio Levels</Text>
        <Text>RMS: {audioData?.rms?.toFixed(4) || '0.0000'}</Text>
        <Text>Peak: {audioData?.peak?.toFixed(4) || '0.0000'}</Text>
        <Text>Sample Rate: {audioData?.timestamp ? '44100' : '0'} Hz</Text>
        <Text>Buffer Size: {audioData?.frequencyData?.length || 0}</Text>
      </View>

      <View style={styles.stats}>
        <Text style={styles.sectionTitle}>Time Domain Data</Text>
        <Text>Enabled: {timeDataEnabled ? 'Yes' : 'No'}</Text>
        <Text>Length: {timeDataStats.length} samples</Text>
        <Text>Min: {timeDataStats.min}</Text>
        <Text>Max: {timeDataStats.max}</Text>
        <Text>RMS: {timeDataStats.rms}</Text>
      </View>

      <View style={styles.stats}>
        <Text style={styles.sectionTitle}>Frequency Data</Text>
        <Text>FFT Length: {audioData?.frequencyData?.length || 0} bins</Text>
        <Text>FFT Max: {audioData?.frequencyData ? Math.max(...audioData.frequencyData).toFixed(4) : '0.0000'}</Text>
      </View>

      <Text style={styles.note}>
        Note: Time domain data provides raw PCM samples in the range [-1.0, 1.0].
        When disabled, timeData will be empty to save memory and processing.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  stats: {
    backgroundColor: 'white',
    padding: 15,
    marginBottom: 10,
    borderRadius: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  note: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 20,
  },
});

export default TimeDataExample;
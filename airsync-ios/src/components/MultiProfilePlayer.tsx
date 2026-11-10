import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { Play, Pause, RotateCcw, RotateCw, Shuffle, Volume2, Headphones, Music, CheckCircle2, Clock } from 'lucide-react-native';
import { AudioTrack, PlayerProfile, TrackProgress } from '../types';
import { audioPlayer, DEFAULT_PROFILES } from '../services/audioPlayer';
import { playbackPersistence } from '../services/playbackPersistence';

interface MultiProfilePlayerProps {
  tracks: AudioTrack[];
  serverUrl: string;
  onRefreshTracks: (type: 'podcasts' | 'music') => void;
}

export const MultiProfilePlayer: React.FC<MultiProfilePlayerProps> = ({
  tracks,
  serverUrl,
  onRefreshTracks
}) => {
  const [selectedProfile, setSelectedProfile] = useState<PlayerProfile>(DEFAULT_PROFILES[1]); // Défaut Podcasts
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [positionMillis, setPositionMillis] = useState<number>(0);
  const [durationMillis, setDurationMillis] = useState<number>(0);
  const [currentSpeed, setCurrentSpeed] = useState<number>(selectedProfile.speed);
  const [progressMap, setProgressMap] = useState<Record<string, TrackProgress>>({});

  // Charger les progressions enregistrées et initialiser l'écouteur
  useEffect(() => {
    loadProgressMap();

    const unsubscribe = audioPlayer.addListener(status => {
      setIsPlaying(status.isPlaying);
      setPositionMillis(status.positionMillis);
      setDurationMillis(status.durationMillis);
      setCurrentTrack(status.currentTrack);
      setCurrentSpeed(status.speed);
      loadProgressMap();
    });

    return unsubscribe;
  }, []);

  const loadProgressMap = async () => {
    const map = await playbackPersistence.getAllProgressMap();
    setProgressMap(map);
  };

  const handleSelectProfile = (profile: PlayerProfile) => {
    setSelectedProfile(profile);
    audioPlayer.setProfile(profile);
    setCurrentSpeed(profile.speed);
    onRefreshTracks(profile.folderType);
  };

  const handlePlayTrack = (track: AudioTrack) => {
    audioPlayer.setPlaylist(tracks);
    audioPlayer.playTrack(track, serverUrl);
  };

  const cycleSpeed = () => {
    const speeds = [1.0, 1.25, 1.5, 1.75, 2.0];
    const currentIndex = speeds.indexOf(currentSpeed);
    const nextSpeed = speeds[(currentIndex + 1) % speeds.length];
    audioPlayer.setSpeed(nextSpeed);
    setCurrentSpeed(nextSpeed);
  };

  const formatTime = (millis: number) => {
    if (!millis || millis < 0) return '0:00';
    const totalSec = Math.floor(millis / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <View style={styles.container}>
      {/* 1. Sélecteur de Profils Audio */}
      <View style={styles.profileTabs}>
        {DEFAULT_PROFILES.map(prof => {
          const isSelected = selectedProfile.id === prof.id;
          const Icon = prof.icon === 'music' ? Music : Headphones;
          return (
            <TouchableOpacity
              key={prof.id}
              style={[styles.profileTab, isSelected && styles.profileTabActive]}
              onPress={() => handleSelectProfile(prof)}
              activeOpacity={0.8}
            >
              <Icon size={16} color={isSelected ? '#f8fafc' : '#94a3b8'} style={{ marginRight: 6 }} />
              <Text style={[styles.profileTabText, isSelected && styles.profileTabTextActive]}>
                {prof.name} ({prof.speed}x)
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Description du profil actif */}
      <View style={styles.profileInfoBanner}>
        <View style={styles.profileBadgeRow}>
          <Text style={styles.profileDescText}>{selectedProfile.description}</Text>
          {selectedProfile.shuffle && (
            <View style={styles.shuffleBadge}>
              <Shuffle size={12} color="#a855f7" style={{ marginRight: 4 }} />
              <Text style={styles.shuffleBadgeText}>Aléatoire actif</Text>
            </View>
          )}
        </View>
      </View>

      {/* 2. Mini-Lecteur Audio Actif */}
      {currentTrack ? (
        <View style={styles.playerCard}>
          <Text style={styles.nowPlayingTitle} numberOfLines={1}>{currentTrack.name}</Text>

          {/* Barre de progression */}
          <View style={styles.progressContainer}>
            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${durationMillis > 0 ? (positionMillis / durationMillis) * 100 : 0}%` }
                ]}
              />
            </View>
            <View style={styles.timeRow}>
              <Text style={styles.timeText}>{formatTime(positionMillis)}</Text>
              <Text style={styles.timeText}>{formatTime(durationMillis)}</Text>
            </View>
          </View>

          {/* Boutons de contrôle */}
          <View style={styles.controlsRow}>
            {/* Vitesse réglable */}
            <TouchableOpacity style={styles.speedButton} onPress={cycleSpeed}>
              <Text style={styles.speedButtonText}>{currentSpeed}x</Text>
            </TouchableOpacity>

            {/* Recul 15s */}
            <TouchableOpacity style={styles.skipButton} onPress={() => audioPlayer.skipBackward(15)}>
              <RotateCcw size={20} color="#cbd5e1" />
              <Text style={styles.skipText}>-15</Text>
            </TouchableOpacity>

            {/* Lecture / Pause */}
            <TouchableOpacity style={styles.playPauseButton} onPress={() => audioPlayer.togglePlayPause()}>
              {isPlaying ? (
                <Pause size={24} color="#ffffff" />
              ) : (
                <Play size={24} color="#ffffff" style={{ marginLeft: 3 }} />
              )}
            </TouchableOpacity>

            {/* Avance 15s */}
            <TouchableOpacity style={styles.skipButton} onPress={() => audioPlayer.skipForward(15)}>
              <RotateCw size={20} color="#cbd5e1" />
              <Text style={styles.skipText}>+15</Text>
            </TouchableOpacity>

            {/* Bouton Shuffle */}
            <View style={styles.shuffleIndicator}>
              <Shuffle size={18} color={selectedProfile.shuffle ? '#a855f7' : '#64748b'} />
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.noTrackCard}>
          <Volume2 size={24} color="#64748b" style={{ marginBottom: 6 }} />
          <Text style={styles.noTrackText}>Sélectionnez une piste ci-dessous pour démarrer</Text>
        </View>
      )}

      {/* 3. Liste des Pistes avec Persistance Individuelle de Progression */}
      <View style={styles.listHeaderRow}>
        <Text style={styles.listTitle}>
          Pistes ({tracks.length}) — {selectedProfile.name}
        </Text>
      </View>

      <FlatList
        data={tracks}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.trackList}
        renderItem={({ item }) => {
          const isSelected = currentTrack?.id === item.id;
          const progress = progressMap[item.id];
          const hasProgress = progress && progress.positionMillis > 0;

          return (
            <TouchableOpacity
              style={[styles.trackItem, isSelected && styles.trackItemActive]}
              onPress={() => handlePlayTrack(item)}
              activeOpacity={0.7}
            >
              <View style={styles.trackLeft}>
                {isSelected && isPlaying ? (
                  <Pause size={18} color="#6366f1" style={{ marginRight: 10 }} />
                ) : (
                  <Play size={18} color={isSelected ? '#6366f1' : '#94a3b8'} style={{ marginRight: 10 }} />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.trackName, isSelected && styles.trackNameActive]} numberOfLines={1}>
                    {item.name}
                  </Text>

                  {/* Indicateur de reprise persistant */}
                  {hasProgress && (
                    <View style={styles.progressInfoRow}>
                      <Clock size={11} color="#10b981" style={{ marginRight: 4 }} />
                      <Text style={styles.progressText}>
                        Reprise à {formatTime(progress.positionMillis)} ({progress.percentage}%)
                      </Text>
                      {progress.completed && (
                        <CheckCircle2 size={12} color="#10b981" style={{ marginLeft: 6 }} />
                      )}
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a'
  },
  profileTabs: {
    flexDirection: 'row',
    padding: 10,
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155'
  },
  profileTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    marginHorizontal: 4
  },
  profileTabActive: {
    backgroundColor: '#4338ca'
  },
  profileTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a3b8'
  },
  profileTabTextActive: {
    color: '#ffffff'
  },
  profileInfoBanner: {
    backgroundColor: '#1e1b4b',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#312e81'
  },
  profileBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  profileDescText: {
    fontSize: 12,
    color: '#c7d2fe',
    flex: 1
  },
  shuffleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#581c87',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginLeft: 8
  },
  shuffleBadgeText: {
    fontSize: 11,
    color: '#f3e8ff',
    fontWeight: '600'
  },
  playerCard: {
    backgroundColor: '#1e293b',
    margin: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155'
  },
  nowPlayingTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 10
  },
  progressContainer: {
    marginVertical: 4
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#334155',
    borderRadius: 3,
    overflow: 'hidden'
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#6366f1',
    borderRadius: 3
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4
  },
  timeText: {
    fontSize: 11,
    color: '#94a3b8'
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 10
  },
  speedButton: {
    backgroundColor: '#312e81',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  speedButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#a5b4fc'
  },
  skipButton: {
    alignItems: 'center'
  },
  skipText: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2
  },
  playPauseButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center'
  },
  shuffleIndicator: {
    padding: 6
  },
  noTrackCard: {
    backgroundColor: '#1e293b',
    margin: 12,
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155'
  },
  noTrackText: {
    fontSize: 13,
    color: '#94a3b8'
  },
  listHeaderRow: {
    paddingHorizontal: 16,
    paddingVertical: 8
  },
  listTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#cbd5e1',
    textTransform: 'uppercase'
  },
  trackList: {
    paddingBottom: 24
  },
  trackItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b'
  },
  trackItemActive: {
    backgroundColor: '#1e1b4b'
  },
  trackLeft: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  trackName: {
    fontSize: 14,
    color: '#e2e8f0',
    fontWeight: '500'
  },
  trackNameActive: {
    color: '#818cf8',
    fontWeight: '700'
  },
  progressInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3
  },
  progressText: {
    fontSize: 11,
    color: '#10b981',
    fontWeight: '500'
  }
});

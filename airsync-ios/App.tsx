import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, SafeAreaView, StatusBar, ActivityIndicator, Alert } from 'react-native';
import { Radio, FileText, Headphones, ChevronLeft } from 'lucide-react-native';
import { syncEngine, SyncLogEntry } from './src/services/syncEngine';
import { obsidianParser } from './src/services/obsidianParser';
import { SyncDashboard } from './src/components/SyncDashboard';
import { VaultExplorer } from './src/components/VaultExplorer';
import { ObsidianReader } from './src/components/ObsidianReader';
import { MultiProfilePlayer } from './src/components/MultiProfilePlayer';
import { VaultTreeItem, AudioTrack, ParsedNote, SyncHostStatus, IntegrityVerificationResult } from './src/types';

export default function App() {
  const [activeTab, setActiveTab] = useState<'sync' | 'obsidian' | 'player'>('sync');

  // État de synchronisation
  const [isNearby, setIsNearby] = useState(false);
  const [hostStatus, setHostStatus] = useState<SyncHostStatus | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([]);
  const [serverUrl, setServerUrl] = useState(syncEngine.getServerUrl());

  // État du coffre Obsidian
  const [vaultTree, setVaultTree] = useState<VaultTreeItem[]>([]);
  const [activeNote, setActiveNote] = useState<{
    note: ParsedNote;
    filename: string;
    path: string;
    verification?: IntegrityVerificationResult;
  } | null>(null);
  const [loadingNote, setLoadingNote] = useState(false);

  // État multimédia
  const [audioTracks, setAudioTracks] = useState<AudioTrack[]>([]);

  useEffect(() => {
    initApp();

    const unsubscribe = syncEngine.addListener(state => {
      setIsNearby(state.isNearby);
      setHostStatus(state.hostStatus);
      setSyncLogs(state.logs);
    });

    return unsubscribe;
  }, []);

  const initApp = async () => {
    await syncEngine.init();
    setServerUrl(syncEngine.getServerUrl());
    loadVaultData();
    loadAudioData('podcasts');
  };

  const loadVaultData = async () => {
    const tree = await syncEngine.fetchVaultTree();
    setVaultTree(tree);
  };

  const loadAudioData = async (type: 'podcasts' | 'music') => {
    const tracks = await syncEngine.fetchMediaList(type);
    setAudioTracks(tracks);
  };

  // Ouverture d'une note
  const handleSelectNote = async (filePath: string, filename: string) => {
    setLoadingNote(true);
    try {
      const { content, verification } = await syncEngine.fetchNoteContent(filePath);
      const parsed = obsidianParser.parseNote(content, filename);
      setActiveNote({
        note: parsed,
        filename,
        path: filePath,
        verification
      });
    } catch (err) {
      console.warn('Erreur ouverture note:', err);
    } finally {
      setLoadingNote(false);
    }
  };

  // Clic sur un [[Wikilink]] -> résolution et navigation automatique
  const handleWikilinkPress = async (targetName: string) => {
    // Chercher le fichier correspondant dans le vault
    const cleanTarget = targetName.toLowerCase().replace(/\.(md|txt)$/i, '');
    let matchedPath: string | null = null;
    let matchedFilename: string = targetName;

    const findMatch = (items: VaultTreeItem[]) => {
      for (const it of items) {
        if (it.type === 'file') {
          const itemClean = it.name.toLowerCase().replace(/\.(md|txt)$/i, '');
          if (itemClean === cleanTarget) {
            matchedPath = it.path;
            matchedFilename = it.name;
            return;
          }
        }
        if (it.children) findMatch(it.children);
      }
    };
    findMatch(vaultTree);

    if (matchedPath) {
      await handleSelectNote(matchedPath, matchedFilename);
    } else {
      // Si la note n'a pas encore de chemin relatif complet, essayer directement à la racine
      await handleSelectNote(`${targetName}.md`, `${targetName}.md`);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Barre supérieure avec indicateur Réseau local */}
      <View style={styles.topNavbar}>
        {activeTab === 'obsidian' && activeNote ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Revenir au coffre de notes"
            style={styles.backButton}
            onPress={() => setActiveNote(null)}
            activeOpacity={0.7}
          >
            <ChevronLeft size={22} color="#f8fafc" />
            <Text style={styles.backButtonText}>Coffre</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.brandContainer}>
            <Text style={styles.brandTitle}>SyncVault</Text>
            <Text style={styles.brandSub}>Synchronisation locale</Text>
          </View>
        )}

        <View style={[styles.p2pBadge, isNearby ? styles.p2pBadgeNearby : styles.p2pBadgeOffline]}>
          <View style={[styles.dot, isNearby ? styles.dotNearby : styles.dotOffline]} />
          <Text style={styles.p2pBadgeText}>
            {isNearby ? 'Réseau local' : 'Hors ligne'}
          </Text>
        </View>
      </View>

      {/* Contenu principal selon l'onglet actif */}
      <View style={styles.content}>
        {activeTab === 'sync' && (
          <SyncDashboard
            isNearby={isNearby}
            hostStatus={hostStatus}
            serverUrl={serverUrl}
            logs={syncLogs}
            onUpdateServerUrl={async url => {
              try {
                await syncEngine.setServerUrl(url);
                setServerUrl(syncEngine.getServerUrl());
                setActiveNote(null);
                await Promise.all([loadVaultData(), loadAudioData('podcasts')]);
              } catch (error) {
                Alert.alert('Adresse du serveur', error instanceof Error ? error.message : 'Adresse indisponible.');
              }
            }}
            onRefreshProximity={async () => {
              await syncEngine.checkProximity();
              await loadVaultData();
            }}
          />
        )}

        {activeTab === 'obsidian' && (
          loadingNote ? (
            <View style={styles.centerLoading}>
              <ActivityIndicator size="large" color="#6366f1" />
              <Text style={styles.loadingText}>Vérification et ouverture de la note…</Text>
            </View>
          ) : activeNote ? (
            <ObsidianReader
              note={activeNote.note}
              filename={activeNote.filename}
              verification={activeNote.verification}
              onWikilinkPress={handleWikilinkPress}
              onClose={() => setActiveNote(null)}
            />
          ) : (
            <VaultExplorer
              tree={vaultTree}
              onSelectFile={handleSelectNote}
            />
          )
        )}

        {activeTab === 'player' && (
          <MultiProfilePlayer
            tracks={audioTracks}
            serverUrl={serverUrl}
            onRefreshTracks={type => loadAudioData(type)}
          />
        )}
      </View>

      {/* Barre de navigation inférieure */}
      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={[styles.navTab, activeTab === 'sync' && styles.navTabActive]}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'sync' }}
          onPress={() => setActiveTab('sync')}
        >
          <Radio size={22} color={activeTab === 'sync' ? '#6366f1' : '#64748b'} />
          <Text style={[styles.navText, activeTab === 'sync' && styles.navTextActive]}>
            AirSync
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navTab, activeTab === 'obsidian' && styles.navTabActive]}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'obsidian' }}
          onPress={() => setActiveTab('obsidian')}
        >
          <FileText size={22} color={activeTab === 'obsidian' ? '#6366f1' : '#64748b'} />
          <Text style={[styles.navText, activeTab === 'obsidian' && styles.navTextActive]}>
            Obsidian
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navTab, activeTab === 'player' && styles.navTabActive]}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'player' }}
          onPress={() => setActiveTab('player')}
        >
          <Headphones size={22} color={activeTab === 'player' ? '#6366f1' : '#64748b'} />
          <Text style={[styles.navText, activeTab === 'player' && styles.navTextActive]}>
            Lecteur
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0f172a'
  },
  topNavbar: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b'
  },
  brandContainer: {
    flexDirection: 'column'
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#f8fafc'
  },
  brandSub: {
    fontSize: 10,
    color: '#94a3b8'
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#f8fafc',
    marginLeft: 2
  },
  p2pBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12
  },
  p2pBadgeNearby: {
    backgroundColor: '#064e3b'
  },
  p2pBadgeOffline: {
    backgroundColor: '#1e293b'
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 6
  },
  dotNearby: {
    backgroundColor: '#10b981'
  },
  dotOffline: {
    backgroundColor: '#94a3b8'
  },
  p2pBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f8fafc'
  },
  content: {
    flex: 1,
    backgroundColor: '#0f172a'
  },
  centerLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 10
  },
  bottomNav: {
    height: 60,
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderTopWidth: 1,
    borderTopColor: '#1e293b'
  },
  navTab: {
    minHeight: 44,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  navTabActive: {
    borderTopWidth: 2,
    borderTopColor: '#6366f1'
  },
  navText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 3
  },
  navTextActive: {
    color: '#6366f1'
  }
});

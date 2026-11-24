import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, FlatList } from 'react-native';
import { Wifi, Radio, ShieldCheck, RefreshCw, Share2, Laptop, AlertCircle } from 'lucide-react-native';
import { SyncHostStatus } from '../types';
import { SyncLogEntry } from '../services/syncEngine';

interface SyncDashboardProps {
  isNearby: boolean;
  hostStatus: SyncHostStatus | null;
  serverUrl: string;
  logs: SyncLogEntry[];
  onUpdateServerUrl: (newUrl: string) => void;
  onRefreshProximity: () => void;
}

export const SyncDashboard: React.FC<SyncDashboardProps> = ({
  isNearby,
  hostStatus,
  serverUrl,
  logs,
  onUpdateServerUrl,
  onRefreshProximity
}) => {
  const [editingUrl, setEditingUrl] = useState(serverUrl);
  const [isEditing, setIsEditing] = useState(false);

  const handleSaveUrl = () => {
    onUpdateServerUrl(editingUrl);
    setIsEditing(false);
  };

  return (
    <View style={styles.container}>
      {/* 1. Carte de Proximité / réseau local */}
      <View style={[styles.statusCard, isNearby ? styles.statusNearby : styles.statusOffline]}>
        <View style={styles.statusHeader}>
          {isNearby ? (
            <Radio size={24} color="#10b981" style={{ marginRight: 10 }} />
          ) : (
            <Wifi size={24} color="#f59e0b" style={{ marginRight: 10 }} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              {isNearby ? '🟢 Proximité Détectée (Mode réseau local)' : '🟠 En attente de connexion directe'}
            </Text>
            <Text style={styles.statusSubtitle}>
              {isNearby
                ? `Priorité maximale active : liaison locale directe avec ${hostStatus?.deviceName || 'PC'}`
                : 'Placez votre iPhone à côté de votre PC Windows pour activer la transmission directe'}
            </Text>
          </View>
          <TouchableOpacity onPress={onRefreshProximity} style={styles.refreshButton}>
            <RefreshCw size={18} color="#f8fafc" />
          </TouchableOpacity>
        </View>

        {/* Détails techniques */}
        {hostStatus && (
          <View style={styles.detailsBox}>
            <View style={styles.detailRow}>
              <Laptop size={14} color="#94a3b8" style={{ marginRight: 6 }} />
              <Text style={styles.detailLabel}>Machine Windows :</Text>
              <Text style={styles.detailValue}>{hostStatus.deviceName}</Text>
            </View>
            <View style={styles.detailRow}>
              <Radio size={14} color="#94a3b8" style={{ marginRight: 6 }} />
              <Text style={styles.detailLabel}>Adresse IP locale :</Text>
              <Text style={styles.detailValue}>{hostStatus.ip}:{hostStatus.port}</Text>
            </View>
            <View style={styles.detailRow}>
              <ShieldCheck size={14} color="#10b981" style={{ marginRight: 6 }} />
              <Text style={styles.detailLabel}>Contrôle d'intégrité :</Text>
              <Text style={[styles.detailValue, { color: '#10b981' }]}>SHA-256 Bit-à-Bit</Text>
            </View>
          </View>
        )}
      </View>

      {/* 2. Configuration du Serveur Windows */}
      <View style={styles.configCard}>
        <Text style={styles.configTitle}>Adresse du Compagnon Windows AirSync</Text>
        {isEditing ? (
          <View style={styles.editRow}>
            <TextInput
              style={styles.urlInput}
              value={editingUrl}
              onChangeText={setEditingUrl}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://192.168.1.xxx:8765"
              placeholderTextColor="#64748b"
            />
            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveUrl}>
              <Text style={styles.saveBtnText}>Valider</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.urlRow} onPress={() => { setEditingUrl(serverUrl); setIsEditing(true); }}>
            <Text style={styles.urlText}>{serverUrl}</Text>
            <Text style={styles.editHint}>Modifier</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* 3. Journal des Contrôles d'Intégrité SHA-256 */}
      <View style={styles.logsSection}>
        <View style={styles.logsHeaderRow}>
          <ShieldCheck size={18} color="#6366f1" style={{ marginRight: 8 }} />
          <Text style={styles.logsTitle}>Vérifications d'intégrité en temps réel ({logs.length})</Text>
        </View>

        <FlatList
          data={logs}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.logsList}
          renderItem={({ item }) => {
            const isVerified = item.status === 'verified';
            return (
              <View style={styles.logItem}>
                <View style={styles.logLeft}>
                  {isVerified ? (
                    <ShieldCheck size={16} color="#10b981" style={{ marginRight: 8 }} />
                  ) : (
                    <AlertCircle size={16} color="#ef4444" style={{ marginRight: 8 }} />
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.logFilename} numberOfLines={1}>{item.filename}</Text>
                    <Text style={styles.logHash}>
                      SHA-256: {item.sha256 ? item.sha256.substring(0, 16) + '...' : 'en cours'}
                    </Text>
                  </View>
                </View>
                <View style={[styles.logBadge, isVerified ? styles.logBadgeOk : styles.logBadgeWarn]}>
                  <Text style={[styles.logBadgeText, isVerified ? styles.logBadgeTextOk : styles.logBadgeTextWarn]}>
                    {isVerified ? 'CONFORME' : 'ERREUR'}
                  </Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyLogs}>
              <Text style={styles.emptyLogsText}>Les contrôles d'intégrité SHA-256 s'afficheront ici lors des transferts</Text>
            </View>
          }
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    padding: 14
  },
  statusCard: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1
  },
  statusNearby: {
    backgroundColor: '#064e3b',
    borderColor: '#059669'
  },
  statusOffline: {
    backgroundColor: '#1e293b',
    borderColor: '#334155'
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  statusTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f8fafc'
  },
  statusSubtitle: {
    fontSize: 12,
    color: '#cbd5e1',
    marginTop: 2
  },
  refreshButton: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.1)'
  },
  detailsBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    gap: 4
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  detailLabel: {
    fontSize: 12,
    color: '#94a3b8',
    marginRight: 6
  },
  detailValue: {
    fontSize: 12,
    color: '#f8fafc',
    fontWeight: '600'
  },
  configCard: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#334155'
  },
  configTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a3b8',
    marginBottom: 8
  },
  urlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0f172a',
    borderRadius: 8,
    padding: 10
  },
  urlText: {
    fontSize: 13,
    color: '#60a5fa',
    fontFamily: 'Courier'
  },
  editHint: {
    fontSize: 12,
    color: '#818cf8',
    fontWeight: '600'
  },
  editRow: {
    flexDirection: 'row',
    gap: 8
  },
  urlInput: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 40,
    color: '#f8fafc',
    fontSize: 13,
    fontFamily: 'Courier'
  },
  saveBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center'
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600'
  },
  logsSection: {
    flex: 1
  },
  logsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8
  },
  logsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#cbd5e1',
    textTransform: 'uppercase'
  },
  logsList: {
    paddingBottom: 24
  },
  logItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e293b',
    borderRadius: 8,
    padding: 10,
    marginBottom: 6
  },
  logLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8
  },
  logFilename: {
    fontSize: 13,
    fontWeight: '500',
    color: '#f1f5f9'
  },
  logHash: {
    fontSize: 11,
    color: '#64748b',
    fontFamily: 'Courier',
    marginTop: 2
  },
  logBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  logBadgeOk: {
    backgroundColor: '#064e3b'
  },
  logBadgeWarn: {
    backgroundColor: '#7f1d1d'
  },
  logBadgeText: {
    fontSize: 10,
    fontWeight: '700'
  },
  logBadgeTextOk: {
    color: '#34d399'
  },
  logBadgeTextWarn: {
    color: '#f87171'
  },
  emptyLogs: {
    padding: 24,
    alignItems: 'center'
  },
  emptyLogsText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center'
  }
});

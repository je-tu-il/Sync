import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { FileText, Link, Tag, ShieldCheck, CheckSquare, Square, AlertCircle, Info, Lightbulb, AlertTriangle } from 'lucide-react-native';
import { ParsedNote, IntegrityVerificationResult } from '../types';

interface ObsidianReaderProps {
  note: ParsedNote;
  filename: string;
  verification?: IntegrityVerificationResult;
  onWikilinkPress: (targetNoteName: string) => void;
  onClose?: () => void;
}

export const ObsidianReader: React.FC<ObsidianReaderProps> = ({
  note,
  filename,
  verification,
  onWikilinkPress,
  onClose
}) => {
  // Rendu intelligent des paragraphes avec callouts et wikilinks
  const renderContent = () => {
    const lines = note.contentWithoutFrontmatter.split(/\r?\n/);
    const elements: React.ReactNode[] = [];
    let inCodeBlock = false;
    let codeBlockContent: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Blocs de code ```
      if (line.trim().startsWith('```')) {
        if (inCodeBlock) {
          elements.push(
            <View key={`code-${i}`} style={styles.codeBlock}>
              <Text style={styles.codeText}>{codeBlockContent.join('\n')}</Text>
            </View>
          );
          codeBlockContent = [];
          inCodeBlock = false;
        } else {
          inCodeBlock = true;
        }
        continue;
      }

      if (inCodeBlock) {
        codeBlockContent.push(line);
        continue;
      }

      // Titres H1, H2, H3
      if (line.startsWith('# ')) {
        elements.push(<Text key={i} style={styles.h1}>{line.replace(/^#\s+/, '')}</Text>);
        continue;
      }
      if (line.startsWith('## ')) {
        elements.push(<Text key={i} style={styles.h2}>{line.replace(/^##\s+/, '')}</Text>);
        continue;
      }
      if (line.startsWith('### ')) {
        elements.push(<Text key={i} style={styles.h3}>{line.replace(/^###\s+/, '')}</Text>);
        continue;
      }

      // Checklists Obsidian : - [ ] ou - [x]
      if (/^[-*]\s+\[( |x)\]/i.test(line)) {
        const isDone = /\[x\]/i.test(line);
        const taskText = line.replace(/^[-*]\s+\[( |x)\]\s+/i, '');
        elements.push(
          <View key={i} style={styles.taskItem}>
            {isDone ? (
              <CheckSquare size={18} color="#10b981" style={styles.taskIcon} />
            ) : (
              <Square size={18} color="#94a3b8" style={styles.taskIcon} />
            )}
            <Text style={[styles.taskText, isDone && styles.taskDone]}>{taskText}</Text>
          </View>
        );
        continue;
      }

      // Callouts Obsidian : > [!NOTE], > [!TIP], > [!WARNING], > [!DANGER]
      const calloutMatch = line.match(/^>\s*\[!([a-zA-Z]+)\]\s*(.*)$/);
      if (calloutMatch) {
        const type = calloutMatch[1].toUpperCase();
        const title = calloutMatch[2] || type;
        const calloutLines: string[] = [];

        // Collecter les lignes suivantes du callout
        while (i + 1 < lines.length && lines[i + 1].startsWith('>')) {
          i++;
          calloutLines.push(lines[i].replace(/^>\s*/, ''));
        }

        let badgeColor = '#3b82f6';
        let IconComponent = Info;
        if (type === 'TIP' || type === 'SUCCESS') {
          badgeColor = '#10b981';
          IconComponent = Lightbulb;
        } else if (type === 'WARNING' || type === 'CAUTION') {
          badgeColor = '#f59e0b';
          IconComponent = AlertTriangle;
        } else if (type === 'DANGER' || type === 'ERROR') {
          badgeColor = '#ef4444';
          IconComponent = AlertCircle;
        }

        elements.push(
          <View key={i} style={[styles.calloutCard, { borderLeftColor: badgeColor }]}>
            <View style={styles.calloutHeader}>
              <IconComponent size={16} color={badgeColor} style={{ marginRight: 6 }} />
              <Text style={[styles.calloutTitle, { color: badgeColor }]}>{title}</Text>
            </View>
            {calloutLines.length > 0 && (
              <Text style={styles.calloutBody}>{calloutLines.join('\n')}</Text>
            )}
          </View>
        );
        continue;
      }

      // Ligne vide
      if (!line.trim()) {
        elements.push(<View key={i} style={styles.emptyLine} />);
        continue;
      }

      // Paragraphe standard avec Wikilinks interactifs
      elements.push(
        <Text key={i} style={styles.paragraph}>
          {this.renderLineWithWikilinks(line, i)}
        </Text>
      );
    }

    return elements;
  };

  // Transformation des [[Wikilinks]] en composants cliquables
  private renderLineWithWikilinks(line: string, lineKey: number): React.ReactNode {
    const parts: React.ReactNode[] = [];
    const wikilinkRegex = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
    let lastIndex = 0;
    let match;

    while ((match = wikilinkRegex.exec(line)) !== null) {
      const matchStart = match.index;
      const targetNote = match[1].trim();
      const displayText = match[2]?.trim() || targetNote;

      if (matchStart > lastIndex) {
        parts.push(line.substring(lastIndex, matchStart));
      }

      parts.push(
        <Text
          key={`wl-${lineKey}-${matchStart}`}
          style={styles.wikilinkText}
          onPress={() => onWikilinkPress(targetNote)}
        >
          {`[[${displayText}]]`}
        </Text>
      );

      lastIndex = matchStart + match[0].length;
    }

    if (lastIndex < line.length) {
      parts.push(line.substring(lastIndex));
    }

    return parts.length > 0 ? parts : line;
  }

  render() {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {/* En-tête de la note */}
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <FileText size={24} color="#6366f1" style={{ marginRight: 8 }} />
            <Text style={styles.title}>{note.title}</Text>
          </View>
          <Text style={styles.filenameText}>{filename}</Text>
        </View>

        {/* Métadonnées & Frontmatter YAML */}
        {(note.tags.length > 0 || note.frontmatter.date) && (
          <View style={styles.metadataCard}>
            {note.frontmatter.date && (
              <Text style={styles.dateText}>📅 {note.frontmatter.date}</Text>
            )}
            {note.tags.length > 0 && (
              <View style={styles.tagsContainer}>
                {note.tags.map(tag => (
                  <View key={tag} style={styles.tagBadge}>
                    <Tag size={12} color="#818cf8" style={{ marginRight: 4 }} />
                    <Text style={styles.tagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Wikilinks détectés dans la note */}
        {note.wikilinks.length > 0 && (
          <View style={styles.wikilinksBox}>
            <View style={styles.wikilinksBoxHeader}>
              <Link size={14} color="#a855f7" style={{ marginRight: 6 }} />
              <Text style={styles.wikilinksBoxTitle}>Connexions Obsidian ({note.wikilinks.length})</Text>
            </View>
            <View style={styles.wikilinksPills}>
              {note.wikilinks.map(wl => (
                <TouchableOpacity
                  key={wl}
                  style={styles.wikilinkPill}
                  onPress={() => onWikilinkPress(wl)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.wikilinkPillText}>{wl}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Corps du document */}
        <View style={styles.body}>{renderContent()}</View>

        {/* Badge d'intégrité SHA-256 */}
        {verification && (
          <View style={[styles.integrityBadge, verification.verified ? styles.integrityOk : styles.integrityWarn]}>
            <ShieldCheck size={16} color={verification.verified ? '#10b981' : '#ef4444'} style={{ marginRight: 6 }} />
            <Text style={styles.integrityText}>
              {verification.verified
                ? `Vérification cryptographique SHA-256 conforme bit-à-bit (${verification.serverHash.substring(0, 12)}...)`
                : 'Attention : le hash local diffère du serveur'}
            </Text>
          </View>
        )}
      </ScrollView>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a'
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40
  },
  header: {
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b'
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#f8fafc',
    flex: 1
  },
  filenameText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4
  },
  metadataCard: {
    backgroundColor: '#1e293b',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14
  },
  dateText: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 6
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#312e81',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  tagText: {
    fontSize: 12,
    color: '#c7d2fe',
    fontWeight: '500'
  },
  wikilinksBox: {
    backgroundColor: '#1e1b4b',
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#4338ca'
  },
  wikilinksBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8
  },
  wikilinksBoxTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#c084fc'
  },
  wikilinksPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  wikilinkPill: {
    backgroundColor: '#581c87',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12
  },
  wikilinkPillText: {
    fontSize: 12,
    color: '#f3e8ff',
    fontWeight: '500'
  },
  body: {
    marginTop: 8
  },
  h1: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f1f5f9',
    marginTop: 18,
    marginBottom: 8
  },
  h2: {
    fontSize: 17,
    fontWeight: '600',
    color: '#e2e8f0',
    marginTop: 14,
    marginBottom: 6
  },
  h3: {
    fontSize: 15,
    fontWeight: '600',
    color: '#cbd5e1',
    marginTop: 10,
    marginBottom: 4
  },
  paragraph: {
    fontSize: 14,
    lineHeight: 22,
    color: '#cbd5e1',
    marginBottom: 8
  },
  wikilinkText: {
    color: '#a855f7',
    fontWeight: '600',
    textDecorationLine: 'underline'
  },
  emptyLine: {
    height: 10
  },
  codeBlock: {
    backgroundColor: '#020617',
    borderRadius: 8,
    padding: 12,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: '#334155'
  },
  codeText: {
    fontFamily: 'Courier',
    fontSize: 13,
    color: '#38bdf8'
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4
  },
  taskIcon: {
    marginRight: 8
  },
  taskText: {
    fontSize: 14,
    color: '#e2e8f0'
  },
  taskDone: {
    textDecorationLine: 'line-through',
    color: '#64748b'
  },
  calloutCard: {
    backgroundColor: '#1e293b',
    borderLeftWidth: 4,
    borderRadius: 6,
    padding: 10,
    marginVertical: 8
  },
  calloutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4
  },
  calloutTitle: {
    fontSize: 13,
    fontWeight: '700'
  },
  calloutBody: {
    fontSize: 13,
    color: '#cbd5e1',
    lineHeight: 18
  },
  integrityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    marginTop: 24
  },
  integrityOk: {
    backgroundColor: '#064e3b'
  },
  integrityWarn: {
    backgroundColor: '#7f1d1d'
  },
  integrityText: {
    fontSize: 12,
    color: '#e2e8f0',
    flex: 1
  }
});

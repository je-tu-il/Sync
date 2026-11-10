import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput } from 'react-native';
import { Folder, FileText, Search, ChevronRight, ChevronDown } from 'lucide-react-native';
import { VaultTreeItem } from '../types';

interface VaultExplorerProps {
  tree: VaultTreeItem[];
  onSelectFile: (filePath: string, filename: string) => void;
}

export const VaultExplorer: React.FC<VaultExplorerProps> = ({ tree, onSelectFile }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});

  const toggleFolder = (folderPath: string) => {
    setExpandedFolders(prev => ({
      ...prev,
      [folderPath]: !prev[folderPath]
    }));
  };

  // Filtrer les fichiers si une recherche est saisie
  const filterTree = (items: VaultTreeItem[]): VaultTreeItem[] => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase();

    const flatMatches: VaultTreeItem[] = [];
    const traverse = (list: VaultTreeItem[]) => {
      for (const item of list) {
        if (item.type === 'file' && item.name.toLowerCase().includes(q)) {
          flatMatches.push(item);
        }
        if (item.children) {
          traverse(item.children);
        }
      }
    };
    traverse(items);
    return flatMatches;
  };

  const renderItem = (item: VaultTreeItem, depth: number = 0) => {
    const isExpanded = !!expandedFolders[item.path];

    if (item.type === 'directory') {
      return (
        <View key={item.path}>
          <TouchableOpacity
            style={[styles.itemRow, { paddingLeft: 12 + depth * 16 }]}
            onPress={() => toggleFolder(item.path)}
            activeOpacity={0.7}
          >
            {isExpanded ? (
              <ChevronDown size={16} color="#94a3b8" style={{ marginRight: 6 }} />
            ) : (
              <ChevronRight size={16} color="#94a3b8" style={{ marginRight: 6 }} />
            )}
            <Folder size={18} color="#eab308" style={{ marginRight: 8 }} />
            <Text style={styles.folderName}>{item.name}</Text>
          </TouchableOpacity>
          {isExpanded && item.children && (
            <View>
              {item.children.map(child => renderItem(child, depth + 1))}
            </View>
          )}
        </View>
      );
    }

    // Fichier Markdown
    return (
      <TouchableOpacity
        key={item.path}
        style={[styles.itemRow, { paddingLeft: 24 + depth * 16 }]}
        onPress={() => onSelectFile(item.path, item.name)}
        activeOpacity={0.7}
      >
        <FileText size={16} color="#6366f1" style={{ marginRight: 8 }} />
        <Text style={styles.fileName}>{item.name}</Text>
      </TouchableOpacity>
    );
  };

  const displayedItems = filterTree(tree);

  return (
    <View style={styles.container}>
      {/* Barre de recherche rapide */}
      <View style={styles.searchBar}>
        <Search size={18} color="#94a3b8" style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher une note Obsidian..."
          placeholderTextColor="#64748b"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Arborescence des fichiers */}
      <FlatList
        data={displayedItems}
        keyExtractor={item => item.path}
        renderItem={({ item }) => renderItem(item)}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Aucune note trouvée</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a'
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 8,
    margin: 12,
    paddingHorizontal: 12,
    height: 42
  },
  searchInput: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 14
  },
  listContainer: {
    paddingBottom: 24
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingRight: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b'
  },
  folderName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
    flex: 1
  },
  fileName: {
    fontSize: 14,
    color: '#cbd5e1',
    flex: 1
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center'
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14
  }
});

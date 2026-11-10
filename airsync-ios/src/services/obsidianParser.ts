import { ParsedNote, NoteFrontmatter } from '../types';

class ObsidianParser {
  // Extraire le frontmatter YAML et le corps de la note
  parseNote(rawMarkdown: string, filename: string): ParsedNote {
    let content = rawMarkdown || '';
    let frontmatter: NoteFrontmatter = {};

    // Détection du bloc YAML au début : ---\n...\n---
    const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
    const match = content.match(frontmatterRegex);

    if (match) {
      const yamlContent = match[1];
      content = content.replace(frontmatterRegex, '');
      frontmatter = this.parseSimpleYaml(yamlContent);
    }

    // Extraction des wikilinks : [[Nom de Note]] ou [[Nom de Note|Alias]]
    const wikilinks: string[] = [];
    const wikilinkRegex = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
    let wMatch;
    while ((wMatch = wikilinkRegex.exec(content)) !== null) {
      const target = wMatch[1].trim();
      if (!wikilinks.includes(target)) {
        wikilinks.push(target);
      }
    }

    // Extraction des tags : #nom-du-tag
    const tags: string[] = frontmatter.tags ? [...frontmatter.tags] : [];
    const tagRegex = /(?:^|\s)#([a-zA-Z0-9_\-\/]+)/g;
    let tMatch;
    while ((tMatch = tagRegex.exec(content)) !== null) {
      const tag = tMatch[1].trim();
      if (!tags.includes(tag)) {
        tags.push(tag);
      }
    }

    // Détermination du titre
    let title = frontmatter.title;
    if (!title) {
      // Chercher le premier # Titre
      const h1Match = content.match(/^#\s+(.+)$/m);
      if (h1Match) {
        title = h1Match[1].trim();
      } else {
        title = filename.replace(/\.(md|txt)$/i, '');
      }
    }

    return {
      raw: rawMarkdown,
      title,
      frontmatter,
      wikilinks,
      tags,
      contentWithoutFrontmatter: content
    };
  }

  // Parseur YAML minimaliste sécurisé sans dépendances externes
  private parseSimpleYaml(yamlStr: string): NoteFrontmatter {
    const result: NoteFrontmatter = {};
    const lines = yamlStr.split(/\r?\n/);

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      const colonIdx = trimmed.indexOf(':');
      if (colonIdx > 0) {
        const key = trimmed.substring(0, colonIdx).trim();
        let value = trimmed.substring(colonIdx + 1).trim();

        // Enlever les guillemets
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.substring(1, value.length - 1);
        }

        // Tableau inline : [tag1, tag2]
        if (value.startsWith('[') && value.endsWith(']')) {
          const items = value
            .substring(1, value.length - 1)
            .split(',')
            .map(s => s.trim().replace(/^["']|["']$/g, ''))
            .filter(Boolean);
          result[key] = items;
        } else {
          result[key] = value;
        }
      }
    }
    return result;
  }
}

export const obsidianParser = new ObsidianParser();

import { schoolOrigin } from './school';

/**
 * URL utilities for file handling.
 */

/**
 * Normalize IS Mendelu URLs - convert semicolons to ampersands.
 */
export function normalizeFileUrl(link: string): string {
  const normalized = link.replace(/;/g, '&').replace(/\?&/g, '?');

  if (link.startsWith('http')) {
    return normalized;
  } else if (link.startsWith('/')) {
    return `${schoolOrigin()}${link.replace(/;/g, '&')}`;
  } else {
    return `${schoolOrigin()}/auth/dok_server/${link.replace(/;/g, '&')}`;
  }
}

/**
 * Clean folder name by removing course code prefix.
 */
export function cleanFolderName(name: string, courseCode?: string): string {
  let cleaned = name;

  // Remove default "Folder/Subfolder" prefix if present
  if (cleaned.includes('/')) {
    cleaned = cleaned.split('/')[1]!; // safe: includes('/') guarantees a second segment
  }

  cleaned = cleaned.trim();

  // Remove course code prefix if present
  if (courseCode) {
    const codePrefix = courseCode.split(' ')[0]!; // safe: split always yields >=1 part
    if (cleaned.toLowerCase().startsWith(codePrefix.toLowerCase())) {
      cleaned = cleaned.substring(codePrefix.length).trim();
    }
  }

  return cleaned || name;
}

import { installSchool, schoolIdForHost } from '../utils/school';

// The content script's FIRST import (entrypoints/content.ts): the page's own
// host says which school's IS this is, before any module builds a URL from it.
// `location` is missing when WXT evaluates the entry in Node at build time to
// read its options; that is MENDELU, like any host reIS does not know.
installSchool(schoolIdForHost(typeof location === 'undefined' ? '' : location.hostname));

import { installSchool } from './school';

// The first import of every entry point that is MENDELU on purpose: the
// background (no IS page of its own), the phone apps (capacitor/), the dev
// webapp (dev/) and reIS for Claude (mcp/). MENDELU is also the default, so
// this changes nothing; it says so where the entry point is read.
installSchool('mendelu');

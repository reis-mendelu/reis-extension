import { installSchool, schoolIdFromParam } from '@/utils/school';

// The iframe runs at the extension's origin, so it cannot see the IS host: the
// content script names the school in `?school=` (injector/frameUrl.ts) and this
// installs it. No parameter is MENDELU.
//
// A spoofed `?school=` fails closed: the frame then trusts only that school's
// origin (utils/trustedOrigin.ts, api/proxy/trustedOrigin.ts), which is not the
// page it sits in, so it drops every message from its real parent.
installSchool(schoolIdFromParam(new URLSearchParams(location.search).get('school')));

// The extension iframe's entry (index.html; also the toolbar popup). The
// school is installed FIRST, before main.tsx evaluates anything that builds a
// URL from it. The phone and the dev webapp import main.tsx directly and
// install MENDELU themselves.
import './installSchoolFromUrl';
import './main';

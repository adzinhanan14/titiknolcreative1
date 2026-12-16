import { createContext, useContext } from 'react';

/** Disediakan oleh TnShell: smooth scroll, pengaturan gerak, dan fungsi scrollTo. */
export const TnContext = createContext({ reduce: false, soft: false, scrollTo: () => {}, smoother: { current: null } });
export const useTn = () => useContext(TnContext);

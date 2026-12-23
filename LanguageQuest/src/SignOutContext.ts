import { createContext } from 'react';

/** Signs out and returns to the login screen. Provided by App. */
export const SignOutContext = createContext<() => void>(() => {});

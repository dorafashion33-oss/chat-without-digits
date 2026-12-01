const MANAGED_KEY = "buzz:auth-persistence-managed";
const PERSISTENT_KEY = "buzz:stay-logged-in";
const BROWSER_SESSION_KEY = "buzz:browser-session-login";

const readLocal = (key: string) => {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const readSession = (key: string) => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

export function setAuthSessionPersistence(stayLoggedIn: boolean) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(MANAGED_KEY, "1");
    if (stayLoggedIn) {
      window.localStorage.setItem(PERSISTENT_KEY, "1");
      window.sessionStorage.removeItem(BROWSER_SESSION_KEY);
    } else {
      window.localStorage.removeItem(PERSISTENT_KEY);
      window.sessionStorage.setItem(BROWSER_SESSION_KEY, "1");
    }
  } catch (error) {
    console.warn("Could not save Buzz login preference.", error);
  }
}

export function hasAuthSessionPersistence() {
  return readLocal(PERSISTENT_KEY) === "1" || readSession(BROWSER_SESSION_KEY) === "1";
}

/** Preserve sessions created before the persistence choice existed, once only. */
export function canRestoreAuthSession() {
  if (readLocal(MANAGED_KEY) !== "1") {
    setAuthSessionPersistence(true);
    return true;
  }
  return hasAuthSessionPersistence();
}

/** Clear login choices after sign-out but retain the managed-session version marker. */
export function clearAuthSessionPersistence() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PERSISTENT_KEY);
    window.sessionStorage.removeItem(BROWSER_SESSION_KEY);
  } catch (error) {
    console.warn("Could not clear Buzz login preference.", error);
  }
}

export const authPersistenceKeys = {
  managed: MANAGED_KEY,
  persistent: PERSISTENT_KEY,
  browserSession: BROWSER_SESSION_KEY,
};
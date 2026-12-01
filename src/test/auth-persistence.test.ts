import { beforeEach, describe, expect, it } from "vitest";
import {
  authPersistenceKeys,
  canRestoreAuthSession,
  clearAuthSessionPersistence,
  hasAuthSessionPersistence,
  setAuthSessionPersistence,
} from "@/lib/authPersistence";
import { createPairingKeyPair, decryptPairingGrant, encryptPairingGrant } from "@/lib/pairingCrypto";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("Buzz login persistence", () => {
  it("keeps unchecked logins only for the current browser session", () => {
    setAuthSessionPersistence(false);
    expect(localStorage.getItem(authPersistenceKeys.persistent)).toBeNull();
    expect(sessionStorage.getItem(authPersistenceKeys.browserSession)).toBe("1");
    expect(canRestoreAuthSession()).toBe(true);

    sessionStorage.clear();
    expect(canRestoreAuthSession()).toBe(false);
  });

  it("keeps checked logins after the browser session ends", () => {
    setAuthSessionPersistence(true);
    sessionStorage.clear();

    expect(localStorage.getItem(authPersistenceKeys.persistent)).toBe("1");
    expect(canRestoreAuthSession()).toBe(true);
  });

  it("requires signing in again after a manual logout", () => {
    setAuthSessionPersistence(true);
    clearAuthSessionPersistence();

    expect(localStorage.getItem(authPersistenceKeys.managed)).toBe("1");
    expect(hasAuthSessionPersistence()).toBe(false);
    expect(canRestoreAuthSession()).toBe(false);
  });
});

describe("Buzz QR pairing encryption", () => {
  it("keeps session tokens unreadable on Realtime and decrypts for the matching desktop", async () => {
    const recipient = await createPairingKeyPair();
    const grant = {
      access_token: "test-access-token-keep-private",
      refresh_token: "test-refresh-token-keep-private",
      username: "test-user",
    };
    const encrypted = await encryptPairingGrant(recipient.publicKey, grant);

    expect(JSON.stringify(encrypted)).not.toContain(grant.access_token);
    expect(JSON.stringify(encrypted)).not.toContain(grant.refresh_token);
    await expect(decryptPairingGrant(recipient.privateKey, encrypted)).resolves.toEqual(grant);
  });

  it("rejects a pairing message encrypted for another desktop", async () => {
    const first = await createPairingKeyPair();
    const other = await createPairingKeyPair();
    const encrypted = await encryptPairingGrant(first.publicKey, {
      access_token: "test-access-token",
      refresh_token: "test-refresh-token",
    });

    await expect(decryptPairingGrant(other.privateKey, encrypted)).rejects.toThrow();
  });
});
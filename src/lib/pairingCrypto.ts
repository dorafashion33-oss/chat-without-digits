export interface PairingPublicKey {
  kty: string;
  crv: string;
  x: string;
  y: string;
  ext?: boolean;
  key_ops?: string[];
}

export interface PairingGrant {
  access_token: string;
  refresh_token: string;
  username?: string;
}

export interface EncryptedPairingGrant {
  version: 1;
  ephemeralPublicKey: PairingPublicKey;
  iv: string;
  ciphertext: string;
}

export interface PairingKeyPair {
  privateKey: CryptoKey;
  publicKey: PairingPublicKey;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  return btoa(binary);
}

function fromBase64(value: string): ArrayBuffer {
  const binary = atob(value);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return buffer;
}

function createIv(): ArrayBuffer {
  const buffer = new ArrayBuffer(12);
  crypto.getRandomValues(new Uint8Array(buffer));
  return buffer;
}

export async function createPairingKeyPair(): Promise<PairingKeyPair> {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveKey"],
  );
  const publicKey = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return { privateKey: pair.privateKey, publicKey: publicKey as PairingPublicKey };
}

export async function encryptPairingGrant(
  recipientPublicKey: PairingPublicKey,
  grant: PairingGrant,
): Promise<EncryptedPairingGrant> {
  const recipientKey = await crypto.subtle.importKey(
    "jwk",
    recipientPublicKey,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const ephemeralPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveKey"],
  );
  const sharedKey = await crypto.subtle.deriveKey(
    { name: "ECDH", public: recipientKey },
    ephemeralPair.privateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  const iv = createIv();
  const plaintext = toArrayBuffer(new TextEncoder().encode(JSON.stringify(grant)));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, sharedKey, plaintext);
  const ephemeralPublicKey = await crypto.subtle.exportKey("jwk", ephemeralPair.publicKey);

  return {
    version: 1,
    ephemeralPublicKey: ephemeralPublicKey as PairingPublicKey,
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertext),
  };
}

export async function decryptPairingGrant(
  recipientPrivateKey: CryptoKey,
  encrypted: EncryptedPairingGrant,
): Promise<PairingGrant> {
  if (encrypted.version !== 1) throw new Error("Unsupported pairing message version.");
  const ephemeralKey = await crypto.subtle.importKey(
    "jwk",
    encrypted.ephemeralPublicKey,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const sharedKey = await crypto.subtle.deriveKey(
    { name: "ECDH", public: ephemeralKey },
    recipientPrivateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(encrypted.iv) },
    sharedKey,
    fromBase64(encrypted.ciphertext),
  );
  const grant: unknown = JSON.parse(new TextDecoder().decode(plaintext));
  if (
    typeof grant !== "object" ||
    grant === null ||
    !("access_token" in grant) ||
    typeof grant.access_token !== "string" ||
    !("refresh_token" in grant) ||
    typeof grant.refresh_token !== "string"
  ) {
    throw new Error("Invalid encrypted pairing grant.");
  }
  return grant as PairingGrant;
}
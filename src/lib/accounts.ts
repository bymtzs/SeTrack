/**
 * Contas locais por dispositivo.
 *
 * Não há servidor nem banco de dados: as contas ficam neste navegador. As
 * senhas são guardadas apenas como hash PBKDF2-SHA256 com sal aleatório
 * (WebCrypto) — nunca em texto puro. Cada conta tem seu próprio banco de
 * dados (ver `accountDatabaseName`), e a recuperação de senha usa um código
 * de recuperação gerado no cadastro, já que não existe envio de e-mail.
 */

const ACCOUNTS_DB = 'settrack-accounts';
const ACCOUNTS_VERSION = 1;
const STORE_ACCOUNTS = 'accounts';
const STORE_META = 'meta';
const SESSION_KEY = 'session';
const PBKDF2_ITERATIONS = 210_000;
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type Account = {
  id: string;
  name: string;
  email: string;
  /** E-mail normalizado, usado para checar duplicidade. */
  emailKey: string;
  salt: string;
  hash: string;
  iterations: number;
  recoverySalt: string;
  recoveryHash: string;
  createdAt: number;
  /** Foto de perfil (data URL), guardada apenas neste dispositivo. */
  avatar?: string;
};

export type AccountSession = { accountId: string } | { guest: true };

export type AccountErrorCode =
  | 'invalid-email'
  | 'weak-password'
  | 'password-mismatch'
  | 'missing-name'
  | 'email-taken'
  | 'not-found'
  | 'wrong-password'
  | 'invalid-recovery'
  | 'too-many-attempts'
  | 'unsupported';

export class AccountError extends Error {
  code: AccountErrorCode;

  constructor(code: AccountErrorCode, message: string) {
    super(message);
    this.name = 'AccountError';
    this.code = code;
  }
}

export function accountDatabaseName(accountId: string): string {
  return `settrack-user-${accountId}`;
}

/* ------------------------------- IndexedDB -------------------------------- */

function openAccountsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new AccountError('unsupported', 'Este navegador não suporta armazenamento local.'));
      return;
    }
    const request = indexedDB.open(ACCOUNTS_DB, ACCOUNTS_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_ACCOUNTS)) {
        const store = db.createObjectStore(STORE_ACCOUNTS, { keyPath: 'id' });
        store.createIndex('emailKey', 'emailKey', { unique: true });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falha ao abrir o registro de contas.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Falha ao gravar o registro de contas.'));
    tx.onabort = () => reject(tx.error ?? new Error('Operação cancelada no registro de contas.'));
  });
}

async function putAccount(account: Account): Promise<void> {
  const db = await openAccountsDb();
  const tx = db.transaction(STORE_ACCOUNTS, 'readwrite');
  tx.objectStore(STORE_ACCOUNTS).put(account);
  await txDone(tx);
  db.close();
}

async function getAccountByEmail(emailKey: string): Promise<Account | null> {
  const db = await openAccountsDb();
  const tx = db.transaction(STORE_ACCOUNTS, 'readonly');
  const request = tx.objectStore(STORE_ACCOUNTS).index('emailKey').get(emailKey);
  const result = await new Promise<Account | undefined>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as Account | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return result ?? null;
}

async function getAccountById(id: string): Promise<Account | null> {
  const db = await openAccountsDb();
  const tx = db.transaction(STORE_ACCOUNTS, 'readonly');
  const request = tx.objectStore(STORE_ACCOUNTS).get(id);
  const result = await new Promise<Account | undefined>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as Account | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return result ?? null;
}

async function removeAccount(accountId: string): Promise<void> {
  const db = await openAccountsDb();
  const tx = db.transaction(STORE_ACCOUNTS, 'readwrite');
  tx.objectStore(STORE_ACCOUNTS).delete(accountId);
  await txDone(tx);
  db.close();
}

export async function listAccounts(): Promise<Pick<Account, 'id' | 'name' | 'email'>[]> {
  const db = await openAccountsDb();
  const tx = db.transaction(STORE_ACCOUNTS, 'readonly');
  const request = tx.objectStore(STORE_ACCOUNTS).getAll();
  const accounts = await new Promise<Account[]>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as Account[]);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return accounts.map(({ id, name, email }) => ({ id, name, email }));
}

/* --------------------------------- Sessão --------------------------------- */

export async function readSession(): Promise<AccountSession | null> {
  const db = await openAccountsDb();
  const tx = db.transaction(STORE_META, 'readonly');
  const request = tx.objectStore(STORE_META).get(SESSION_KEY);
  const record = await new Promise<{ key: string; value: AccountSession } | undefined>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as { key: string; value: AccountSession } | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return record ? record.value : null;
}

export async function writeSession(session: AccountSession | null): Promise<void> {
  const db = await openAccountsDb();
  const tx = db.transaction(STORE_META, 'readwrite');
  if (session) tx.objectStore(STORE_META).put({ key: SESSION_KEY, value: session });
  else tx.objectStore(STORE_META).delete(SESSION_KEY);
  await txDone(tx);
  db.close();
}

export async function getAccountMeta<T>(key: string): Promise<T | null> {
  const db = await openAccountsDb();
  const tx = db.transaction(STORE_META, 'readonly');
  const request = tx.objectStore(STORE_META).get(`account:${key}`);
  const record = await new Promise<{ key: string; value: T } | undefined>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as { key: string; value: T } | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return record ? record.value : null;
}

export async function setAccountMeta<T>(key: string, value: T): Promise<void> {
  const db = await openAccountsDb();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key: `account:${key}`, value });
  await txDone(tx);
  db.close();
}

async function deleteAccountMeta(key: string): Promise<void> {
  const db = await openAccountsDb();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).delete(`account:${key}`);
  await txDone(tx);
  db.close();
}

/* ------------------------------- Criptografia ------------------------------ */

function requireCrypto(): SubtleCrypto {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new AccountError(
      'unsupported',
      'Este navegador não oferece os recursos de segurança necessários. Abra o app em localhost ou HTTPS.',
    );
  }
  return crypto.subtle;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(length));
  crypto.getRandomValues(bytes);
  return bytes;
}

async function deriveHash(secret: string, salt: string, iterations: number): Promise<string> {
  const subtle = requireCrypto();
  const key = await subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', salt: base64ToBytes(salt), iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

function newRecoveryCode(): string {
  const bytes = randomBytes(12);
  const chars = Array.from(bytes, (byte) => RECOVERY_ALPHABET[byte % RECOVERY_ALPHABET.length]);
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

function normalizeRecoveryCode(code: string): string {
  return code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

/* ------------------------- Limite de tentativas ---------------------------- */

/**
 * Freio contra chute de senha/código: cada falha aumenta a espera antes da
 * próxima tentativa. Fica registrado no dispositivo, então recarregar a
 * página não zera o contador. A espera máxima é de 5 minutos.
 */
const THROTTLE_STEPS = [0, 0, 0, 5_000, 15_000, 60_000, 300_000];

type ThrottleState = { failures: number; blockedUntil: number };

type ThrottleKind = 'signin' | 'recovery';

function throttleKey(kind: ThrottleKind, emailKey: string): string {
  return `throttle:${kind}:${emailKey}`;
}

async function readThrottle(kind: ThrottleKind, emailKey: string): Promise<ThrottleState> {
  const stored = await getAccountMeta<ThrottleState>(throttleKey(kind, emailKey));
  return stored ?? { failures: 0, blockedUntil: 0 };
}

async function registerFailure(kind: ThrottleKind, emailKey: string): Promise<ThrottleState> {
  const current = await readThrottle(kind, emailKey);
  const failures = current.failures + 1;
  const delay = THROTTLE_STEPS[Math.min(failures, THROTTLE_STEPS.length - 1)] ?? 0;
  const next: ThrottleState = { failures, blockedUntil: Date.now() + delay };
  await setAccountMeta(throttleKey(kind, emailKey), next);
  return next;
}

async function clearThrottle(kind: ThrottleKind, emailKey: string): Promise<void> {
  await setAccountMeta(throttleKey(kind, emailKey), { failures: 0, blockedUntil: 0 });
}

function formatWait(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  if (seconds < 60) return `${seconds} segundo${seconds === 1 ? '' : 's'}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minuto${minutes === 1 ? '' : 's'}`;
}

async function assertNotBlocked(kind: ThrottleKind, emailKey: string): Promise<void> {
  const state = await readThrottle(kind, emailKey);
  const wait = state.blockedUntil - Date.now();
  if (wait > 0) {
    throw new AccountError(
      'too-many-attempts',
      `Muitas tentativas. Aguarde ${formatWait(wait)} para tentar novamente.`,
    );
  }
}

async function registerFailureOrBlock(kind: ThrottleKind, emailKey: string): Promise<void> {
  const next = await registerFailure(kind, emailKey);
  const wait = next.blockedUntil - Date.now();
  if (wait > 0) {
    throw new AccountError(
      'too-many-attempts',
      `Muitas tentativas. Aguarde ${formatWait(wait)} para tentar novamente.`,
    );
  }
}

/* --------------------------------- Contas ---------------------------------- */

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validatePassword(password: string): void {
  if (password.trim().length < 8) {
    throw new AccountError('weak-password', 'A senha precisa ter pelo menos 8 caracteres.');
  }
}

export type CreateAccountInput = { name: string; email: string; password: string };

export async function createAccount({
  name,
  email,
  password,
}: CreateAccountInput): Promise<{ account: Account; recoveryCode: string }> {
  if (!name.trim()) throw new AccountError('missing-name', 'Informe seu nome.');
  if (!isValidEmail(email)) throw new AccountError('invalid-email', 'Digite um e-mail válido.');
  validatePassword(password);

  const emailKey = normalizeEmail(email);
  if (await getAccountByEmail(emailKey)) {
    throw new AccountError('email-taken', 'Já existe uma conta com este e-mail neste dispositivo.');
  }

  const salt = bytesToBase64(randomBytes(16));
  const recoveryCode = newRecoveryCode();
  const recoverySalt = bytesToBase64(randomBytes(16));
  const [hash, recoveryHash] = await Promise.all([
    deriveHash(password, salt, PBKDF2_ITERATIONS),
    deriveHash(normalizeRecoveryCode(recoveryCode), recoverySalt, PBKDF2_ITERATIONS),
  ]);

  const account: Account = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: email.trim(),
    emailKey,
    salt,
    hash,
    iterations: PBKDF2_ITERATIONS,
    recoverySalt,
    recoveryHash,
    createdAt: Date.now(),
  };

  await putAccount(account);
  return { account, recoveryCode };
}

export async function verifyCredentials(email: string, password: string): Promise<Account> {
  if (!isValidEmail(email)) throw new AccountError('invalid-email', 'Digite um e-mail válido.');
  const emailKey = normalizeEmail(email);
  await assertNotBlocked('signin', emailKey);

  const account = await getAccountByEmail(emailKey);
  if (!account) {
    await registerFailureOrBlock('signin', emailKey);
    throw new AccountError('not-found', 'Nenhuma conta com este e-mail neste dispositivo.');
  }
  const hash = await deriveHash(password, account.salt, account.iterations);
  if (!constantTimeEqual(hash, account.hash)) {
    await registerFailureOrBlock('signin', emailKey);
    throw new AccountError('wrong-password', 'Senha incorreta. Tente novamente.');
  }
  await clearThrottle('signin', emailKey);
  return account;
}

export async function resetPasswordWithRecovery(
  email: string,
  code: string,
  password: string,
): Promise<{ account: Account; recoveryCode: string }> {
  if (!isValidEmail(email)) throw new AccountError('invalid-email', 'Digite um e-mail válido.');
  validatePassword(password);
  const emailKey = normalizeEmail(email);
  await assertNotBlocked('recovery', emailKey);

  const account = await getAccountByEmail(emailKey);
  if (!account) {
    await registerFailureOrBlock('recovery', emailKey);
    throw new AccountError('not-found', 'Nenhuma conta com este e-mail neste dispositivo.');
  }

  const attempt = await deriveHash(normalizeRecoveryCode(code), account.recoverySalt, account.iterations);
  if (!constantTimeEqual(attempt, account.recoveryHash)) {
    await registerFailureOrBlock('recovery', emailKey);
    throw new AccountError('invalid-recovery', 'Código de recuperação inválido.');
  }
  await clearThrottle('recovery', emailKey);

  const salt = bytesToBase64(randomBytes(16));
  const recoveryCode = newRecoveryCode();
  const recoverySalt = bytesToBase64(randomBytes(16));
  const [hash, recoveryHash] = await Promise.all([
    deriveHash(password, salt, PBKDF2_ITERATIONS),
    deriveHash(normalizeRecoveryCode(recoveryCode), recoverySalt, PBKDF2_ITERATIONS),
  ]);

  const updated: Account = { ...account, salt, hash, recoverySalt, recoveryHash };
  await putAccount(updated);
  return { account: updated, recoveryCode };
}

export async function setAccountAvatar(accountId: string, avatar: string | null): Promise<Account | null> {
  const account = await getAccountById(accountId);
  if (!account) return null;
  const updated: Account = { ...account };
  if (avatar) updated.avatar = avatar;
  else delete updated.avatar;
  await putAccount(updated);
  return updated;
}

export async function deleteAccountAndData(accountId: string): Promise<void> {
  // O contador de tentativas guarda o e-mail na chave: sem esta limpeza, ele
  // continuaria no registro de contas depois da exclusão da conta.
  const account = await getAccountById(accountId);
  if (account) {
    await deleteAccountMeta(throttleKey('signin', account.emailKey));
    await deleteAccountMeta(throttleKey('recovery', account.emailKey));
  }
  await removeAccount(accountId);
}

export { getAccountById };

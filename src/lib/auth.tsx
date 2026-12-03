import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as accountStore from './accounts';
import type { Account, AccountSession } from './accounts';
import { accountDatabaseName } from './accounts';
import { deleteNamedDatabase } from './db';

type AuthContextValue = {
  ready: boolean;
  session: AccountSession | null;
  account: Account | null;
  signUp: (input: accountStore.CreateAccountInput) => Promise<string>;
  signIn: (email: string, password: string) => Promise<void>;
  activate: (accountId: string) => Promise<void>;
  signOut: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
  resetPassword: (email: string, code: string, password: string) => Promise<string>;
  setAvatar: (avatar: string | null) => Promise<void>;
  removeAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<AccountSession | null>(null);
  const [account, setAccount] = useState<Account | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const stored = await accountStore.readSession();
        if (!stored) return;
        if ('accountId' in stored) {
          const found = await accountStore.getAccountById(stored.accountId);
          if (!found) {
            await accountStore.writeSession(null);
            return;
          }
          if (!cancelled) {
            setAccount(found);
            setSession(stored);
          }
          return;
        }
        if (!cancelled) setSession(stored);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signUp = useCallback(async (input: accountStore.CreateAccountInput) => {
    const created = await accountStore.createAccount(input);
    setAccount(created.account);
    return created.recoveryCode;
  }, []);

  const activate = useCallback(async (accountId: string) => {
    const next = await accountStore.getAccountById(accountId);
    if (!next) throw new accountStore.AccountError('not-found', 'Conta não encontrada neste dispositivo.');
    await accountStore.writeSession({ accountId });
    setAccount(next);
    setSession({ accountId });
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const found = await accountStore.verifyCredentials(email, password);
      await accountStore.writeSession({ accountId: found.id });
      setAccount(found);
      setSession({ accountId: found.id });
    },
    [],
  );

  const signOut = useCallback(async () => {
    await accountStore.writeSession(null);
    setAccount(null);
    setSession(null);
  }, []);

  const continueAsGuest = useCallback(async () => {
    await accountStore.writeSession({ guest: true });
    setAccount(null);
    setSession({ guest: true });
  }, []);

  const resetPassword = useCallback(async (email: string, code: string, password: string) => {
    const result = await accountStore.resetPasswordWithRecovery(email, code, password);
    setAccount(result.account);
    return result.recoveryCode;
  }, []);

  const setAvatar = useCallback(
    async (avatar: string | null) => {
      if (!account) return;
      const updated = await accountStore.setAccountAvatar(account.id, avatar);
      if (updated) setAccount(updated);
    },
    [account],
  );

  const removeAccount = useCallback(async () => {
    if (!account) return;
    const dbName = accountDatabaseName(account.id);
    // Primeiro os dados, depois o registro da conta: se a exclusão do banco
    // falhar, a conta continua existindo para a pessoa tentar de novo.
    await deleteNamedDatabase(dbName);
    await accountStore.writeSession(null);
    await accountStore.deleteAccountAndData(account.id);
    setAccount(null);
    setSession(null);
  }, [account]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      session,
      account,
      signUp,
      signIn,
      activate,
      signOut,
      continueAsGuest,
      resetPassword,
      setAvatar,
      removeAccount,
    }),
    [
      ready,
      session,
      account,
      signUp,
      signIn,
      activate,
      signOut,
      continueAsGuest,
      resetPassword,
      setAvatar,
      removeAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}

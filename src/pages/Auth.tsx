import { useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Copy, KeyRound, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { AccountError } from '../lib/accounts';
import { Button, Card, Field, Input, useToast } from '../components/ui';

type Mode = 'signin' | 'signup' | 'recover' | 'code';

export default function AuthScreen() {
  const { signUp, signIn, activate, continueAsGuest, resetPassword, account } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [issuedCode, setIssuedCode] = useState('');

  const resetFields = () => {
    setPassword('');
    setConfirm('');
    setCode('');
    setShowPassword(false);
    setError('');
  };

  const switchMode = (next: Mode) => {
    resetFields();
    setMode(next);
  };

  const handleError = (cause: unknown) => {
    const message =
      cause instanceof AccountError
        ? cause.message
        : 'Não foi possível concluir. Tente novamente.';
    setError(message);
  };

  const submitSignIn = async () => {
    setBusy(true);
    setError('');
    try {
      await signIn(email, password);
    } catch (cause) {
      handleError(cause);
    } finally {
      setBusy(false);
    }
  };

  const submitSignUp = async () => {
    if (password !== confirm) {
      setError('As senhas não conferem.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const recoveryCode = await signUp({ name, email, password });
      setIssuedCode(recoveryCode);
      setMode('code');
    } catch (cause) {
      handleError(cause);
    } finally {
      setBusy(false);
    }
  };

  const submitRecovery = async () => {
    if (password !== confirm) {
      setError('As senhas não conferem.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const recoveryCode = await resetPassword(email, code, password);
      setIssuedCode(recoveryCode);
      setMode('code');
    } catch (cause) {
      handleError(cause);
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (mode === 'signin') void submitSignIn();
    else if (mode === 'signup') void submitSignUp();
    else if (mode === 'recover') void submitRecovery();
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(issuedCode);
      toast.show('Código copiado');
    } catch {
      toast.show('Não foi possível copiar. Anote o código.', 'error');
    }
  };

  const finishCodeStep = async () => {
    if (mode === 'code' && account) {
      setBusy(true);
      try {
        await activate(account.id);
      } catch (cause) {
        handleError(cause);
      } finally {
        setBusy(false);
      }
      return;
    }
    switchMode('signin');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ink-950 px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src={`${import.meta.env.BASE_URL}brand/logo-mark.png`}
            alt="SetTrack"
            width={67}
            height={58}
            className="h-[58px] w-[67px]"
          />
          <h1 className="mt-3 text-[24px] font-bold tracking-[-0.03em] text-white">
            {mode === 'signup' ? 'Criar sua conta' : mode === 'recover' ? 'Recuperar acesso' : 'SetTrack'}
          </h1>
          <p className="mt-1 max-w-[320px] text-[12px] leading-relaxed text-neutral-500">
            {mode === 'signup'
              ? 'Sua conta e seus treinos ficam neste dispositivo, separados de outras contas.'
              : mode === 'recover'
                ? 'Use o código de recuperação gerado quando a conta foi criada.'
                : 'Entre para acessar seus treinos, histórico e evolução.'}
          </p>
        </div>

        <Card className="p-5">
          {mode === 'code' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lime/12 text-lime">
                  <KeyRound size={17} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold text-white">Guarde seu código de recuperação</h2>
                  <p className="mt-1 text-[12px] leading-relaxed text-neutral-400">
                    Ele é a única forma de recuperar a senha, já que não há envio de e-mail.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-lime/25 bg-lime/[0.06] px-3 py-3">
                <span className="font-mono text-[16px] font-semibold tracking-[0.08em] text-lime">{issuedCode}</span>
                <button
                  type="button"
                  onClick={() => void copyCode()}
                  aria-label="Copiar código de recuperação"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-neutral-300 hover:bg-white/[0.12] hover:text-white"
                >
                  <Copy size={15} />
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-neutral-500">
                Anote em um lugar seguro. Se perder a senha e o código, não será possível acessar esta conta.
              </p>
              <Button block onClick={() => void finishCodeStep()} loading={busy}>
                <Check size={16} /> Já guardei, continuar
              </Button>
            </div>
          ) : (
            <form className="space-y-3" onSubmit={onSubmit} noValidate>
              {mode !== 'signin' ? (
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-300"
                >
                  <ArrowLeft size={12} /> Voltar para entrar
                </button>
              ) : null}

              {mode === 'signup' ? (
                <Field label="Nome">
                  <Input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Como quer ser chamado"
                    autoComplete="name"
                    maxLength={60}
                    required
                  />
                </Field>
              ) : null}

              <Field label="E-mail">
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="voce@exemplo.com"
                  autoComplete="email"
                  inputMode="email"
                  required
                />
              </Field>

              {mode === 'recover' ? (
                <Field label="Código de recuperação" hint="Formato XXXX-XXXX-XXXX.">
                  <Input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="XXXX-XXXX-XXXX"
                    autoComplete="one-time-code"
                    className="font-mono tracking-[0.08em]"
                    required
                  />
                </Field>
              ) : null}

              <Field label={mode === 'recover' ? 'Nova senha' : 'Senha'} hint="Mínimo de 8 caracteres.">
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="••••••••"
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    className="pr-14"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    aria-pressed={showPassword}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500 hover:text-neutral-200"
                  >
                    {showPassword ? 'ocultar' : 'mostrar'}
                  </button>
                </div>
              </Field>

              {mode !== 'signin' ? (
                <Field label="Confirmar senha">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    required
                  />
                </Field>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-[12px] leading-relaxed text-red-300"
                >
                  {error}
                </p>
              ) : null}

              <Button block type="submit" loading={busy} disabled={busy}>
                {mode === 'signin' ? (
                  <>
                    <LogIn size={16} /> Entrar
                  </>
                ) : mode === 'signup' ? (
                  <>
                    <UserPlus size={16} /> Criar conta
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} /> Redefinir senha
                  </>
                )}
              </Button>

              {mode === 'signin' ? (
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => switchMode('recover')}
                    className="text-[11px] font-medium text-neutral-500 hover:text-neutral-300"
                  >
                    Esqueci minha senha
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="text-[11px] font-semibold text-lime hover:underline"
                  >
                    Criar uma conta
                  </button>
                </div>
              ) : null}
            </form>
          )}
        </Card>

        {mode !== 'code' ? (
          <div className="mt-4 space-y-3 text-center">
            <button
              type="button"
              onClick={() => void continueAsGuest()}
              className="text-[11px] font-medium text-neutral-500 underline-offset-2 hover:text-neutral-300 hover:underline"
            >
              Continuar sem conta (dados só deste dispositivo)
            </button>
            <p className="mx-auto flex max-w-[340px] items-start justify-center gap-1.5 text-[10px] leading-relaxed text-neutral-600">
              <ShieldCheck size={12} className="mt-0.5 shrink-0" />
              Contas locais: a senha é guardada apenas como hash no seu navegador. Não há confirmação por e-mail nem
              servidor — nada é enviado para fora do aparelho.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

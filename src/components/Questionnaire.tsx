import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, SkipForward } from 'lucide-react';
import { Button, Card, Textarea } from './ui';
import {
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  METRIC_OPTIONS,
  PLACE_OPTIONS,
  PRACTICE_OPTIONS,
  TRAINING_TYPE_OPTIONS,
  WEEKLY_OPTIONS,
  type ProfileAnswers,
} from '../lib/profile';

type OptionItem = { key: string; label: string };

const STEPS = ['Perfil de treinamento', 'Objetivos pessoais', 'Preferências'];

/**
 * Rascunho do questionário na sessão do navegador: se a pessoa recarregar a
 * página no meio do preenchimento, as respostas e a etapa voltam como estavam.
 * É apagado ao concluir ou pular tudo, e nunca vai para fora do dispositivo.
 */
const DRAFT_KEY = 'settrack-questionnaire-draft';

type Draft = { answers: ProfileAnswers; step: number };

function readDraft(): Draft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Draft>;
    if (!parsed || typeof parsed !== 'object' || !parsed.answers) return null;
    const answers = parsed.answers as ProfileAnswers;
    const step = typeof parsed.step === 'number' ? Math.min(Math.max(0, parsed.step), STEPS.length - 1) : 0;
    return {
      answers: {
        ...answers,
        secondaryGoals: Array.isArray(answers.secondaryGoals) ? answers.secondaryGoals : [],
        trackingMetrics: Array.isArray(answers.trackingMetrics) ? answers.trackingMetrics : [],
        notes: typeof answers.notes === 'string' ? answers.notes : '',
      },
      step,
    };
  } catch {
    return null;
  }
}

function clearDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* armazenamento indisponível: seguir sem rascunho */
  }
}

export function Questionnaire({
  initial,
  onSave,
  onSkipAll,
  submitLabel = 'Concluir',
}: {
  initial: ProfileAnswers;
  onSave: (answers: ProfileAnswers) => void | Promise<void>;
  onSkipAll?: () => void | Promise<void>;
  submitLabel?: string;
}) {
  const [draft] = useState(readDraft);
  const [answers, setAnswers] = useState<ProfileAnswers>(() => draft?.answers ?? initial);
  const [step, setStep] = useState(draft?.step ?? 0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ answers, step }));
    } catch {
      /* armazenamento indisponível: seguir sem rascunho */
    }
  }, [answers, step]);

  const pickSingle = (field: keyof ProfileAnswers, key: string) => {
    setAnswers((prev) => {
      const current = prev[field] as string | undefined;
      return { ...prev, [field]: current === key ? undefined : key };
    });
  };

  const toggleMulti = (field: 'secondaryGoals' | 'trackingMetrics', key: string) => {
    setAnswers((prev) => {
      const list = prev[field] as string[];
      const next = list.includes(key) ? list.filter((item) => item !== key) : [...list, key];
      return { ...prev, [field]: next };
    });
  };

  const clearField = (field: keyof ProfileAnswers) => {
    setAnswers((prev) => ({
      ...prev,
      [field]: field === 'secondaryGoals' || field === 'trackingMetrics' ? [] : undefined,
    }));
  };

  const finish = async () => {
    setBusy(true);
    try {
      await onSave({ ...answers, onboardingDone: true });
      clearDraft();
    } finally {
      setBusy(false);
    }
  };

  const skipAll = async () => {
    if (!onSkipAll) return;
    clearDraft();
    await onSkipAll();
  };

  const isLast = step === STEPS.length - 1;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-lime">
            Etapa {step + 1} de {STEPS.length}
          </p>
          <h2 className="mt-1 text-[18px] font-bold tracking-[-0.02em] text-white">{STEPS[step]}</h2>
        </div>
        <div className="flex gap-1.5" aria-hidden="true">
          {STEPS.map((label, index) => (
            <span
              key={label}
              className={`h-1.5 rounded-full transition-all ${
                index === step ? 'w-6 bg-lime' : index < step ? 'w-3 bg-lime/50' : 'w-3 bg-white/[0.12]'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {step === 0 ? (
          <>
            <ChoiceGroup
              title="Qual é o seu nível de experiência com treinamento?"
              options={EXPERIENCE_OPTIONS}
              values={answers.experience ? [answers.experience] : []}
              onToggle={(key) => pickSingle('experience', key)}
              onClear={() => clearField('experience')}
            />
            <ChoiceGroup
              title="Há quanto tempo você pratica atividades físicas regularmente?"
              options={PRACTICE_OPTIONS}
              values={answers.practiceTime ? [answers.practiceTime] : []}
              onToggle={(key) => pickSingle('practiceTime', key)}
              onClear={() => clearField('practiceTime')}
            />
            <ChoiceGroup
              title="Quantos dias por semana você pretende treinar?"
              options={WEEKLY_OPTIONS}
              values={answers.weeklyDays ? [answers.weeklyDays] : []}
              onToggle={(key) => pickSingle('weeklyDays', key)}
              onClear={() => clearField('weeklyDays')}
            />
          </>
        ) : null}

        {step === 1 ? (
          <>
            <ChoiceGroup
              title="Qual é o seu principal objetivo atualmente?"
              options={GOAL_OPTIONS}
              values={answers.primaryGoal ? [answers.primaryGoal] : []}
              onToggle={(key) => pickSingle('primaryGoal', key)}
              onClear={() => clearField('primaryGoal')}
            />
            <ChoiceGroup
              title="Você possui objetivos secundários?"
              hint="Pode marcar mais de um."
              options={GOAL_OPTIONS}
              values={answers.secondaryGoals}
              onToggle={(key) => toggleMulti('secondaryGoals', key)}
              onClear={() => clearField('secondaryGoals')}
              multi
            />
            <ChoiceGroup
              title="Como você gostaria de acompanhar sua evolução?"
              hint="Pode marcar mais de um."
              options={METRIC_OPTIONS}
              values={answers.trackingMetrics}
              onToggle={(key) => toggleMulti('trackingMetrics', key)}
              onClear={() => clearField('trackingMetrics')}
              multi
            />
          </>
        ) : null}

        {step === 2 ? (
          <>
            <ChoiceGroup
              title="Onde você costuma treinar?"
              options={PLACE_OPTIONS}
              values={answers.place ? [answers.place] : []}
              onToggle={(key) => pickSingle('place', key)}
              onClear={() => clearField('place')}
            />
            <ChoiceGroup
              title="Qual é o seu tipo de treinamento mais frequente?"
              options={TRAINING_TYPE_OPTIONS}
              values={answers.trainingType ? [answers.trainingType] : []}
              onToggle={(key) => pickSingle('trainingType', key)}
              onClear={() => clearField('trainingType')}
            />
            <Card className="p-4">
              <label htmlFor="profile-notes" className="block text-[13px] font-medium text-white">
                Existe alguma informação adicional sobre seus objetivos?
              </label>
              <p className="mt-0.5 text-[11px] text-neutral-500">Opcional. Não inclua dados médicos.</p>
              <Textarea
                id="profile-notes"
                value={answers.notes}
                onChange={(event) => setAnswers((prev) => ({ ...prev, notes: event.target.value }))}
                placeholder="Ex: quero melhorar a execução do agachamento…"
                className="mt-2 min-h-[80px] text-[13px]"
                maxLength={400}
              />
            </Card>
          </>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {step > 0 ? (
          <Button variant="secondary" size="sm" onClick={() => setStep((prev) => prev - 1)} disabled={busy}>
            <ArrowLeft size={14} /> Voltar
          </Button>
        ) : onSkipAll ? (
          <Button variant="secondary" size="sm" onClick={() => void skipAll()} disabled={busy}>
            <SkipForward size={14} /> Pular tudo
          </Button>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {!isLast ? (
            <Button size="sm" variant="cancel" onClick={() => setStep((prev) => prev + 1)} disabled={busy}>
              Pular etapa <ArrowRight size={14} />
            </Button>
          ) : null}
          <Button
            size="sm"
            loading={busy}
            disabled={busy}
            onClick={() => {
              if (isLast) void finish();
              else setStep((prev) => prev + 1);
            }}
          >
            {isLast ? (
              <>
                <Check size={14} /> {submitLabel}
              </>
            ) : (
              <>
                Continuar <ArrowRight size={14} />
              </>
            )}
          </Button>
        </div>
      </div>
      <p className="text-[10px] leading-relaxed text-neutral-600">
        Nada aqui é obrigatório — dá para pular e responder depois em Meu perfil. As respostas não geram treino ou
        orientação automática.
      </p>
    </div>
  );
}

function ChoiceGroup({
  title,
  hint,
  options,
  values,
  onToggle,
  onClear,
  multi = false,
}: {
  title: string;
  hint?: string;
  options: OptionItem[];
  values: string[];
  onToggle: (key: string) => void;
  onClear: () => void;
  multi?: boolean;
}) {
  const answered = values.length > 0;
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold leading-snug text-white">{title}</h3>
          {hint ? <p className="mt-0.5 text-[11px] text-neutral-500">{hint}</p> : null}
        </div>
        {answered ? (
          <button
            type="button"
            onClick={onClear}
            className="shrink-0 text-[10px] font-medium text-neutral-500 hover:text-neutral-300"
          >
            limpar
          </button>
        ) : null}
      </div>
      <div
        className="mt-2.5 flex flex-wrap gap-1.5"
        role={multi ? 'group' : 'radiogroup'}
        aria-label={title}
      >
        {options.map((option) => {
          const selected = values.includes(option.key);
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={selected}
              onClick={() => onToggle(option.key)}
              className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                selected
                  ? 'border-lime/50 bg-lime/12 text-lime'
                  : 'border-white/[0.08] bg-white/[0.03] text-neutral-400 hover:border-white/20 hover:text-white'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

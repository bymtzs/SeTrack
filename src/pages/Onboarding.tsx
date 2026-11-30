import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Questionnaire } from '../components/Questionnaire';
import { useToast } from '../components/ui';
import { EMPTY_PROFILE, loadProfile, saveProfile, type ProfileAnswers } from '../lib/profile';

export default function Onboarding() {
  const navigate = useNavigate();
  const toast = useToast();
  const [profile, setProfile] = useState<ProfileAnswers | null>(null);

  useEffect(() => {
    void loadProfile().then(setProfile);
  }, []);

  if (!profile) {
    return <p className="py-10 text-center text-[12px] text-neutral-500">Carregando…</p>;
  }

  return (
    <div className="animate-fade-up space-y-5 pb-4">
      <header className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-lime/12 text-lime">
          <Sparkles size={19} />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-lime">Boas-vindas</p>
          <h1 className="mt-0.5 text-[24px] font-bold leading-tight tracking-[-0.03em] text-white">
            Vamos te conhecer
          </h1>
          <p className="mt-1 text-[12px] leading-relaxed text-neutral-400">
            Três etapas curtas para saber o que você busca. Você pode pular o que quiser e mudar depois.
          </p>
        </div>
      </header>

      <Questionnaire
        initial={{ ...EMPTY_PROFILE, ...profile }}
        onSave={async (answers) => {
          await saveProfile(answers);
          toast.show('Preferências salvas');
          navigate('/', { replace: true });
        }}
        onSkipAll={async () => {
          await saveProfile({ onboardingDone: true });
          toast.show('Tudo bem, você pode responder depois em Meu perfil', 'info');
          navigate('/', { replace: true });
        }}
      />
    </div>
  );
}

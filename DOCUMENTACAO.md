# SetTrack — Documentação do projeto

Registro de tudo o que foi construído, das decisões técnicas, dos problemas encontrados e de como retomar o
trabalho depois de formatar o computador.

- **Site publicado:** https://bymtzs.github.io/SeTrack/
- **Repositório:** https://github.com/bymtzs/SeTrack (branch `main`)
- **Última atualização desta documentação:** 2026-12-01

> Este arquivo não contém dados pessoais, e-mails, chaves ou senhas. Nada de informação sensível deve ser
> adicionado aqui.

---

## 1. O que é o SetTrack

Aplicativo web (PWA) para registrar treinos de musculação: montar treinos com exercícios e séries, executar a
sessão com cronômetro de descanso, registrar cargas e repetições, e acompanhar a evolução ao longo do tempo.

Características principais:

- **Funciona offline** e é instalável na tela inicial (manifest + service worker).
- **Todos os dados ficam no dispositivo** (IndexedDB). Não existe servidor, conta na nuvem nem banco de dados
  remoto.
- **Múltiplas contas locais**: cada conta tem seu próprio banco de dados isolado no mesmo navegador, além de um
  modo "sem conta" (visitante).
- Interface em português do Brasil, tema escuro, layout responsivo (barra lateral no desktop, navegação inferior
  no celular).

---

## 2. Tecnologias

| Item | Escolha |
| --- | --- |
| Framework | React 19 + TypeScript |
| Build/dev server | Vite 8 |
| Rotas | `react-router-dom` com `HashRouter` |
| Estilo | Tailwind CSS 3 + `src/index.css` (tema `ink`/`lime`) |
| Ícones | `lucide-react` |
| Gráficos | `recharts` |
| Fonte | `@fontsource-variable/inter` |
| Armazenamento | IndexedDB (sem biblioteca externa) |
| Criptografia | WebCrypto (PBKDF2-SHA256) |
| Pacotes | Bun (`bun.lock`) |
| Hospedagem | GitHub Pages via GitHub Actions |

Comandos:

```bash
bun install       # instalar dependências
bun run dev       # dev em http://127.0.0.1:5173
bun run build     # tsc -b && vite build  -> dist/
bun run preview   # servir o build local
bun run typecheck # apenas checagem de tipos
```

---

## 3. Estrutura do projeto

```
.
├── AGENTS.md                     # regra: sempre pedir confirmação antes de publicar
├── DOCUMENTACAO.md               # este arquivo
├── index.html
├── package.json / bun.lock
├── vite.config.ts                # base configurável por VITE_BASE_PATH
├── tailwind.config.js / postcss.config.js
├── tsconfig*.json
├── .github/workflows/deploy.yml  # build + deploy no GitHub Pages
├── public/
│   ├── manifest.webmanifest      # PWA
│   ├── sw.js                     # service worker (cache do app shell)
│   ├── icons/                    # ícones 192/512/maskable/apple/favicon
│   ├── brand/                    # logo (full, mark, webp)
│   └── favicon.svg
├── scripts/
│   └── make-logo-assets.py       # gera os ícones a partir do logo
└── src/
    ├── main.tsx                  # entrada; registro do service worker
    ├── App.tsx                   # providers, gate de autenticação, rotas
    ├── index.css
    ├── components/
    │   ├── Layout.tsx            # sidebar (desktop) + tab bar (mobile)
    │   ├── ui.tsx                # Button, Card, Input, Modal, Switch, Toast, ConfirmDialog…
    │   ├── charts.tsx            # gráficos de evolução
    │   ├── WarmupSection.tsx     # bloco das séries de reconhecimento/aquecimento
    │   ├── WheelPicker.tsx       # seletores de tempo (descanso)
    │   ├── RestTimerDock.tsx     # cronômetro de descanso flutuante
    │   ├── StartWorkoutDialog.tsx# escolher treino ao iniciar sessão
    │   ├── LegacyImportPrompt.tsx# oferece importar dados do modo sem conta
    │   └── Questionnaire.tsx     # questionário de perfil (3 etapas)
    ├── lib/
    │   ├── types.ts              # Workout, Exercise, Session, Settings, BackupFile…
    │   ├── db.ts                 # IndexedDB: bancos por conta, backup, migração
    │   ├── accounts.ts           # contas locais, hash PBKDF2, sessão, throttle
    │   ├── auth.tsx              # AuthProvider/AuthGate (contexto de autenticação)
    │   ├── avatar.ts             # recorte/redução da foto de perfil
    │   ├── store.tsx             # estado global de treinos/sessões/settings
    │   ├── profile.ts            # respostas do questionário de perfil
    │   ├── timer.tsx             # cronômetro de descanso
    │   ├── stats.ts / insights.ts# cálculos de volume, recordes, resumos
    │   ├── warmup.ts             # regras e textos das séries de reconhecimento
    │   ├── factories.ts          # criação de treino/exercício/série padrão
    │   ├── sound.ts              # aviso sonoro do descanso
    │   ├── utils.ts              # formatação de datas/números, cálculos de carga
    │   └── useNow.ts             # relógio reativo para timers
    └── pages/
        ├── Auth.tsx              # entrar / criar conta / recuperar senha
        ├── Onboarding.tsx        # boas-vindas + questionário inicial
        ├── Dashboard.tsx         # início: resumo, treino em andamento, atalhos
        ├── Workouts.tsx          # lista de treinos
        ├── WorkoutEditor.tsx     # editor de treino/exercícios/séries e aquecimento
        ├── WorkoutPlan.tsx       # visualização do plano antes de treinar
        ├── ActiveSession.tsx     # sessão em andamento (séries, cargas, descanso)
        ├── History.tsx           # lista de sessões concluídas
        ├── HistoryDetail.tsx     # detalhe da sessão (séries efetivas x aquecimento)
        ├── Progress.tsx          # evolução: volume, cargas, frequência
        ├── Profile.tsx           # "Meu perfil" (editar respostas do questionário)
        ├── Account.tsx           # conta: foto, nome, e-mail, sair
        └── Settings.tsx          # ajustes, backup/importação, exclusão de dados
```

---

## 4. Funcionalidades, em ordem de construção

O desenvolvimento aconteceu em oito commits, cada um com um objetivo claro.

### 4.1. Primeira versão — app de treinos + PWA (`0b003b3`)

- **Treinos**: criar, editar, duplicar e excluir treinos; cada treino tem nome, descrição, cor de destaque e
  lista de exercícios.
- **Exercícios**: nome, grupo muscular, descanso, observações e séries planejadas (repetições, faixa de
  repetições opcional, carga).
- **Sessão ativa**: iniciar a partir de um treino ou vazia, marcar séries como concluídas, ajustar carga/reps
  feitas, avançar entre exercícios, encerrar sessão (com nota) e retomar sessão em andamento.
- **Cronômetro de descanso**: inicia ao concluir uma série, pode ser pausado/adiado, com aviso sonoro e vibração
  configuráveis, e continua visível num dock flutuante.
- **Histórico**: lista de sessões por data e detalhe com todas as séries registradas.
- **Evolução**: gráficos de volume, carga máxima e frequência ao longo do tempo.
- **Ajustes**: nome, descanso padrão, som/vibração, exportar e importar backup em JSON (mesclar ou substituir),
  uso do armazenamento, apagar todos os dados.
- **PWA**: manifest, ícones, service worker com cache do app shell (`settrack-v3`), instalação na tela inicial.
- **Marca**: logo em PNG/WebP e ícones gerados por `scripts/make-logo-assets.py`.
- **Publicação**: workflow do GitHub Pages (build com Bun → `actions/upload-pages-artifact` → `deploy-pages`).

### 4.2. Higiene de repositório (`1d752c8`)

- `.gitignore` cobre `node_modules`, `dist`,`.env`/`.vars`, chaves (`*.pem`, `*.key`), logs, arquivos de sistema,
  artefatos do TypeScript e arquivos locais de ferramentas.
- Identidade dos commits passou a usar o e-mail `noreply` do GitHub (sem expor e-mail real).
- Nenhum dado pessoal, backup do app ou log é versionado.

### 4.3. Regra de publicação (`2072194`)

- `AGENTS.md` passou a exigir confirmação explícita antes de qualquer ação no repositório remoto
  (commit, push, criação de repositório, ativação do Pages). A aprovação vale só para aquela alteração.

### 4.4. Contas locais + perfil (`1be3ba3`)

- **Tela de entrada** (`Auth.tsx`): criar conta (nome, e-mail, senha), entrar, recuperar senha com código de
  recuperação mostrado no cadastro, e **entrar sem conta** (modo visitante).
- **Contas locais por dispositivo**: banco `settrack-accounts` guarda as contas; cada conta tem um banco de dados
  próprio (`settrack-user-<id>`), com isolamento total entre perfis. O banco antigo `fittrack` continua sendo o
  modo sem conta e nunca é apagado.
- **Senhas**: nunca em texto puro — PBKDF2-SHA256 com sal aleatório de 16 bytes e 210.000 iterações, comparação
  em tempo constante.
- **Código de recuperação**: 12 caracteres em três blocos, guardado apenas como hash; é a única forma de
  recuperar a senha, já que não há envio de e-mail.
- **Limite de tentativas**: falhas de senha/código geram espera progressiva (0 s, 0 s, 0 s, 5 s, 15 s, 1 min,
  até 5 min), registrada no dispositivo — recarregar a página não zera o contador.
- **Migração do modo antigo**: `LegacyImportPrompt` oferece copiar treinos/sessões/configurações do banco
  `fittrack` para a conta recém-criada. A importação de backup também aceita arquivos antigos com `app:
  "fittrack"`.
- **Aba Conta** (`/conta`): dados da conta, sair, atalhos para perfil e ajustes.
- **Ajustes → "Atenção e segurança"**: aviso de que a conta e os dados ficam só naquele dispositivo, exclusão da
  conta (remove também o banco da conta) e "apagar todos os dados" (mantém a conta).
- **Questionário de perfil** (`Onboarding.tsx` + `Questionnaire.tsx`): três etapas (experiência/tempo de prática,
  frequência e objetivos, local/tipo de treino e o que quer acompanhar). Tudo opcional e editável depois em
  **Meu perfil** (`/perfil`). As respostas ficam no banco da conta e **não geram prescrição automática de treino**.
  Quem entra sem conta não passa pelo questionário.

### 4.5. Foto de perfil + clareza do aquecimento (2026-12-01)

- **Foto de perfil na Conta**: imagem ao lado do nome, com "Adicionar/Trocar foto" e "Remover foto".
  - O arquivo é validado (até 8 MB, precisa ser imagem), recortado no centro em quadrado, reduzido para 256×256
    e convertido em JPEG (qualidade 0.82) via canvas — `src/lib/avatar.ts`.
  - Fica salva como data URL **dentro do registro da conta**, apenas neste dispositivo; nunca é enviada para
    nenhum servidor e desaparece junto com a conta.
  - Sem foto, a interface mostra a inicial do nome.
- **Séries de reconhecimento = séries de aquecimento**: o nome foi mantido, mas agora fica explícito o que são.
  - Constante única `WARMUP_EXPLANATION` em `src/lib/warmup.ts`: "carga mais leve, feitas antes das séries
    efetivas para preparar a técnica e as articulações… não entram no volume do treino".
  - Texto aplicado na sessão ativa, no plano do treino, no editor de treino e no histórico.
  - Legendas curtas "· aquecimento" nos contadores e "aquecimento · não conta no volume" no detalhe do histórico.
  - As séries de aquecimento **não** entram em volume, séries feitas nem recordes (regra já existente em
    `lib/stats.ts` e `lib/insights.ts`).

### 4.6. Rascunho do questionário e actions atualizadas (2026-12-01)

- **Rascunho do questionário**: as respostas e a etapa atual são guardadas em `sessionStorage`
  (`settrack-questionnaire-draft`) a cada alteração. Se a pessoa recarregar no meio do preenchimento, volta de onde
  parou. O rascunho é apagado ao concluir ou ao "Pular tudo" e nunca sai do dispositivo.
- **Workflow do Pages atualizado**: `actions/checkout@v5`, `actions/configure-pages@v6`,
  `actions/upload-pages-artifact@v5` e `actions/deploy-pages@v5` — remove o aviso de Node 20 nos logs.

---

## 5. Modelo de dados

Tudo em IndexedDB, sem servidor.

| Banco | Conteúdo |
| --- | --- |
| `settrack-accounts` | lojas `accounts` (contas com hash de senha, código de recuperação, foto) e `meta` (sessão atual, preferências internas, contadores de tentativas) |
| `settrack-user-<id>` | banco exclusivo de cada conta: `workouts`, `sessions`, `meta` (configurações, sessão ativa, cronômetro, perfil) |
| `fittrack` | banco legado = modo "sem conta"; mantido para não perder dados de quem já usava o app |

Tipos principais (`src/lib/types.ts`):

- `Workout` → `Exercise[]` → `SetPlan[]` (+ `WarmupPlan[]` opcional).
- `Session` → `SessionExercise[]` → `LoggedSet[]` (+ `LoggedWarmup[]` com a carga calculada congelada no
  momento do treino).
- `Settings`: nome, descanso padrão, som, vibração.
- `BackupFile`: `app` (`settrack` ou `fittrack`), `version`, `exportedAt`, `workouts`, `sessions`, `settings`.

---

## 6. Segurança e privacidade

- Nenhum dado sai do dispositivo: não há API, analytics, telemetria nem banco remoto.
- Senhas e códigos de recuperação só existem como hash PBKDF2-SHA256 com sal; a comparação é feita em tempo
  constante.
- O e-mail serve apenas para identificar a conta localmente (`emailKey` normalizado evita duplicidade).
- WebCrypto exige **HTTPS ou localhost**. Em `file://` ou origem insegura o app mostra uma mensagem clara em vez
  de falhar silenciosamente.
- A foto de perfil é processada no próprio navegador e guardada dentro da conta local.
- `.gitignore` bloqueia `.env`, chaves, logs e artefatos; commits usam o e-mail `noreply` do GitHub.
- Aviso permanente nos Ajustes: limpar os dados do navegador apaga tudo, inclusive a conta — exportar backup
  antes.

---

## 7. Problemas encontrados e como foram resolvidos

Registro das armadilhas reais deste projeto, para não repetir o erro.

1. **GitHub Pages em subpasta (`/SeTrack/`) quebrava CSS/JS e imagens.**
   O Vite precisa de `base` correto. Solução: `vite.config.ts` lê `VITE_BASE_PATH`; o workflow define
   `VITE_BASE_PATH: /SeTrack/` no build, e o app usa `import.meta.env.BASE_URL` para logos e ícones.

2. **No Git Bash (Windows), `VITE_BASE_PATH=/SeTrack/` era convertido em caminho do Windows.**
   Sintoma: build local com caminhos errados. Solução ao rodar localmente:
   `MSYS2_ENV_CONV_EXCL='VITE_BASE_PATH' bun run build`.

3. **Rotas quebrando/404 no Pages ao atualizar a página.**
   Pages não reescreve rotas para `index.html`. Solução: `HashRouter` (URLs com `#/`), que funciona em qualquer
   subpasta e offline. Ao testar no navegador automatizado, lembrar de trocar a rota por `location.hash`.

4. **IndexedDB bloqueado (modo privado, armazenamento cheio).**
   Solução: `App.tsx` tem tela de erro com "Tentar novamente" e "Recarregar app", deixando explícito que os dados
   anteriores **não** são apagados.

5. **Excluir a conta falhava porque a conexão com o banco estava aberta.**
   Solução em `deleteNamedDatabase`: fecha a conexão ativa (`dbPromise`) antes de `deleteDatabase` e trata
   `onblocked` sem travar a interface.

6. **Usuários antigos perderiam os dados ao criar conta.**
   Solução: banco legado `fittrack` preservado como modo sem conta + `LegacyImportPrompt` copiando os dados para
   a conta nova + importador de backup aceitando `app: "fittrack"`.

7. **WebCrypto indisponível fora de HTTPS/localhost.**
   Solução: erro `unsupported` com texto orientando abrir em localhost ou HTTPS, em vez de uma falha genérica.

8. **Chute de senha/código de recuperação.**
   Solução: espera progressiva persistida em `settrack-accounts` (não adianta recarregar a página), com mensagem
   dizendo quanto tempo falta.

9. **Fotos de perfil grandes estourando o armazenamento local.**
   Solução: recorte quadrado + redimensionamento para 256×256 + JPEG 0.82 antes de salvar; limite de 8 MB na
   entrada.

10. **Aviso de chunk grande no build** (o bundle passa de 500 kB por causa do recharts).
    Solução: `build.chunkSizeWarningLimit: 1200` no Vite; o bundle fica em ~948 kB (≈267 kB gzip), aceitável para
    um PWA offline.

11. **Sessão/cronômetro perdidos ao recarregar.**
    Solução: sessão ativa e estado do cronômetro são gravados em `meta` no banco da conta e restaurados ao abrir.

12. **Aviso de Node 20 nas actions do GitHub Pages.**
    Era apenas um aviso de depreciação e o deploy funcionava. Solução: actions atualizadas para
    `actions/checkout@v5`, `actions/configure-pages@v6`, `actions/upload-pages-artifact@v5` e
    `actions/deploy-pages@v5` (commit `67b7453`), sem o aviso nos logs.

13. **Nome pessoal exposto no repositório público.**
    O campo de nome em Ajustes usava um nome próprio como exemplo no placeholder. Solução: texto neutro
    ("Como quer ser chamado") e `.gitignore` ampliado para `.env`, chaves e logs (commit `1d752c8`).

14. **Caminho pessoal do Windows vazando na documentação.**
    A seção 9.2 trazia um caminho absoluto com o nome de usuário do Windows. Solução: comando relativo, que
    funciona em qualquer máquina sem expor o nome de usuário (commit `2108dc9`).

15. **Rascunho do questionário perdido ao recarregar a página.**
    Solução: respostas e etapa atuais guardadas em `sessionStorage` (`settrack-questionnaire-draft`), apagadas
    ao concluir ou ao "Pular tudo" (commit `67b7453`).

---

## 8. Publicação

Fluxo: `main` → GitHub Actions (`.github/workflows/deploy.yml`) → GitHub Pages.

1. `bun install --frozen-lockfile`
2. `bun run build` com `VITE_BASE_PATH=/SeTrack/`
3. `actions/checkout@v5` → `oven-sh/setup-bun@v2` → `actions/configure-pages@v6` →
   `actions/upload-pages-artifact@v5` → `actions/deploy-pages@v5`

### 8.1. Verificações feitas no site publicado (2026-12-01)

- O app carrega em https://bymtzs.github.io/SeTrack/ sem erros no console e com todos os assets em 200.
- Conta de teste criada e excluída pelo fluxo real do app: a exclusão removeu o banco da conta e voltou para a tela
  de entrada.
- **Foto de perfil**: PNG 400×300 enviado pelo botão → salvo como JPEG 256×256 (~4 kB) e exibido ao lado do nome;
  os botões passaram a "Trocar foto / Remover foto".
- **Questionário**: respostas e etapa sobrevivem a um recarregamento da página; ao concluir, o rascunho é apagado.
- Ainda não houve revisão visual detalhada em tela de celular nem em aparelho físico.

Regras do projeto (`AGENTS.md`):

- **Nunca** commitar, dar push ou mexer no repositório remoto sem confirmação explícita do usuário.
- Cada aprovação vale só para aquela alteração; a próxima publicação pede confirmação de novo.
- Antes de publicar: `bun run build` local precisa passar.

---

## 9. Como retomar depois de formatar o computador

### 9.1. O que precisa ser salvo antes

| Item | Como salvar |
| --- | --- |
| Código + histórico Git | repositório no GitHub (já está lá) **e** uma cópia local compactada |
| Dados do app (treinos/sessões) | Ajustes → **Exportar backup (JSON)** (um arquivo por conta) |
| Conta | e-mail, senha e o **código de recuperação** guardados fora do PC (gerenciador de senhas) |
| Foto de perfil | está dentro da conta, no navegador; se quiser manter, guarde o arquivo original |

> Atenção: os dados de treino **não** vão para o GitHub. Se não exportar o JSON e formatar o PC, eles são
> perdidos. As contas também não são recuperáveis — serão criadas de novo.

### 9.2. Backup do projeto (opcional, além do GitHub)

```bash
# cópia completa com histórico Git (rode de dentro da pasta do projeto)
tar czf ../settrack-backup-$(date +%F).tar.gz -C .. "$(basename "$PWD")"

# alternativa portátil: um único arquivo com todos os commits
git bundle create settrack.bundle --all

# conferir a cópia depois de gravar no HD (funciona no PowerShell e no Git Bash)
get-filehash -algorithm sha256 .\settrack.bundle   # PowerShell
sha256sum -c CHECKSUMS.txt                          # Git Bash
```

Não é preciso copiar `node_modules` nem `dist` — são regenerados.

### 9.3. Restaurar após a formatação

1. Instalar **Git**, **Bun** (https://bun.sh) e o editor de preferência.
2. Clonar: `git clone https://github.com/bymtzs/SeTrack.git SetTrack`
3. Entrar na pasta e rodar `bun install`.
4. `bun run dev` → abrir `http://127.0.0.1:5173`.
5. Criar a conta de novo no app (não há sincronização de contas).
6. Em **Ajustes → Importar backup**, escolher o JSON exportado antes da formatação → "Substituir todos os dados".
7. Conferir treinos, histórico e evolução.

Se preferir restaurar do bundle em vez do GitHub:

```bash
git clone settrack.bundle SetTrack
cd SetTrack
git remote set-url origin https://github.com/bymtzs/SeTrack.git
```

---

## 10. Pendências e próximos passos

- [x] **Rascunho do questionário** em `sessionStorage` (feito em 2026-12-01).
- [x] **Actions do workflow atualizadas** para as versões sem aviso de Node 20 (feito em 2026-12-01).
- [ ] **Revisão visual** da foto de perfil e dos textos de aquecimento em telas pequenas (o comportamento foi
      testado no site publicado — ver 8.1 —, mas não houve revisão de layout em celular nem em aparelho físico).
- [ ] **Futuro**: sincronização entre dispositivos exigiria backend e autenticação remota — decisão adiada de
      propósito ("não precisa ter banco de dados ainda").

---

## 11. Linha do tempo dos commits

| Commit | Data | Resumo |
| --- | --- | --- |
| `0b003b3` | 2026-11-30 | Primeira versão do SetTrack com PWA, editor de treinos e evolução |
| `1d752c8` | 2026-11-30 | Evita dados pessoais e arquivos sensíveis no repositório |
| `2072194` | 2026-11-30 | Registra a regra de confirmação antes de publicar no GitHub |
| `1be3ba3` | 2026-11-30 | Contas locais, aba Conta, questionário de perfil e limite de tentativas |
| `3c9ac33` | 2026-12-01 | Foto de perfil na conta, textos de aquecimento e esta documentação |
| (este commit) | 2026-12-01 | Rascunho do questionário em sessionStorage e actions do Pages atualizadas |

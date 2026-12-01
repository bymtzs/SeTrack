# SetTrack

Aplicativo web (PWA) para registrar treinos de musculação: montar treinos com exercícios e séries, executar a
sessão com cronômetro de descanso, registrar cargas e repetições e acompanhar a evolução ao longo do tempo.

- **Funciona offline** e pode ser instalado na tela inicial (manifest + service worker).
- **Todos os dados ficam no dispositivo** (IndexedDB). Não há servidor, conta na nuvem nem banco remoto.
- **Contas locais**: cada conta tem seu próprio banco isolado no navegador, além do modo "sem conta".
- Interface em português, tema escuro e layout responsivo (barra lateral no desktop, navegação inferior no celular).

**Site publicado:** https://bymtzs.github.io/SeTrack/

## Rodar localmente

Requisitos: [Git](https://git-scm.com) e [Bun](https://bun.sh).

```bash
git clone https://github.com/bymtzs/SeTrack.git
cd SeTrack
bun install
bun run dev      # abre em http://127.0.0.1:5173
```

Outros comandos:

```bash
bun run build      # build de produção em dist/
bun run preview    # serve o build local
bun run typecheck  # apenas checagem de tipos
```

> No Git Bash (Windows), para gerar o build com o mesmo caminho do GitHub Pages:
> `MSYS2_ENV_CONV_EXCL='VITE_BASE_PATH' VITE_BASE_PATH=/SeTrack/ bun run build`

## Documentação

Stack, estrutura de arquivos, modelo de dados, segurança, problemas já resolvidos, publicação e como retomar o
projeto depois de formatar o computador: **[DOCUMENTACAO.md](DOCUMENTACAO.md)**.

## Tecnologias

React 19 + TypeScript, Vite, Tailwind CSS, React Router (`HashRouter`), IndexedDB, WebCrypto (PBKDF2-SHA256) e
GitHub Pages via GitHub Actions.

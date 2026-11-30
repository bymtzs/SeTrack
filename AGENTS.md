# Instruções do projeto SetTrack

## Publicação no GitHub: sempre pedir confirmação

- Nunca executar `git commit`, `git push`, criação/alteração de repositório, ativação de GitHub Pages ou qualquer ação que altere o repositório remoto sem confirmação explícita do usuário.
- O fluxo padrão é: implementar e testar localmente → apresentar o resultado → perguntar se pode publicar → só publicar após um "sim" claro.
- Se o usuário aprovar uma alteração específica, essa aprovação vale apenas para aquela alteração; a próxima publicação exige nova confirmação.
- Ajustes locais que não vão para o GitHub (build, testes, arquivos não rastreados) podem ser feitos normalmente durante a implementação.

## Cuidados com dados

- Não versionar dados pessoais, backups do app, `.env`, chaves ou logs.
- Identidade dos commits: e-mail noreply do GitHub, sem expor e-mail real.

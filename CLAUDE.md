# Amigo Secreto — contexto

Web app de amigo secreto de Natal para a família do Raphael. Requisitos, decisões, modelo de dados e ordem de
implementação: `docs/plano.md`. Leia antes de implementar.

## Stack

- Angular 22 (standalone, sem SSR), Bootstrap 5, Firebase (Auth por e-mail e senha, Firestore, Hosting), sem Cloud
  Functions.
- Projeto Firebase `playground-fa14b`, conta pessoal do Raphael.
- Interface em português; código e comentários em inglês.

## Comandos

- `npm run dev`: emuladores de Auth e Firestore (projeto `demo-secret-santa`) e `ng serve`. No VS Code, a task
  "App: dev (emuladores + ng serve)" ou a configuração de execução "App + emuladores (Chrome)". Antes de subir, oferece
  matar o emulador que ficou preso nas portas. Sobe com o grupo de exemplo de `scripts/seed-emulator.mjs` (código, senhas e
  links aparecem no terminal); `npm run dev:empty` sobe vazio.
- `npm test`: testes unitários (Vitest pelo Angular).
- `npm run test:rules`: regras do Firestore no emulador.
- `npm run deploy`: build de produção e deploy das regras e índices do Firestore (banco `quem-tirou-quem`) e do site
  `https://quem-tirou-quem.web.app`.
- `npm run lint`, `npm run format`.

O Node do shell do Claude é o 22.22.1, que o Angular CLI recusa: prefixe com
`export PATH=/Users/raphaelsoares/.nvm/versions/node/v24.16.0/bin:$PATH`.

## Credenciais — regra rígida

O gcloud desta máquina está logado na conta de trabalho (LATAM). Toda chamada da CLI do Firebase leva
`GOOGLE_APPLICATION_CREDENTIALS=/no-default-credentials` e um `CLOUDSDK_CONFIG` vazio (os scripts do `package.json` já
levam), e toda chamada a um projeto real leva `--project playground-fa14b`.

## Convenções

- 4 espaços, 140 colunas, Prettier ao salvar.
- O domínio (código do grupo, sorteio) é TypeScript puro, com testes unitários.
- As regras do Firestore são a fronteira de segurança e têm testes no emulador.

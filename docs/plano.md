# Amigo Secreto — plano

Combinado com o Raphael em 27/nov/2026. Web app simples para o amigo secreto de Natal da família, feito em 1,5 a 2 dias.

## Requisitos

- **Qualquer pessoa pode ser administrador.** Cria um grupo com nome, código e senha. O código é sugerido a partir do nome
  (`Natal Família Soares` → `natal-familia-soares`) e pode ser editado. Para voltar ao grupo, entra com código e senha.
  A mesma pessoa pode administrar um grupo e participar de outro.
- O administrador adiciona os participantes por **nome e telefone**. O telefone é o WhatsApp de quem **recebe** o link:
  para a mãe idosa, o da filha; para a criança, o da mãe. O telefone é **opcional** (27/nov): sem ele, o administrador
  copia o link ou abre o WhatsApp para escolher o contato. Um participante pode **receber no WhatsApp de outro** (28/nov), mesmo sem número de
  nenhum dos dois: copiar ou enviar leva juntos os links de todos daquele WhatsApp.
- **Restrições** por participante: "pode tirar todos", "todos, menos…" ou "somente…".
- **Sorteio** feito pelo administrador. Depois dele, o grupo trava; mudar participantes ou restrições exige refazer o
  sorteio, que gera links novos. O WhatsApp de cada participante continua editável depois do sorteio (27/nov): ele não faz parte
  do resultado, só diz para onde vão as mensagens.
- Cada participante recebe um **link único** pelo WhatsApp, enviado pelo administrador. O envio junta numa mensagem
  todos os links do mesmo telefone.
- No primeiro acesso, o participante **cria uma senha** e vê quem tirou. Na mesma tela, informa **o que quer ganhar** e
  vê o que o amigo dele quer ganhar.
- O aparelho lembra os links desbloqueados: ao voltar, não pede a senha. Em outro aparelho, pede. Um aparelho pode
  guardar vários links (a filha que cuida do link da mãe).
- O administrador vê, para cada participante: **senha criada**, **viu o amigo secreto** e **informou o presente**, com
  um botão "Lembrar" que abre o WhatsApp com a cobrança e o link.
- O administrador pode **pedir nova senha** para um participante: o hash é apagado e a pessoa cria outra senha no mesmo
  link, sem refazer o sorteio.

## Decisões

| Decisão | Por quê |
|---|---|
| Angular 22, Firestore, Firebase Auth e Hosting, sem Cloud Functions | Mesma stack do Organizi, que o Raphael revisa com facilidade. Sem Functions, o app roda no plano gratuito Spark |
| Projeto Firebase `playground-fa14b` | Escolha do Raphael. O Firestore nunca tinha sido ativado nele, então não há regras de outro app a sobrescrever |
| Senha do participante como hash PBKDF2 com salt, guardada no documento do link e conferida pelo app | O grupo é de família e de brincadeira. A senha impede que um parente com o link vazado veja o resultado pelo app; não resiste a quem inspecionar o tráfego do navegador, e isso foi aceito. Em troca, o administrador consegue redefinir a senha sem refazer o sorteio, o que importa mais porque o presente pode já ter sido comprado |
| O aparelho guarda que o link foi desbloqueado, nunca a senha | A senha não fica em lugar nenhum: nem no aparelho, nem no banco, nem com o administrador. A marca do aparelho vale só para o hash atual: depois de "pedir nova senha", o aparelho que já tinha aberto o link também pede a senha nova |
| Administrador = uma conta de e-mail e senha do Firebase Auth por grupo, com e-mail montado a partir do código | As regras do Firestore só reconhecem quem fez a requisição pelo login. O Firebase Auth guarda a senha como hash, limita tentativas e garante que o código é único (não existem duas contas com o mesmo e-mail). A pessoa nunca vê o e-mail |
| Código do grupo: `a-z`, `0-9` e hífen, de 3 a 40 caracteres, sem hífen no começo, no fim ou repetido | Precisa ser válido como parte local de um e-mail (até 64 caracteres, RFC 5321). O campo corrige enquanto a pessoa digita, em vez de mostrar erro |
| Código repetido: o app avisa e sugere o próximo livre (`natal-familia-2`) | A unicidade vem da criação da conta no Firebase Auth. No emulador, a segunda criação responde `EMAIL_EXISTS` (27/nov). A confirmar em produção: se a proteção contra enumeração de e-mails esconder esse erro, a verificação passa a usar um documento público que diz só se o código existe |
| O painel do administrador nunca mostra os pares | O administrador também pode participar. Ele tem acesso aos pares no banco, mas não os vê por acidente |
| Senha do administrador com no mínimo 6 caracteres; a do participante, com no mínimo 4 | 6 é o mínimo do Firebase Auth; a do participante é nossa, e senha curta ajuda quem não lida bem com tecnologia |
| A senha de quem organiza fica no `sessionStorage` da aba, ao criar o grupo e ao entrar nele, e sai ao clicar em Sair (27/nov) | Sugestão do Raphael: assim o painel "Guarde o acesso" envia pelo WhatsApp ou baixa em arquivo o código com a senha. Fechar a aba apaga. O risco é pequeno: quem lê o `sessionStorage` daquela aba já leria o que se digita nela |
| Endereço do app: `https://quem-tirou-quem.web.app`, um site próprio no `playground-fa14b` (28/nov) | Escolha do Raphael, por ser fácil de ler. `amigo-secreto`, `amigosecreto`, `amigo-secreto-familia`, `nosso-amigo-secreto` e `migo-secreto` já eram de outros projetos. O site `amigo-secreto-da-familia`, criado antes da escolha, ficou sem uso no mesmo projeto |
| Firestore no banco nomeado `quem-tirou-quem`, em `nam5` (EUA), e não no `(default)` (28/nov) | Foi como o banco foi criado no console. O primeiro banco de um projeto fica na cota gratuita qualquer que seja o nome (documentação de preços do Firebase). A distância dos EUA acrescenta pouco a um app deste tamanho. O app, o emulador e o deploy usam o mesmo nome |
| Administrador que esquece a senha: o Raphael resolve pelo console | O e-mail é de mentira, então não há "esqueci minha senha". A tela de criação oferece enviar código e senha para o próprio WhatsApp |
| Visual segue o da primeira tentativa (`secret-santa-frontend-web-app`): degradê rosa-menta, vermelho como cor principal, títulos em negrito sem serifa, cartões brancos com sombra, "como funciona" em 3 passos no início (27/nov) | Escolha do Raphael, que achou fraca a primeira versão própria (creme, verde e serifa). O resultado do participante fica escondido num presente que se toca para abrir, porque o celular pode ser compartilhado |
| Participantes entram numa lista editável no lugar, como no migosecreto.com: Enter salva e abre o próximo, o nome se corrige no próprio campo, e o WhatsApp e as restrições abrem numa linha que se expande, salvando a cada mudança (27/nov) | Pedido do Raphael: cadastrar a família tem de ser rápido. Remover não pede confirmação, porque antes do sorteio não há nada a perder, exceto o presente de quem já tinha contado antes de um sorteio desfeito |
| O desejo de cada participante nasce quando ele entra no grupo, não no sorteio | Desfazer o sorteio apaga os links (e as senhas), mas mantém o que cada um pediu de presente |
| Limite de tamanho do build em 1,4 MB (aviso) e 1,5 MB (erro), no lugar de 500 kB e 1 MB | O Firebase (Auth e Firestore) leva o pacote inicial a ~1,1 MB, ~257 kB comprimidos (27/nov); os ícones do Bootstrap somam ~50 kB. Dividir em rotas preguiçosas não ajuda: quase toda tela usa o Firestore |

## Dados (Firestore)

O administrador de um grupo é a conta do Firebase Auth com o e-mail `{código}@secret-santa.invalid`. As regras conferem o
e-mail, não o uid: se o Raphael precisar recriar a conta de um administrador que esqueceu a senha, o grupo continua dele.
O domínio `.invalid` é reservado e nunca recebe e-mail (RFC 2606).

```
groups/{code}     Grupo: nome, participantes com restrições, pares, situação (rascunho | sorteado).
                  Só o administrador do código lê e grava.
links/{token}     Um por participante; o id é o código secreto do link. groupCode, nome do grupo, do participante e de
                  quem ele tirou, wishId (o próprio) e receiverWishId, passwordSalt, passwordHash, passwordSetAt e
                  viewedAt (null enquanto não existem).
                  Quem tem o link lê. O participante cria a senha só quando ela está vazia e marca que viu só depois
                  dela, com a hora do servidor. O administrador cria, apaga, lista os do grupo e limpa a senha.
wishes/{id}       groupCode, text (até 1.000 caracteres) e updatedAt. O id é aleatório, conhecido só pela própria
                  pessoa, por quem a tirou e pelo administrador. Quem conhece o id lê e edita o texto; o administrador
                  cria, apaga e lista os do grupo para mostrar o status.
```

Limites aceitos: quem tem o link de alguém pode marcar "viu" sem saber a senha, e o administrador, que tem todos os
links, pode agir como qualquer participante. As regras não têm como impedir isso sem login dos participantes.

## Sorteio

- Quem dá → quem recebe, respeitando as restrições. **Ninguém tira a si mesmo**, nem quando aparece num "Somente…".
- **Roda única** (pedido do Raphael em 27/nov, no lugar de "qualquer resultado válido"): seguindo quem cada um tirou,
  a roda passa por todos antes de voltar a quem começou, sem rodas menores dentro. É um ciclo hamiltoniano sobre os
  sorteios permitidos, achado por busca com retrocesso em ordem aleatória. O resultado não é exatamente uniforme entre
  as rodas possíveis, mas qualquer uma pode sair.
- O app avisa quando o sorteio é impossível, com o motivo quando há um simples: alguém não pode tirar ninguém,
  ninguém pode tirar alguém, ou as restrições separam o grupo em partes que não se fecham numa roda.
- **Resultado forçado:** quando, em toda roda possível, alguém só pode tirar uma pessoa, o app avisa: aí não há
  sorteio, e quem configurou sabe o resultado.
- Limite conhecido: a busca é exponencial no pior caso. Antes dela, o app confere que todos se alcançam pelos sorteios
  permitidos, o que resolve na hora o caso de famílias que não se tiram de volta. Medido em 27/nov: 30 pessoas em
  casais que não se tiram, 81 ms; duas famílias de 10 sem volta, 0 ms. Um grupo grande, com muitas restrições e
  impossível por outro motivo, ainda pode demorar [I: não encontrei um caso assim, mas não está descartado].

## Ordem de implementação

1. Esqueleto: Angular, Prettier (4 espaços, 140 colunas), editorconfig, Firebase e emulador. **Feito em 27/nov.**
2. Código do grupo e sorteio com restrições, com testes unitários. **Feito em 27/nov** (`src/app/domain/`).
3. Regras do Firestore, com testes no emulador. **Feito em 27/nov** (`firebase/firestore.rules`, `test/rules/`).
4. Telas do administrador. **Feito em 27/nov** (`src/app/pages/`), conferido no navegador com o emulador: criar o grupo,
   código repetido, entrar com senha errada e certa, participantes com WhatsApp compartilhado e restrições, aviso de
   resultado forçado, sorteio, mensagens agrupadas, acompanhamento ao vivo, nova senha e desfazer o sorteio.
5. Telas do participante. **Feito em 27/nov** (`src/app/pages/link/`, "Meus amigos secretos" no início), conferido no
   navegador com o emulador: criar a senha (e recusar a curta), ver quem tirou, contar o presente, ver o presente de
   quem tirou, abrir de novo sem senha, esquecer no aparelho, senha errada e certa, senha nova depois do pedido do
   administrador (o sorteio e o presente continuam) e link inexistente.
6. Deploy e teste com 2 ou 3 pessoas antes de mandar para a família. **Deploy feito em 28/nov** em
   `https://quem-tirou-quem.web.app` (`npm run deploy`); falta o teste com 2 ou 3 pessoas.

## Pendências do Raphael

- Confirmar em produção que criar um grupo com um código que já existe mostra o aviso de código repetido (a proteção
  contra enumeração de e-mails do Firebase pode esconder esse erro).
- Data em que a família precisa receber os links.

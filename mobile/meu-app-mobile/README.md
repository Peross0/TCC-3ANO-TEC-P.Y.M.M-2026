# ConectaFácil Mobile

Aplicativo Expo para Android, iOS e Web.

## Executar

```bash
npm install
npx expo start
```

## Estrutura

- `app/`: telas e rotas do Expo Router. O grupo `(tabs)` contém as telas da navegação principal.
- `assets/images/`: logos e imagens usados pelo app e pela configuração Expo.
- `components/layout/`: componentes estruturais compartilhados, como o cabeçalho.
- `components/jobs/`: componentes de vagas.
- `components/messages/`: componentes de mensagens.
- `components/modals/`: menus e modais.
- `constants/`: tema e valores compartilhados.
- `context/`: estado compartilhado da sessão.
- `lib/`: acesso à API e armazenamento local.
- `.vscode/` e `.claude/`: configurações locais das ferramentas de desenvolvimento.

As telas continuam dentro de `app/` para preservar as rotas automáticas do Expo Router.

Em Configurações > Acessibilidade, é possível selecionar paletas para protanopia, deuteranopia ou tritanopia. A opção é aplicada às cores de destaque do app e sincronizada com a conta.

Web e mobile devem apontar `EXPO_PUBLIC_API_URL` para a mesma API, terminada em `/api`; em dispositivos físicos, o endereço precisa ser acessível pela rede do dispositivo. Em produção use HTTPS e configure a URL antes do build. O banco SQLite e `DOCUMENT_UPLOAD_DIR` do backend precisam estar em volumes persistentes, não apenas no sistema de arquivos temporário de um contêiner.

O token de sessão é mantido no SecureStore do dispositivo; na inicialização o app consulta a API novamente e permite tentar de novo caso ela esteja indisponível. Perfis, imagens, documentos, vagas, interesses, mensagens e preferências dependem dos dados persistidos no backend. Arquivos selecionados são enviados ao servidor; a cópia temporária usada para abrir um documento é baixada novamente quando necessário.

A recuperação sem sessão usa o endpoint existente `/auth/reset-password` e confirma a nova senha pelo login. Um fluxo que permite alterar a senha apenas com o e-mail, sem comprovar a identidade, expõe as contas a tomada por terceiros; eliminar esse risco exige alterações no backend e um processo de verificação.

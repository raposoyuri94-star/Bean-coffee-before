# Bean Maputo

Site do café com menu, galeria, localização e pedidos pelo WhatsApp.

## Desenvolvimento

```sh
npm ci
npm run dev
```

Abra `http://127.0.0.1:5174/`. Este endereço evita confundir o projeto com outra
aplicação em `localhost:5173`.

## Estrutura

- `src/BeanPage.tsx`: composição da página inicial e estado do pedido.
- `src/data/menu.ts`: categorias, pratos, IDs permanentes e preços numéricos em
  MT.
- `src/menu/MenuSection.tsx`: apresentação das categorias e dos pratos.
- `src/menu/useMenuCarousel.ts`: navegação, gestos e altura do menu, incluindo
  as correções para Safari.
- `src/order.ts` e `src/useOrderCart.ts`: catálogo, cálculos, mensagem e
  armazenamento do pedido.
- `src/OrderDialog.tsx` e `src/QuantityControl.tsx`: resumo e controlos de
  quantidade.
- `src/SiteHeader.tsx`: navegação partilhada e menu móvel.
- `src/GalleryPage.tsx`: galeria e ampliação de fotografias.
- `src/index.css`: tema, tipografia e estilos globais. Os restantes estilos
  ficam junto do componente ou página correspondente.
- `assets/originals/`: imagens de origem; `public/`: versões otimizadas
  publicadas.
- `tests/order.test.ts`: regras de preços, pedidos, recuperação de dados e
  WhatsApp.
- `tests/browser/`: verificações da experiência no Chromium e no WebKit com
  dimensões de iPhone.

## Editar o menu

Cada prato tem `id`, `name`, `description` e `price`. O preço é um número, por
exemplo `price: 430`, sem texto `MT` nem separadores de milhares. A formatação é
feita apenas na apresentação.

Mantenha o `id` quando alterar o nome, a descrição ou o preço. Use o mesmo ID
para o mesmo prato repetido em dois grupos; use IDs diferentes para variantes.
IDs repetidos com dados diferentes ou preços inválidos impedem a criação do
catálogo.

As quantidades ficam no `sessionStorage` da aba e sobrevivem a recarregamentos e
visitas à galeria. Pedidos antigos são migrados para os IDs permanentes com os
preços atuais. Nome e observações não são guardados.

## Número do WhatsApp

O número público do café está em `VITE_WHATSAPP_NUMBER` no ficheiro `.env`,
incluído no repositório para funcionar localmente e no site publicado. Use o
número internacional com indicativo do país. Depois de o alterar, reinicie o
servidor ou faça um novo build.

`.env.local` permite substituições apenas locais e não é publicado. Um valor
vazio nesse ficheiro também substitui o número de `.env`. `.env.example` explica
esta configuração.

O cliente escolhe os itens e revê o pedido. O botão abre a conversa com a
mensagem preenchida; o cliente ainda precisa de a enviar no WhatsApp. Abrir a
conversa não confirma o pedido. Sem um número válido, o botão continua visível
mas fica desativado. Não existe número alternativo.

## Reservas de mesas

O botão «Reservar uma mesa» abre o formulário de reservas da aplicação Nexzo numa
janela por cima do site (com Ctrl/Cmd-clique, ou sem JavaScript, abre a página de
reservas). As reservas aparecem logo no painel do restaurante.

- `VITE_BOOKING_SLUG` in `.env` identifies Bean: `bean-coffeeshop-5a049e`.
- `VITE_BOOKING_APP_URL` in `.env` uses `https://reservas.nexzoagency.co`
  for production builds, including GitHub Pages. No repository variable is required.
- `.env.development` overrides the address with `http://localhost:3000` for local
  development. Use `.env.development.local` with the public address if you want
  to preview real bookings locally.
- Without an app address or restaurant slug, the reservation button is hidden.

As cores e os cantos da janela vêm do painel do restaurante («Ligar ao site»).

## Chatbot de IA do website

O botão «Fale com o Bean» aparece na página inicial e na galeria. O assistente
usa o menu real (`src/data/menu.ts`) e informações públicas do Bean. Mantém a
conversa apenas em memória na aba e não cria reservas, consulta disponibilidade,
recebe pagamentos ou acede a dados privados. Os links do chat abrem o menu e,
quando configurada, a aplicação de reservas.

Para executar localmente (Node 22.18 ou superior):

1. Copie `.env.server.example` para `.env.server.local`.
2. Defina `OPENAI_API_KEY` nesse ficheiro, apenas no servidor. Nunca use um prefixo
   `VITE_` para uma chave secreta. `OPENAI_MODEL` permite escolher o modelo.
3. Execute `npm run dev:chat` numa consola e `npm run dev` noutra.

O Vite encaminha `/api/website-chat` para a porta 3001. Sem chave, a interface
mostra que o assistente está indisponível; não simula respostas de IA.
As mensagens são enviadas à OpenAI, com `store: false`; a aplicação não mantém
histórico no disco. [Documentação da Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create).

GitHub Pages aloja apenas o website. Publique `server/chat.mjs` e os módulos de
menu que importa num serviço Node, execute o comando `npm run dev:chat`, e defina
`CHAT_HOST=0.0.0.0`, `CHAT_PORT` conforme o alojamento, `OPENAI_API_KEY` e
`CHAT_ALLOWED_ORIGINS` com a origem exata do website (sem caminho). Configure a
variável de repositório `CHAT_API_URL` com o URL HTTPS completo do endpoint,
por exemplo `https://chat.exemplo.com/api/website-chat`, e volte a publicar.
`VITE_CHAT_API_URL` também permite configurar o endpoint noutros builds.

O servidor valida mensagens, limita tamanhos e chamadas, e usa um timeout.
O limite por IP é em memória, por processo; atrás de um proxy, os visitantes
partilham o limite do proxy. Para produção com mais tráfego, configure limites
no gateway antes de aumentar instâncias. CORS restringe navegadores, mas não
autentica clientes. Os testes usam respostas simuladas e não gastam créditos:
`npm run test:chat` e `npx playwright test tests/browser/chat.spec.ts`.

## Verificação e publicação

Instale os navegadores de teste uma vez:

```sh
npx playwright install chromium webkit
```

Depois execute:

```sh
npm run check
```

Este comando verifica lint, testes das regras de pedidos, build de produção e
testes de navegador. Os testes abrem uma pré-visualização isolada em
`127.0.0.1:4175`, sem usar o servidor de desenvolvimento. Os links do WhatsApp
são intercetados e não enviam mensagens.

Os testes do menu cobrem mudanças de categoria no fundo da lista, gestos
mantidos, movimento vertical, teclado, redimensionamento e ecrãs estreitos. O
WebKit simula os eventos de toque e a região de deslocamento; uma verificação
num iPhone físico continua a ser útil para gestos nativos do Safari.

O workflow `.github/workflows/pages.yml` executa estas verificações antes de
publicar no GitHub Pages, incluindo o caminho base do repositório. A galeria
também aceita acesso direto a `/galeria/`.

O próprio build gera `dist/galeria/index.html`, por isso o acesso direto à
galeria também funciona em alojamento estático sem regras de redirecionamento.
Para publicar num domínio, use a pasta `my-react-app` como raiz do projeto,
`npm run build` como comando e `dist` como pasta de saída. A configuração do
Vercel já está em `vercel.json`.

As verificações de navegador incluem cabeçalhos de 320 a 1440 px, navegação por
teclado, foco dos diálogos, fotografias e pedidos com armazenamento bloqueado.
Antes da publicação oficial, confirme com o Bean o menu, preços, horário,
morada e número WhatsApp. Estes conteúdos não são validados pelos testes.

## Dependências e ficheiros gerados

`npm audit` verifica dependências de produção e de desenvolvimento. O override
de `minimatch` mantém o linter na versão corrigida enquanto a sua dependência
indireta ainda solicita a versão anterior. O lint e o build verificam esta
compatibilidade.

`dist/`, `node_modules/` e os resultados do Playwright são gerados e ignorados
pelo Git. Os originais em `assets/originals/` são ficheiros de edição e devem
ser preservados. O PDF comercial e as fontes da apresentação ficam fora da
pasta publicada pelo site.

# Apresentação Bean Maputo

Apresentação comercial em português para a equipa Bean, com 4 páginas em formato 16:9. Mostra as páginas do projeto e explica o seu valor para a marca, a escolha do cliente, os pedidos e as visitas ao café.

- `Bean-Maputo-Apresentacao.pdf`: ficheiro final para apresentar e partilhar.
- `presentation-source.html`: fonte editável do texto e do design.
- `Roteiro-Apresentacao.md`: notas breves para quem apresenta.
- `images/`: as seis capturas utilizadas pela apresentação.

As capturas foram feitas a partir do projeto local. Os benefícios comerciais são apresentados como possibilidades a acompanhar depois da divulgação. A divulgação e a configuração de medição são propostas de próximos passos.

## Atualizar

Na raiz do repositório, com as dependências do projeto instaladas:

```powershell
node presentations/bean-maputo/capture.cjs
node presentations/bean-maputo/render.cjs
```

Os scripts usam o Playwright do projeto. Instale o Chromium uma vez com `npx playwright install chromium`, na pasta `my-react-app`. A variável `BEAN_CHROME` permite indicar outro executável Chromium. A captura inicia temporariamente o Vite em `127.0.0.1:5186` e encerra-o no fim.

A exportação verifica as imagens, o número de páginas e possíveis conteúdos fora da área útil. Não é necessário alterar nem publicar o site para gerar esta apresentação.

Por omissão, apenas o PDF é gerado. Para exportar também uma versão HTML autónoma ou imagens de revisão, execute `node presentations/bean-maputo/render.cjs --html --preview`. Estes ficheiros opcionais não são necessários ao site nem à edição da apresentação.

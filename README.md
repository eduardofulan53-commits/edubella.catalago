# Edubella — Catálogo Digital (protótipo 1)

Site estático responsivo e aplicativo web instalável (PWA). Sem dependências de programação, compilação ou instalação de bibliotecas. O catálogo utiliza os 277 modelos e 19 categorias do checklist Edubella. Novidades é um destaque independente. As fotografias e cores permanecem vazias até o cadastro de dados reais. 250 preços de referência foram transcritos das informações disponíveis no catálogo de 22/12/2026; valide-os antes de publicar. Os outros 27 estão pendentes.

## Abrir localmente
Abra `index.html` no Chrome ou Edge. Para testar o aplicativo instalável, utilize um servidor HTTPS (por exemplo, GitHub Pages) ou um servidor local. Não é necessário copiar códigos individuais.

## Publicar uma demonstração no GitHub Pages
1. Entre no GitHub e crie um NOVO repositório, por exemplo `edubella-catalogo`. Não sobrescreva o repositório do aplicativo atual.
2. Faça upload do conteúdo da pasta extraída do ZIP na raiz do repositório. Preserve a pasta `assets` com seus arquivos.
3. Na página do repositório, entre em **Settings > Pages**; escolha **Deploy from a branch**, branch **main** e pasta **/(root)**. Salve e aguarde a implantação.
4. O GitHub exibirá o endereço publicado. Não publique dados de estoque internos ou valores não confirmados. O endereço final/customizado só será configurado após validação de domínio.

## Administração — teste
Abra o botão Administração. É possível cadastrar, editar, ocultar, excluir produtos, selecionar cores, enviar uma fotografia JPG/PNG/WebP de até 10 MB, gerenciar categorias e alterar o banner. As alterações ficam neste navegador (IndexedDB). Não existe autenticação de produção ou sincronização entre dispositivos. O painel é uma demonstração — nunca use-o como administração pública definitiva.

Em Backup, exporte a base JSON (inclusive fotos) e salve-a. A importação substitui os dados locais somente após confirmação. Para alterar a versão inicial publicada, substitua a base de `catalog-data.js` com o conteúdo do backup, mantendo a declaração `window.EDUBELLA_SEED = ...;`. O próximo passo será adicionar login real, banco de dados e armazenamento de imagens de produção, para que uma alteração da equipe apareça para todos.

## Arquivos
- `index.html`: estrutura da página e painel.
- `styles.css`: identidade visual e responsividade.
- `app.js`: filtros, ampliação, administração, validação, backup e persistência local.
- `catalog-data.js`: registros iniciais do catálogo.
- `assets/`: logo fornecida pela Edubella, ícones e banner decorativo.
- `manifest.webmanifest` e `sw.js`: preparado para instalação PWA e cache offline.

## Próxima fase
Backend autenticado com permissões de administrador, banco compartilhado, armazenamento de imagens, preços e variações reais; revisão de estoque; instalação e testes no celular. Depois, integração opcional com o Ópy A1 e WhatsApp.

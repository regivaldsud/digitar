<div align="center">

<img src="docs/telas/icone.png" width="96" alt="Ícone do DIGITAR">

# DIGITAR

**Site do DIGITAR: curso gratuito de digitação com os dez dedos, programa para uso online e curso completo de Python.**

</div>

<div align="justify">

## 1 O QUE É

O DIGITAR é um curso de digitação com os dez dedos que conduz o aluno até a programação. Este repositório publica o site do DIGITAR pelo GitHub Pages e distribui o instalador para Windows na página de *Releases*. O site explica o método de aprendizagem, oferece o programa para uso direto no navegador e reúne um curso completo de Python com exemplos executáveis.

O conteúdo deste repositório é gerado: o código-fonte do programa e do site fica no repositório privado `regivaldsud/DIGITAR-app`, de onde é publicado por ferramenta própria.

## 2 O QUE FAZ

- **Página inicial**: apresenta o curso, os recursos, os sete níveis de aprendizagem e o caminho até a programação.
- **Como aprender**: explica o método de digitação com os dez dedos e a progressão das lições.
- **Programa online** (`app/`): a mesma versão do programa instalado, executada no navegador, sem cadastro.
- **Programar**: apresenta a trilha que leva o aluno a digitar símbolos e código Python.
- **Curso de Python** (`python/`): aulas em páginas próprias, com exemplos que rodam no navegador e exercícios com resposta.
- **Acervo do GitHub**: busca, por tema, repositórios, skills, agentes, plugins e servidores MCP úteis, cada um com o comando pronto para copiar.
- **Baixar**: página de download do instalador para Windows.
- **Instalação como aplicativo**: o site possui manifesto e ícones de PWA para ser adicionado à tela do celular ou do computador.

## 3 TELAS

<p align="center"><b>Figura 1 – Tela inicial</b></p>
<p align="center"><img src="docs/telas/01-tela-inicial.png" width="900" alt="Tela inicial"></p>
<p align="center"><sub>Fonte: captura de tela do DIGITAR (2026).</sub></p>

## 4 COMO INSTALAR

O site está em **https://regivaldsud.github.io/digitar/** e o programa online em **https://regivaldsud.github.io/digitar/app/**; nenhum dos dois exige instalação.

Para usar sem internet no Windows 10 ou 11, baixa-se o instalador `DIGITAR_Instalador.exe` na página de *Releases* deste repositório ou instala-se pelo SIGERALL (aba APPS). Se o SIGERDIG, nome anterior do programa, estiver instalado, o instalador o substitui e mantém o progresso dos alunos.

## 5 COMO USAR

1. Abrir o site e ler a página "Como aprender".
2. Entrar no programa online ou abrir o programa instalado.
3. Criar o perfil do aluno e seguir as lições na ordem indicada.
4. Ao concluir a trilha de digitação, seguir para a trilha Programar e para o curso de Python do site.

## 6 DADOS E SEGURANÇA

O progresso dos alunos fica somente no navegador ou no computador em que o programa é usado; não há cadastro nem envio de dados pessoais. Quando o programa é aberto pelo site, um serviço de métricas próprio registra apenas contagens anônimas de visitas, tempo de permanência e etapas alcançadas; no programa instalado essa contagem não é carregada.

## 7 DESENVOLVIMENTO

Este repositório só publica o site gerado. O código-fonte, as instruções de montagem e a publicação (`node ferramentas/publicar-site.mjs`) estão no repositório `regivaldsud/DIGITAR-app`.

Recursos de terceiros usados no site: [Pyodide](https://pyodide.org) (MPL 2.0) para executar Python no navegador; o programa embute o [Apache ECharts](https://echarts.apache.org) (Apache License 2.0) e o [three.js](https://github.com/mrdoob/three.js) (MIT).

</div>

---

<div align="center"><sub>Família SIGER — abre e atualiza pelo SIGERALL.</sub></div>

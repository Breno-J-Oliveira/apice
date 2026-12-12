# Ápice

O Ápice é um app de estudos para organizar a semana, acompanhar o progresso e decidir o que revisar. Usa React, TypeScript e Vite. O Dexie armazena os dados no IndexedDB do navegador.

## Funcionalidades

- Catálogos de ENEM, Fuvest (USP) e Tecnologia, além da Área livre para as suas matérias.
- Planejamento automático e rodízio semanal opcional. Em **Semana → Organizar objetivos**, combine ENEM, TI, Fuvest e Área livre, reserve dias, defina prazos e acompanhe tarefas. Ao concluir um objetivo, ele sai das próximas sugestões; o histórico fica disponível.
- Cronômetro de estudo com sons de foco, meta semanal e acompanhamento da sequência.
- Revisão espaçada com cartões e caderno de erros para registrar questões.
- Provas cronometradas com marcação de dúvidas e histórico.
- Temas claro e escuro e backups em JSON.

## Capturas de tela

![Tela Início com botão Estudar, meta da semana e resumo](docs/imagens/inicio.png)

![Trilha Full stack na tela Conteúdos](docs/imagens/conteudos.png)

![Objetivos de estudo e checklist](docs/imagens/objetivos.png)

## Desenvolvimento

Com Node.js 20 ou superior e npm instalados, execute:

```sh
npm install
npm run dev
```

Para conferir o projeto e gerar o HTML autônomo:

```sh
npx tsc -b
npx vitest run
npx vite build -c vite.app.config.ts
```

O HTML fica em `app/index.html`. Para montar o pacote do Windows, copie esse arquivo como `Apice.html` para a mesma pasta de `Instalar Apice.bat`.

## Atalho no Windows

1. Baixe o `Apice-App.zip` na página de [Releases](https://github.com/Breno-J-Oliveira/apice/releases) e extraia os arquivos.
2. Execute `Instalar Apice.bat`. Ele copia o HTML para `%LOCALAPPDATA%\Apice` e cria o atalho **Apice** na Área de Trabalho.
3. Abra o atalho para usar o app em uma janela própria do Microsoft Edge ou do Google Chrome.

Os dados pessoais da instalação nova começam vazios. Para migrar os seus dados, abra **Configurações** na versão anterior, exporte o backup e importe o arquivo pelo mesmo menu no app novo.

## Fonte do catálogo da Fuvest

O catálogo foi montado a partir do programa oficial da Fuvest 2027, publicado no site da instituição. O programa das próximas edições pode mudar. Consulte a edição correspondente em [fuvest.br](https://www.fuvest.br/vestibular-da-usp/) e confira o [programa de 2027](https://www.fuvest.br/wp-content/uploads/fuvest2027-programa-vestibular.pdf).

## Licença

[MIT](LICENSE).

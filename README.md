# TRACKER – Localizador de objetos com tags Bluetooth

Aplicativo mobile para **localizar objetos pessoais** (mala, chaves, mochila etc.) por meio de **tags rastreadoras Bluetooth LE**.

O app foi pensado com **foco em acessibilidade** para pessoas com deficiência visual: botões grandes, textos em tamanho elevado, cores de alto contraste, vibração, beeps e um **assistente de IA por voz** que também pode ser chamado dizendo **"Tracker"**, sem tocar na tela.

> **Atenção:** o Bluetooth real, o reconhecimento de voz e o login com o Google **não funcionam no Expo Go**. É preciso instalar um *build* do app (EAS). Veja [Como executar](#como-executar).

##### Glossário

| Termo | Significado |
|-------|-------------|
| **Tag rastreadora** | Aparelho pequeno com Bluetooth, preso ou guardado em um objeto para ajudar a achá-lo |
| **Bluetooth (BLE)** | Tecnologia sem fio de curto alcance e baixo consumo, usada para falar com a tag |
| **RSSI / dBm** | Força do sinal da tag. Quanto mais perto de zero (por exemplo, -50), mais perto está a tag |
| **TOCAR** | Botão que faz o celular vibrar e apitar mais rápido quanto mais perto a tag está |
| **Assistente** | Chat por voz e texto, com IA, que responde dúvidas e executa ações no app |
| **Escuta por voz constante** | Opção em que o app fica ouvindo a palavra "Tracker" para receber pedidos por voz |
| **Visitante** | Uso sem conta: os dados ficam no celular e em uma cópia anônima na nuvem |
| **Development build / Build** | Versão do app gerada pelo EAS e instalada no celular, com os módulos nativos |
| **EAS** | Serviço da Expo que gera os builds e envia atualizações de JavaScript |
| **Servidor do assistente** | Programa separado que recebe a pergunta, consulta a IA e devolve a resposta |
| **TalkBack / VoiceOver** | Leitores de tela do Android e do iPhone |

---

## Funcionalidades

- **Tela inicial (Tracker):** carrossel horizontal com as tags cadastradas, mostrando nome, ícone, distância (Muito perto, Perto, Longe, Muito longe) e status. Bolinhas e contador ("1 de 3") indicam a tag exibida.
- **Botão TOCAR / PARAR:** o celular vibra e emite beeps conforme a força do sinal da tag. Quanto mais perto, mais rápida é a vibração e mais agudo é o beep. Para sozinho depois de 2 minutos.
- **Detalhes da tag:** botão com ícone de olho, com nome, distância (sinal em dBm) e status.
- **Adicionar tag:** busca por 15 segundos os aparelhos BLE por perto, mostra nome e proximidade, e segue para nome e ícone. Aparelhos sem nome ficam escondidos (botão MOSTRAR SEM NOME).
- **Editar tag:** nome e ícone.
- **Remover tag:** com tela de confirmação.
- **Assistente de IA (texto e voz):**
  - responde em texto e **em voz alta** (botão **VOZ**) e **repete** a resposta (botão **REPETIR** ou dizendo "repete");
  - **executa ações:** tocar, parar, medir a distância, procurar aparelhos, adicionar, renomear, trocar o ícone, remover (sempre com confirmação) e abrir telas;
  - **explica o app por voz**, de forma resumida ou detalhada, sem usar a IA ("como adicionar uma tag", "explica detalhadamente o login");
  - **adiciona tag por voz:** procura os aparelhos, lê a lista com a proximidade e cria a tag pelo número ou nome;
  - **cria conta ou entra por voz:** o app soletra o e-mail e a senha e pergunta se está certo;
  - continua **em segundo plano**: a conversa fica guardada enquanto o app estiver aberto, e as respostas recebidas com a tela fechada aparecem numa faixa escura.
- **Escuta por voz constante (opcional):** diga "Tracker" e o pedido em qualquer tela. O app responde em voz alta e, quando faz uma pergunta (sim ou não, "qual aparelho?"), ouve a resposta por 15 segundos sem precisar dizer "Tracker" de novo.
- **Primeira abertura:** tela de boas-vindas que pergunta se a pessoa quer a escuta por voz e, se aceitar, fala um resumo das funcionalidades.
- **Salvamento:** tags e configurações ficam no celular e em uma cópia na nuvem (Firebase).
- **Conta opcional:** e-mail e senha ou conta Google, para recuperar as tags depois de reinstalar o app.
- **Bipes de confirmação:** dois tons subindo e duas vibrações quando algo dá certo; um tom grave e vibração longa quando dá erro.
- **Como usar:** tela com as instruções, em seções que abrem e fecham.
- **Configurações:** vibração, som, escuta por voz e conta.

---

## Telas

| Tela | Título no app | Descrição |
|------|---------------|-----------|
| Boas-vindas | BEM-VINDO AO TRACKER | Aparece só na primeira abertura: pergunta sobre a escuta por voz |
| Início | TRACKER | Carrossel de tags, TOCAR, editar, remover e adicionar |
| Como usar | COMO USAR | Instruções de uso |
| Configurações | CONFIGURAÇÕES | Vibração, som, escuta por voz e conta |
| Assistente | ASSISTENTE | Conversa por texto e voz |
| Adicionar tag | ADICIONAR TAG | Busca e escolha do aparelho |
| Nova tag | ADICIONAR TAG | Nome e ícone da nova tag |
| Editar tag | EDITAR TAG | Edição de nome e ícone |

---

## Tecnologias

| Tecnologia | Versão | Uso |
|------------|--------|-----|
| [React Native](https://reactnative.dev/) | `0.88.1` | Base do aplicativo |
| [React](https://react.dev/) | `19.3.0` | Interface |
| [Expo](https://expo.dev/) | SDK `58` (`~58.0.26`) | Execução e ferramentas |
| [expo-dev-client](https://docs.expo.dev/versions/latest/sdk/dev-client/) | `~58.0.21` | Build de desenvolvimento |
| [expo-updates](https://docs.expo.dev/versions/latest/sdk/updates/) | `~58.0.22` | Atualizações de JavaScript (EAS Update) |
| [expo-audio](https://docs.expo.dev/versions/latest/sdk/audio/) | `~58.0.12` | Gravação da voz e beeps |
| [expo-speech](https://docs.expo.dev/versions/latest/sdk/speech/) | `~58.0.4` | Voz do app (respostas e avisos) |
| [expo-speech-recognition](https://github.com/jamsch/expo-speech-recognition) | `^58.0.1` | Escuta por voz ("Tracker") |
| [expo-asset](https://docs.expo.dev/versions/latest/sdk/asset/) | `~58.0.21` | Arquivos de som |
| [react-native-ble-plx](https://github.com/dotintent/react-native-ble-plx) | `^3.5.1` | Bluetooth |
| [Firebase](https://firebase.google.com/) | `^13.4.0` | Login (anônimo, e-mail e Google) e cópia na nuvem (Firestore) |
| [google-signin](https://react-native-google-signin.github.io/) | `^17.0.0` | Seletor de contas do Google |
| [async-storage](https://react-native-async-storage.github.io/async-storage/) | `2.2.0` | Armazenamento no celular |
| [@expo/vector-icons](https://docs.expo.dev/guides/icons/) | `^15.0.2` | Ícones (MaterialCommunityIcons) |
| [react-native-safe-area-context](https://github.com/AppAndFlow/react-native-safe-area-context) | `~5.11.1` | Respeitar os botões do celular |

---

## Estrutura do projeto

```text
.
├── App.js                  # Raiz: navegação, carregamento, sincronização e Assistente sempre montado
├── app.json                # Configurações do Expo (permissões, plugins, versão)
├── eas.json                # Perfis de build: development, preview e production
├── firestore.rules         # Regras do Firestore (cada usuário só acessa os próprios dados)
├── PRIVACIDADE.md          # Rascunho da política de privacidade
├── package.json            # Dependências e scripts
├── assets/                 # Ícones e sons (assets/beeps)
└── src/
    ├── components/
    │   ├── Navegacao.js        # Cabeçalho e BarraNav (barra inferior)
    │   ├── Cartao.js           # Cartão base reutilizável
    │   ├── Botao.js            # Botão reutilizável com variantes
    │   └── IndicadorEscuta.js  # Ícone de volume da escuta por voz
    ├── screens/
    │   ├── BoasVindas.js       # Pergunta da primeira abertura
    │   ├── TelaInicio.js       # Carrossel de tags, TOCAR e detalhes
    │   ├── DetalhesTag.js      # Janela com as informações da tag
    │   ├── Configuracoes.js    # Ajustes e conta (e-mail, Google)
    │   ├── Descricao.js        # Tela "Como usar"
    │   ├── Assistente.js       # Chat por texto e voz, ações e fila de pedidos
    │   ├── AdicionarTag.js     # Busca de aparelhos
    │   ├── NovaTag.js          # Nome e ícone
    │   ├── EditarTag.js
    │   └── ConfirmarRemocao.js
    ├── bluetooth.js        # Busca BLE, TOCAR, vibração, beeps e status
    ├── armazenamento.js    # Celular (AsyncStorage) + nuvem (Firestore), com "pendente"
    ├── firebase.js         # Configuração do Firebase e login anônimo
    ├── conta.js            # Criar conta, entrar, sair, excluir (e-mail e Google)
    ├── preferencias.js     # Vibração, som e escuta por voz
    ├── escuta.js           # Escuta por voz ("Tracker") e janela de resposta
    ├── comandoVoz.js       # Interpretação dos pedidos ouvidos
    ├── acoes.js            # Contexto das tags e comandos da IA
    ├── ajudaFuncoes.js     # Explicações do app por voz, sem IA
    ├── rascunhoConta.js    # E-mail e senha ditados (só na memória)
    ├── servidor.js         # Conversa com o servidor: timeout, nova tentativa, despertar
    ├── fala.js             # Voz do app (única, com a voz portuguesa guardada)
    ├── confirmacao.js      # Bipes de concluído e de erro
    └── theme.js            # Cores, raios de borda e fontes
```

---

## Servidor do assistente

O app **não guarda nenhuma chave de IA**. Ele conversa com um servidor separado (repositório `tracker-servidor`, hospedado no Render), que usa a API da Groq. A resposta é falada pelo próprio celular.

```text
Texto ──────────────► servidor (/ajuda) ─► IA (gpt-oss-120b) ─► texto ─► celular fala
Voz (microfone) ────► servidor (/voz) ───► Whisper: só transcreve ─► app decide:
                                           resolve sozinho OU pergunta à IA (/ajuda)
```

- **Rotas:** `GET /` (acorda o servidor), `POST /ajuda` (`{ mensagens, contexto }` → `{ texto }`) e `POST /voz` (áudio; com `somenteTranscrever=1` devolve só `{ pergunta }`). Em erro: `{ erro }`.
- **Contexto:** a cada pergunta o app envia o estado (tags, conta, rascunho e última busca). A IA escreve **comandos entre colchetes** no fim da resposta (por exemplo `[TOCAR:mala]`); o app os executa e os apaga do texto.
- **Servidor gratuito:** "dorme" quando parado. O app o acorda ao abrir, usa limite de tempo com uma nova tentativa e **fala** a espera ("Um instante, estou pensando") e os erros.
- O endereço do servidor fica na constante `API`, em `src/servidor.js`.
- **Para atualizar o servidor:** faça commit e push no repositório; o Render atualiza sozinho. Faça isso **antes** de usar uma versão nova do app que dependa de mudanças nele.
- A chave fica na variável `GROQ_API_KEY` do Render. Modelos padrão: `openai/gpt-oss-120b` (texto) e `whisper-large-v3-turbo` (voz).

---

## Como executar

### Pré-requisitos

- [Node.js](https://nodejs.org/) **22.13 ou mais novo** e npm.
- Celular **Android** (o Bluetooth, a escuta por voz e o login com o Google exigem build).
- Conta na [Expo](https://expo.dev/) para gerar builds.

### Passo a passo

1. Clone o repositório e instale as dependências:

   ```bash
   git clone <url-do-repositorio>
   cd tracker
   npm install
   ```

2. Gere o build de desenvolvimento e instale no celular (o EAS só enxerga o que está **commitado** no Git):

   ```bash
   npx eas-cli build --profile development --platform android
   ```

3. Inicie o servidor de desenvolvimento e abra o app instalado:

   ```bash
   npx expo start --dev-client
   ```

   Se o celular não encontrar o computador, use `npx expo start --dev-client --tunnel`.

### Perfis de build (`eas.json`)

| Perfil | Uso |
|--------|-----|
| `development` | Abre o launcher e depende do Metro (`expo start --dev-client`) |
| `preview` | APK independente; recebe atualizações de JavaScript com `npx eas-cli update --channel preview --message "texto"` |
| `production` | Versão de loja, com `autoIncrement` |

- Mudança **só em JavaScript** (e arquivos de som): não precisa de build novo.
- Mudança em pacote nativo, plugins ou permissões do `app.json`: suba a `version` e gere um build novo.

### Configuração de conta e Firebase

- No `app.json`, `owner` é a conta Expo. Para usar outra conta: `npx eas-cli logout`, `npx eas-cli login`, troque o `owner`, apague `extra.eas.projectId` e `updates.url`, e rode `npx eas-cli init` e `npx eas-cli update:configure`.
- **Login com o Google:** gere a keystore com `npx eas-cli credentials` (Android) e cadastre o **SHA-1** no Firebase (Configurações do projeto, app Android `com.lucaszcifsc.tracker`). Sem isso aparece `DEVELOPER_ERROR`. O ID do cliente Web fica em `src/conta.js`.
- **Firebase:** projeto `tracker-100e4`. Em Authentication, ative Anônimo, E-mail/senha e Google. Publique o `firestore.rules` no console.
- Ao trocar de conta Expo a assinatura do app muda: **desinstale o app antigo** antes de instalar o novo.

> **Dicas**
>
> - Para ver mais detalhes do Bluetooth, use o build de desenvolvimento com USB (`npx expo run:android` também funciona, com o Android Studio instalado).
> - O Expo Go abre apenas a interface: sem Bluetooth, sem escuta por voz e sem Google.

---

## Fluxo de navegação

A navegação é controlada por **estado** no `App.js`, sem biblioteca de rotas.

- A **barra inferior** dá acesso a: Configurações, Início e Como usar.
- As demais telas (Assistente, Adicionar tag, Nova tag e Editar tag) exibem uma **seta de voltar** no cabeçalho.
- Fluxo de adicionar tag: `Início → Adicionar tag → Nova tag → Início`.
- O **Assistente fica sempre montado** (escondido fora da aba dele): a conversa se mantém e ele atende pedidos de voz sem abrir a tela.
- O **toque** continua no Início e no Assistente e **para** ao ir para as outras telas.
- A **escuta por voz** funciona em qualquer tela e não troca a tela atual.

---

## Bluetooth e beeps

- A busca BLE mostra só aparelhos por perto. O TOCAR mede o sinal (média das leituras dos últimos 1,5 s) e conecta à tag para lê-lo com mais frequência.
- **Distância (texto):** Muito perto (≥ -55 dBm), Perto (≥ -70), Longe (≥ -85), Muito longe (abaixo disso). Abaixo de -92 dBm o status vira "Sinal fraco".
- **Vibração:** o intervalo vai de 250 ms (sinal -45 dBm ou mais forte) a 2000 ms (-100 dBm ou pior).
- **Beeps:** são 10 sons. Dois tons graves e longos quando o sinal está quase no limite; oito níveis intermediários, cada vez mais agudos; e uma sequência rápida de apitos agudos quando a tag está praticamente colada no celular (-50 dBm ou mais forte). Tocam a cada 2 segundos.
- Sem sinal, o app não vibra e avisa. Se não achar a tag em 10 segundos, mostra um aviso. O toque para sozinho em 2 minutos.
- Enquanto a pessoa fala com a IA, só o **beep** é pausado.
- Os limites ficam como constantes no topo de `src/bluetooth.js`.

---

## Salvamento e conta

- O **celular manda**: as tags e as preferências são gravadas no celular (AsyncStorage) e a cópia na nuvem (Firestore: `usuarios/{uid}/tags/{id}` e `usuarios/{uid}/config/preferencias`) é só um espelho.
- A nuvem trabalha em **segundo plano**. Sem internet, o app marca "pendente" e reenvia na próxima abertura. Só sincroniza quando existe algo pendente.
- **Visitante:** sem conta, o app usa um usuário **anônimo** do Firebase (a cópia não pode ser recuperada se o app for desinstalado).
- **Criar conta** (e-mail e senha ou Google): o visitante é promovido a conta e os dados continuam no lugar. **Já tenho conta:** traz as tags da conta e pergunta se os dados de visitante devem ser passados para ela.
- **Sair da conta:** os dados continuam no celular e na conta. As tags passam a ficar **só neste celular** (nada é enviado à nuvem) até entrar de novo ou criar uma conta.
- **Excluir conta:** apaga a conta e os dados dela na nuvem (pede a senha ou o Google). As tags continuam no celular, sem cópia na nuvem.
- O `firestore.rules` limita cada usuário aos próprios dados e cada documento a 30 campos.

---

## Acessibilidade

- Botões grandes e com área de toque ampliada.
- Textos grandes e em negrito, com alto contraste (amarelo, preto, vermelho e azul).
- Rótulos de acessibilidade (`accessibilityLabel`) nos botões, por exemplo "Tocar a tag chaves".
- Avisos que mudam na tela (distância e status) são lidos pelo leitor de tela.
- Vibração e beeps conforme a distância, além dos bipes de concluído e de erro.
- Assistente por voz com resposta falada, opção de repetir e escuta por "Tracker".

---

## Ajustes rápidos

| O que ajustar | Onde |
|---------------|------|
| Tamanho do botão TOCAR e do olho | Constantes no topo de `src/screens/TelaInicio.js` |
| Altura da barra de navegação | `EXTRA_EMBAIXO` em `src/components/Navegacao.js` |
| Endereço do servidor da IA | `API` em `src/servidor.js` |
| Limites de distância, vibração e beeps | Constantes no topo de `src/bluetooth.js` |
| Sensibilidade do beep "extremamente perto/longe" | `RSSI_BEEP_EXTREMO_PERTO` e `RSSI_BEEP_EXTREMO_LONGE` em `src/bluetooth.js` |
| Tempo de silêncio da escuta por voz | `SILENCIO_FECHA_MS` em `src/escuta.js` |
| ID do cliente Web do Google | `GOOGLE_WEB_CLIENT_ID` em `src/conta.js` |

---

## Limitações atuais

- O Bluetooth real, a escuta por voz e o login com o Google só funcionam em build próprio, não no Expo Go.
- A **distância é uma estimativa** feita pela força do sinal: paredes, o corpo e metais a enfraquecem. O app **não mostra a bateria** da tag.
- Só aparelhos **BLE** que estão por perto e anunciando aparecem na busca. Fones, caixas de som, TVs e aparelhos já conectados ao celular, em geral, não aparecem.
- O assistente precisa de **internet**. O servidor é gratuito e pode demorar cerca de 1 minuto na primeira pergunta.
- A escuta por voz só funciona com o app aberto e a tela ligada, e gasta mais bateria.
- Criar conta, entrar, excluir e sincronizar exigem internet.
- A lista de contas do Google é uma tela do Android: o app não lê os e-mails; a pessoa usa o TalkBack para escolher.

---

## Próximos passos

- [x] Reconhecimento de voz e resposta falada do assistente (via servidor).
- [x] Bluetooth real: busca, conexão, distância por sinal, vibração e beeps.
- [x] Persistir as tags (celular e nuvem).
- [x] Conta opcional (e-mail e Google) e escuta por voz constante.
- [ ] Falar o e-mail Google conectado após o login.
- [ ] Atalhos locais (sem IA) para "para", "toca a mala" e "quais são minhas tags".
- [ ] Escolher o ícone por voz ao criar a tag.
- [ ] Publicar na Play Store (política de privacidade em `PRIVACIDADE.md`).

---

## Histórico de desenvolvimento

O projeto foi construído ao longo de cinco períodos:

| Período | O que foi feito |
|---------|-----------------|
| **1º** | Definição do tema e inicialização do wireframe. |
| **2º** | Uso de comando de terminal para garantir que todos usem as mesmas versões do Expo; inserção da primeira versão da IA no app; retrocesso do app. |
| **3º** | Ajustes do layout e do wireframe; acessibilidade na parte estética; início de algumas funções, principalmente a parte do Bluetooth; criação do README. |
| **4º** | Configurações do assistente ajustadas; correção da IA e melhoria das suas funções. |
| **5º** | Mais atualizações do app, como ajuste no Bluetooth; novas funcionalidades no app em geral; correção de erros gerais. |

---

## Status do projeto

🚧 **Protótipo acadêmico em desenvolvimento** (versão `1.3.1`).

| Item | Situação |
|------|----------|
| Interface e navegação | ✅ Funcionando |
| Assistente por texto e voz | ✅ Funcionando (precisa de internet) |
| Cadastro, edição e remoção de tags | ✅ Funcionando |
| Salvar tags no celular e na nuvem | ✅ Funcionando |
| Bluetooth real, vibração e beeps | 🔧 Em teste (só em build próprio) |
| Escuta por voz ("Tracker") | 🔧 Em teste |
| Conta com e-mail e Google | 🔧 Em teste (Google exige o SHA-1 no Firebase) |

> Por ser um protótipo, **não use o aplicativo como único meio** de localizar objetos importantes.

## Guia rápido para o usuário

1. **Abra o aplicativo.** Na primeira vez, ele pergunta se você quer ativar a escuta por voz.
2. **Para cadastrar um objeto**, aperte adicionar (ou diga "adicionar uma tag"), aproxime a tag do celular, escolha o aparelho, dê um nome e escolha um ícone.
3. **Passe de uma tag para outra** deslizando o carrossel. O contador (por exemplo, "1 de 3") mostra qual tag está na tela.
4. **Para achar um objeto**, escolha a tag dele e aperte **TOCAR**. Siga a vibração e os beeps: quanto mais rápidos e agudos, mais perto você está. Aperte **PARAR** para encerrar.
5. **Para ver os detalhes**, aperte o botão com o **ícone de olho**: nome, distância (em dBm) e status.
6. **Por voz**, com a escuta ligada, diga "Tracker" e o pedido, por exemplo "Tracker, toca a mala". Ou abra o **Assistente** (botão do robô) e fale ou escreva.
7. **Para proteger os dados**, crie uma conta em Configurações, em CONTA (OPCIONAL).
8. **Quer rever as instruções?** Use **COMO USAR** na barra de baixo.

## Dicas para usar com leitor de tela

Os botões do aplicativo têm rótulos de acessibilidade (por exemplo, "Tocar a tag chaves"), então funcionam com o leitor de tela do celular.

- **Android:** ative o **TalkBack** em *Configurações > Acessibilidade*.
- **iPhone:** ative o **VoiceOver** em *Ajustes > Acessibilidade*.
- Com o leitor ligado, **toque uma vez** para ouvir o botão e **toque duas vezes** para ativá-lo.
- O assistente fala as próprias respostas. Se o leitor de tela e a voz do assistente falarem ao mesmo tempo, desligue a voz do assistente no botão **VOZ**.
- Ao entrar com o Google, a lista de contas é do Android: use o TalkBack para ouvir os e-mails e tocar duas vezes no que quiser.
- Para letras ainda maiores, ajuste o tamanho da fonte nas configurações de acessibilidade do celular.

## Permissões do aplicativo

Declaradas no `app.json`.

| Permissão | Plataforma | Para que serve |
|-----------|------------|----------------|
| Microfone (`RECORD_AUDIO`) | Android e iOS | Gravar a voz no Assistente e ouvir "Tracker" na escuta por voz |
| Reconhecimento de voz | iOS | Entender o que você diz depois de falar "Tracker" |
| `BLUETOOTH`, `BLUETOOTH_ADMIN`, `BLUETOOTH_SCAN`, `BLUETOOTH_CONNECT` | Android | Encontrar, conectar e tocar as tags |
| `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` | Android | Exigidas pelo Android para a varredura Bluetooth; o app não usa a sua localização para outro fim |
| `VIBRATE` | Android | Vibração do TOCAR e dos avisos |
| `MODIFY_AUDIO_SETTINGS` | Android | Tocar os beeps e a voz |
| Bluetooth sempre ativo (`bluetoothAlwaysPermission`) | iOS | Encontrar e tocar os seus rastreadores |

Se você negar uma permissão sem querer, ative-a de novo nas configurações do celular, na página do aplicativo.

## Privacidade e dados

O texto completo (rascunho) está em [`PRIVACIDADE.md`](PRIVACIDADE.md). Resumo:

- O aplicativo **não guarda nenhuma chave de IA**; ela fica somente no servidor.
- No **assistente**, o texto das perguntas, o estado das tags (nomes e se estão tocando) e o histórico recente da conversa vão ao servidor do projeto, que usa a API da Groq. Ao usar o botão do microfone, o **áudio** vai ao servidor para ser transcrito. Evite dizer dados pessoais sensíveis.
- **Escuta por voz constante (desligada por padrão):** o microfone fica aberto enquanto o app está aberto. Se o celular não reconhecer a fala no próprio aparelho, o **áudio é enviado ao Google**.
- **Senhas ditadas por voz** passam pelo servidor de IA para serem entendidas, mas não ficam no histórico do app. Use por sua conta e risco.
- As **tags** e as **preferências** ficam no celular e em uma cópia na nuvem (Firebase). Sem conta, a cópia é anônima.
- Com conta, ficam guardados também o seu e-mail (e a conta Google, se usada).
- **Excluir conta** apaga a conta e os dados dela na nuvem.
- O backup automático do Android está desligado para o Tracker.
- O **Bluetooth** é usado só para falar com as tags e funciona sem internet.
- A localização é pedida apenas porque o Android exige essa permissão para procurar aparelhos Bluetooth.

## Compatibilidade

| Item | Situação |
|------|----------|
| Android com build próprio | Bluetooth real, escuta por voz e login com o Google (em teste) |
| Android com Expo Go | Só a interface: sem Bluetooth, sem escuta por voz e sem Google |
| iOS | Não testado; exigiria build próprio e conta de desenvolvedor da Apple |
| Emuladores | Interface e assistente funcionam; o Bluetooth real normalmente não |
| Leitores de tela (TalkBack e VoiceOver) | Suportados por meio dos rótulos de acessibilidade |
| Orientação | Somente retrato |
| Tags | Aparelhos com Bluetooth de baixo consumo (BLE) |

---

###### SOBRE O APLICATIVO

## O que é o Tracker?

O Tracker é um aplicativo de celular que ajuda você a encontrar seus objetos pessoais, como mala, chaves e mochila. Ele funciona junto com tags rastreadoras Bluetooth, pequenos aparelhos que ficam presos aos seus objetos. É um projeto feito como atividade acadêmica.

## Para que serve este aplicativo?

Serve para localizar objetos perdidos. Você cadastra uma tag para cada objeto e, quando precisar achá-lo, usa o aplicativo para fazer o celular vibrar e apitar conforme você se aproxima dela.

## O que eu consigo fazer aqui?

- Ver suas tags em um carrossel, com nome, ícone, distância e status.
- Usar o botão TOCAR: o celular vibra e apita mais rápido quanto mais perto da tag você está.
- Ver os detalhes de uma tag pelo botão com ícone de olho.
- Adicionar, editar e remover tags, com os botões ou por voz.
- Conversar com o assistente por voz ou texto, ouvir as respostas e pedir ações.
- Chamar o assistente dizendo "Tracker", sem tocar na tela (se ligar a escuta por voz).
- Criar uma conta para não perder as tags.
- Consultar a tela "Como usar" e a tela de "Configurações".

## O aplicativo funciona para pessoas cegas ou com baixa visão?

Sim, ele foi pensado para isso. Tem botões grandes, textos grandes e em negrito, cores de alto contraste, rótulos de acessibilidade nos botões, vibração e sons que indicam a distância, bipes que avisam quando algo deu certo ou errado, e um assistente que entende voz e responde falando.

## Preciso de internet para usar?

Depende do que você quer fazer. O Bluetooth, usado para falar com as tags, não depende de internet, e as tags ficam salvas no celular. O assistente, a conta e a cópia na nuvem precisam de internet.

## O aplicativo é gratuito?

Este é um projeto acadêmico e não há cobrança prevista no código. O servidor do assistente usa uma hospedagem gratuita, e por isso a primeira pergunta pode demorar.

---

###### SOBRE AS TAGS

## O que é uma tag rastreadora?

É um aparelho pequeno com Bluetooth que você prende ou guarda dentro de um objeto, como chaves, mala ou mochila. O aplicativo mede o sinal dela para estimar a distância e guiar você até o objeto.

## Como eu uso a tag?

1. Prenda a tag ao objeto.
2. Cadastre a tag no aplicativo (tela Adicionar tag, ou diga "adicionar uma tag").
3. Quando precisar do objeto, abra a tela inicial, escolha a tag dele e toque em TOCAR.

## Como faço para encontrar minhas chaves?

Abra a tela inicial e passe pelas tags até chegar à tag das chaves. Aperte TOCAR e ande pelo ambiente: quanto mais perto, mais rápida é a vibração e mais agudo é o beep. O cartão também mostra Muito perto, Perto, Longe ou Muito longe. Se preferir, diga "Tracker, toca as chaves".

## O que o botão TOCAR faz?

Ele faz o celular **vibrar e apitar** conforme a força do sinal da tag (a tag em si não emite som). O toque dura no máximo 2 minutos, para economizar bateria, e pode ser parado com PARAR. Se a tag não for encontrada em 10 segundos, o app avisa.

## O que significa o botão com o ícone de olho?

Ele abre uma janela com nome, distância (sinal em dBm) e status da tag.

## Como eu sei se a tag está conectada?

O status aparece no cartão da tag e na janela de detalhes: Procurando sinal, Conectado, Sinal fraco, Conexão ruim, Sinal perdido, Sem sinal da tag ou Pronta para tocar. Problemas aparecem em vermelho.

## O que significa a distância que aparece na tag?

É uma estimativa feita pela força do sinal: Muito perto, Perto, Longe ou Muito longe. Paredes, o seu corpo e metais enfraquecem o sinal, então confirme com o ritmo da vibração.

## Como eu vejo a bateria da minha tag?

O app não mostra a bateria da tag. Se a tag perder conexão com frequência mesmo perto, confira a bateria seguindo as instruções do fabricante.

## Como passo para a próxima tag?

Deslize o carrossel para o lado. As bolinhas e o contador (por exemplo, "1 de 3") mostram qual tag está na tela e quantas existem.

## Quantas tags eu posso cadastrar?

O aplicativo não define um limite fixo. Você pode adicionar uma tag para cada objeto. As tags ficam salvas no celular e na nuvem.

---

###### BLUETOOTH

### Adicionar, editar e remover

## Como adiciono uma nova tag?

- Na tela inicial, toque em adicionar (ou diga "adicionar uma tag").
- O app procura por 15 segundos os aparelhos por perto. Aproxime a tag do celular: ela passa a "muito perto".
- Escolha o aparelho, dê um nome e um ícone e confirme.
- Por voz, o app procura por 6 segundos, lê a lista e cria a tag quando você diz o número ou o nome.

## Como coloco a tag na minha mochila?

Fisicamente, guarde a tag dentro da mochila ou prenda-a em um bolso ou zíper. No aplicativo, adicione a tag e dê a ela o nome "mochila", escolhendo um ícone que combine.

## Como mudo o nome ou o ícone de uma tag?

Na tela inicial, escolha a tag e toque no lápis. Altere o nome ou o ícone e salve. Por voz: "renomeia a mala para bolsa" e "muda o ícone da mala para celular".

## Como removo uma tag?

Na tela inicial, escolha a tag e toque na lixeira. O app pede confirmação, para evitar exclusões acidentais. Por voz, ele pergunta e você responde "sim" ou "não".

## Eu removi uma tag sem querer. E agora?

Adicione a tag novamente pelo fluxo de Adicionar tag, com o mesmo nome e ícone. A tag física não é afetada e continua funcionando.

## Posso usar a mesma tag em outro objeto?

Sim. Mude o nome e o ícone da tag para o novo objeto (ou remova e cadastre de novo) e passe a tag física para o novo objeto.

### Bluetooth e bateria

## Por que o Bluetooth é necessário?

É por Bluetooth que o celular encontra as tags e mede o sinal (a distância aproximada). Sem ele, o aplicativo não consegue falar com as tags. O app pede permissão de Bluetooth na primeira vez que você o usa.

## Por que a tag não aparece na busca?

- Confira se o Bluetooth do celular está ligado e se o aplicativo tem permissão de Bluetooth (em alguns celulares, a localização também precisa estar ligada).
- Aproxime a tag do celular e verifique se a bateria dela não acabou.
- Aparelhos sem nome ficam escondidos: toque em MOSTRAR SEM NOME.
- Fones, caixas de som e aparelhos já conectados ao celular, em geral, não aparecem. A tag precisa ser BLE.
- Lembre que no Expo Go o Bluetooth real não funciona. Use um build próprio.

## A tag perdeu a conexão. O que eu faço?

Aproxime-se da tag, confira se o Bluetooth está ligado e abra a janela de detalhes (ícone de olho) para ver o status. O app tenta reconectar sozinho. Se continuar sem conexão, verifique a bateria da tag.

## Qual é o alcance da tag?

Depende do modelo da tag e do ambiente. Paredes e objetos grandes reduzem o alcance, e espaços abertos aumentam. Aproxime-se da tag para o sinal melhorar.

## Quando devo trocar a bateria da tag?

Quando a tag começar a perder conexão com frequência estando perto. Siga as instruções do fabricante da tag para a troca.

---

###### VOZ E ACESSIBILIDADE

## Como eu ligo ou desligo a voz do assistente?

Na tela do Assistente, use o botão VOZ. Ele liga e desliga a resposta falada. As respostas continuam aparecendo em texto.

## Como eu faço o assistente repetir a resposta?

Aperte o botão REPETIR ou diga (ou escreva) "repete".

## Como eu falo com o assistente?

- Abra o Assistente pelo botão do robô na tela inicial. Você pode digitar ou gravar sua voz com o botão do microfone (toque para começar, fale por pelo menos 2 segundos e toque de novo para enviar).
- Ou ligue a **escuta por voz constante** em Configurações e diga "Tracker" e o pedido, em qualquer tela.
- Na primeira vez, o aplicativo pede permissão para usar o microfone.

## Como funciona a escuta por voz constante?

O app fica ouvindo só a palavra "Tracker". Ao ouvi-la, vibra, toca um bipe agudo e mostra um ícone de volume vermelho. A pergunta termina com outro "Tracker" ou com 3 segundos de silêncio, e dura no máximo 30 segundos. Depois de uma pergunta do app (sim ou não, "qual aparelho?"), ela ouve a resposta por 15 segundos sem precisar do "Tracker".

## Por que o assistente não está me ouvindo?

- Confira se você permitiu o uso do microfone nas configurações do celular.
- Fale perto do aparelho e em um lugar silencioso.
- Verifique se há internet, pois a voz é transcrita em um servidor.
- Se não funcionar, escreva a mensagem em texto.

## Como aumento o tamanho das letras?

O aplicativo já usa letras grandes e em negrito. Para aumentar ainda mais, ajuste o tamanho da fonte nas configurações de acessibilidade do celular.

## O aplicativo lê a tela em voz alta?

O aplicativo não tem um leitor de tela próprio, mas os botões têm rótulos de acessibilidade. Por isso funciona com o TalkBack (Android) e o VoiceOver (iPhone). O assistente também fala as próprias respostas.

### Pedidos ao assistente

| Pedido | O que acontece |
|--------|----------------|
| "Quero ir para as configurações" / "abrir a tela inicial" / "me leve para Como usar" | Abre a tela pedida |
| "Adicionar uma tag" | Procura os aparelhos, lê a lista e cria a tag |
| "Toca a mala" / "para" | Liga e desliga o TOCAR |
| "Qual a distância da mala?" | Toca a tag, mede e diz se está perto ou longe |
| "Renomeia a mala para bolsa" / "muda o ícone da mala para celular" | Edita a tag na hora |
| "Remove a tag mala" | Pede confirmação: diga "sim" ou "não" |
| "Como adicionar uma tag" / "explica detalhadamente o login" / "quais são as funcionalidades?" | Explica o app (sem usar a IA) |
| "Criar conta com o e-mail ... e a senha ..." | Soletra os dados e pergunta se está certo |
| "Entrar com o Google" | Abre as Configurações e a lista de contas do Android |

---

###### REPETIR RESPOSTA E PROBLEMAS COMUNS

### Repetir a resposta

- **"Repete"** ou **"Pode repetir, por favor?"**: o assistente repete a última resposta, em texto e em voz alta (se o botão VOZ estiver ligado). O botão REPETIR faz o mesmo.
- **"Não entendi"** ou **"De novo"**: repete a última resposta. Se quiser, peça "mais devagar" ou "com outras palavras".

### Problemas comuns

## O assistente demora para responder. Por quê?

O servidor do assistente é gratuito e "dorme" depois de alguns minutos sem uso. O app o acorda ao abrir e avisa em voz alta quando a espera é longa ("Um instante, estou pensando"), mas a primeira pergunta ainda pode levar cerca de 1 minuto.

## Deu erro ao gravar minha voz.

- Permita o uso do microfone para o aplicativo nas configurações do celular.
- Feche outros aplicativos que estejam usando o microfone.
- Tente gravar de novo. O app fala o erro e toca um tom grave.
- Se continuar o erro, digite a mensagem.

## Não ouço a resposta do assistente.

- Confira se o botão VOZ está ligado.
- Aumente o volume do celular e tire o modo silencioso.
- Se não funcionar, leia a resposta em texto na tela ou use o botão REPETIR.

## A tag não toca. O que eu faço?

- Confira se o Bluetooth do celular está ligado e se o aplicativo tem permissão.
- Aproxime-se da tag e veja o status dela (ícone de olho).
- Verifique a bateria da tag.
- Lembre que o Bluetooth real só funciona em build próprio, não no Expo Go.

## O login com o Google dá erro.

Confira se o SHA-1 do build está cadastrado no Firebase (Configurações do projeto, app Android) e se o Google está ativado em Authentication. Sem isso o erro é `DEVELOPER_ERROR`.

## O aplicativo travou. O que eu faço?

Feche o aplicativo e abra de novo. Se o problema continuar, reinicie o Metro com `npx expo start --dev-client -c`. As tags ficam salvas no celular (e na nuvem, se houver internet).

---
---
---

## Autoria

Projeto desenvolvido como atividade acadêmica.

- **Autor(a):** Bernardo José de Mello Azevedo, Lucas Zanella Capitanio, Amanda Gabrieli Ferrão, Lorenzo Scandolara dos Santos, Luane Rafaela Mirando de Souza, Juan Luca da Rosa Schacker, Nicolas André Levinski Rios, Marcos Virgilio da Costa, Lara Popov, Paulo José Furtado, Jackson Dantas.

- **Instituição:** Instituto Federal de Santa Catarina, Campus Chapecó.

- **Ano/Semestre:** Sétimo Semestre do Curso Técnico em Desenvolvimento de Sistemas Integrado com o Ensino Médio.

- **Disciplina/Curso:** Tópicos especias, programação e Oficina de integração.

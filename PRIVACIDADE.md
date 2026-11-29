# Política de privacidade do Tracker (rascunho)

> Rascunho para publicar na Play Store. Troque [E-MAIL DE CONTATO] e confira com um responsável antes de publicar.

O Tracker ajuda a encontrar objetos (mala, chaves) com tags Bluetooth, com foco em pessoas com deficiência visual.

## O que o app guarda
- **Tags**: nome, ícone, data de criação e o identificador Bluetooth do aparelho. Ficam no celular e numa cópia na nuvem (Firebase, do Google).
- **Preferências**: vibração, som e escuta por voz.
- **Conta (opcional)**: e-mail e senha, ou conta Google, geridos pelo Firebase Authentication. Sem conta, o app usa um usuário anônimo do Firebase, sem nome nem e-mail.
- O app **não** usa anúncios, **não** vende dados e **não** rastreia a sua localização.

## Permissões
- **Bluetooth** (e localização, exigida pelo Android para buscar aparelhos Bluetooth): só para encontrar e tocar as suas tags. A localização não é lida nem guardada.
- **Microfone**: para falar com o assistente e para a escuta por voz constante.
- **Vibração**: para o aviso de proximidade.

## Voz
- **Escuta por voz constante (opcional, desligada por padrão)**: o microfone fica aberto enquanto o app está aberto, esperando a palavra "Tracker". A fala é convertida em texto pelo reconhecimento de voz do Android. Se o celular não tiver esse reconhecimento instalado no próprio aparelho, o **áudio é enviado ao Google** para isso (veja a política do Google). Nada é gravado pelo Tracker.
- **Assistente de IA**: o texto das suas perguntas, o estado das suas tags (nomes e se estão tocando) e o histórico recente da conversa são enviados ao servidor do Tracker, que usa a Groq (modelos de IA) para responder. Ao usar o botão do microfone no Assistente, o **áudio** é enviado ao servidor e à Groq para ser transcrito. O servidor não guarda o áudio nem a conversa. Senhas ditadas por voz passam pelo servidor para serem entendidas, mas não ficam no histórico do app.

## Como apagar os seus dados
- **Excluir conta** (Configurações > Conta): apaga a conta e todos os dados dela na nuvem. As tags continuam no celular, sem cópia na nuvem, até você criar ou entrar em uma conta.
- **Sair da conta**: os dados continuam na conta e no celular; o celular deixa de enviar cópias à nuvem.
- **Desinstalar o app** apaga os dados do celular. O backup automático do Android está desligado para o Tracker.
- Visitantes (sem conta) podem pedir a exclusão da cópia na nuvem pelo contato abaixo, informando o aparelho.

## Contato
[E-MAIL DE CONTATO]

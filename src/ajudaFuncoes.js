// Explicações das funcionalidades do app, faladas pelo próprio celular (sem servidor, na hora).
// Resumo para a primeira vez e explicação de cada função, resumida ou detalhada.

export const RESUMO_APP =
  'Tudo certo, a escuta por voz está ligada. Vou explicar rapidinho como o Tracker funciona. ' +
  'O Tracker ajuda você a achar objetos, como mala e chaves, usando tags Bluetooth. ' +
  'Ele tem seis funcionalidades: adicionar tag, editar tag, excluir tag, rastrear tag, o assistente de inteligência artificial, e a conta de login. ' +
  'O assistente é a inteligência artificial que ajuda você com tudo isso. Para chamar e mandar uma mensagem para ela, é só falar Tracker e depois o seu pedido. Quando terminar, fique três segundos em silêncio, ou diga Tracker de novo. ' +
  'A qualquer momento, peça, por exemplo: como adicionar uma tag, como editar, como excluir, como rastrear, como usar o assistente, ou como funciona o login. ' +
  'Eu explico de forma resumida, ou com todos os passos se você pedir detalhadamente. ' +
  'Quer que eu explique alguma agora?';

export const FUNCOES = {
  adicionar: {
    resumo: 'Adicionar tag: você cadastra uma tag Bluetooth no app. Diga: adicionar uma tag. Eu procuro os aparelhos por perto, leio a lista, e você diz qual quer e que nome dar.',
    detalhe: 'Para adicionar uma tag, ligue o Bluetooth e aproxime a tag do celular. Diga: Tracker, adicionar uma tag. Se quiser, já diga o nome, por exemplo: adicionar uma tag chamada chaves. Eu procuro por 6 segundos e leio os aparelhos achados, com o número e a proximidade de cada um. Diga o número ou o nome do aparelho. Se você ainda não disse o nome da tag, eu pergunto. Pronto: a tag é criada na hora. Para desistir, diga cancelar. Sem usar a voz, toque em ADICIONAR TAG, na tela de Início.',
  },
  editar: {
    resumo: 'Editar tag: você troca o nome ou o ícone de uma tag. Diga: renomeia a mala para bolsa, ou: muda o ícone da mala para celular.',
    detalhe: 'Para mudar o nome, diga: Tracker, renomeia a tag mala para bolsa. Para mudar o ícone, diga: muda o ícone da mala para celular. Eu faço na hora e confirmo em voz alta. Se você pedir um ícone que não existe, eu digo quais estão disponíveis. Sem usar a voz, toque no lápis, no cartão da tag, na tela de Início.',
  },
  excluir: {
    resumo: 'Excluir tag: diga: remove a tag mala. Eu sempre peço confirmação, e você responde sim ou não.',
    detalhe: 'Diga: Tracker, remove a tag mala. Eu abro uma confirmação e pergunto se você tem certeza. Diga sim para remover, ou não para manter. Também dá para tocar nos botões da confirmação. Sem usar a voz, toque na lixeira, no cartão da tag, na tela de Início.',
  },
  rastrear: {
    resumo: 'Rastrear tag: diga: toca a mala. O celular vibra e apita mais rápido quanto mais perto você chegar. Para encerrar, diga: para.',
    detalhe: 'Diga: Tracker, toca a mala. O celular passa a vibrar e apitar: quanto mais perto da tag, mais rápida é a vibração e mais agudo é o apito. Eu também digo se está muito perto, perto, longe ou muito longe. Para saber a distância, pergunte: qual a distância da mala? Para parar, diga: Tracker, para. O toque também termina sozinho depois de 2 minutos. Se o app avisar que está sem sinal, aproxime a tag do celular e confira se ela está ligada. Sem usar a voz, toque em TOCAR, no cartão da tag.',
  },
  ia: {
    resumo: 'Assistente de inteligência artificial: sou eu. Para me chamar e mandar uma mensagem, é só falar Tracker e depois o pedido. Você também pode digitar, e eu respondo em voz alta e faço ações no app, como tocar, renomear ou remover tags.',
    detalhe: 'O assistente é a inteligência artificial do app. Para falar comigo, é só dizer Tracker e depois o pedido. Para enviar, fique três segundos em silêncio ou diga Tracker de novo. Ou abra a tela do assistente, pelo botão do robô no Início, e digite ou use o microfone. Eu respondo em voz alta. Posso explicar o app, listar suas tags, tocar, medir a distância, adicionar, renomear e remover tags, e ajudar com o login. Preciso de internet, e a primeira resposta pode demorar cerca de um minuto. Diga repete para ouvir a última resposta de novo. A escuta por voz constante pode ser ligada ou desligada em Configurações.',
  },
  login: {
    resumo: 'Login: é opcional e guarda suas tags numa conta, para recuperar se você trocar de celular. Diga: entrar com o Google, ou: criar conta.',
    detalhe: 'O login é opcional. Sem conta, suas tags ficam só no celular, e se você desinstalar o app elas se perdem. Com uma conta, elas ficam guardadas e voltam quando você entra de novo. Há duas formas. A primeira: diga entrar com o Google. Eu abro a lista de contas do Android, e você escolhe o e-mail com o TalkBack. A segunda: diga criar conta, e depois fale o e-mail e a senha. Eu soletro tudo e pergunto se está certo. Diga sim para preencher e toque no botão CRIAR CONTA. Se você já tem conta, diga entrar na conta. Para sair ou excluir a conta, abra as Configurações.',
  },
};

const ROTULOS = { adicionar: 'adicionar tag', editar: 'editar tag', excluir: 'excluir tag', rastrear: 'rastrear tag', ia: 'o assistente', login: 'o login' };

// n: frase já normalizada (minúsculas, sem acento, só letras). Devolve o texto a falar, ou null se não for um pedido de explicação.
export function ajudaDe(n) {
  if (!n || n.split(' ').length > 14) return null;
  if (/\b(funcionalidades|o que o app faz|o que o tracker faz|o que voce faz|resumo do app|resumo do tracker|como funciona o app|como funciona o tracker|como usar o app|como usar o tracker)\b/.test(n)) return RESUMO_APP.replace(/^Tudo certo, a escuta por voz está ligada\. /, '').replace(/ Quer que eu explique alguma agora\?$/, '');
  if (!/^como \w+(ar|er|ir)\b/.test(n) && !/\b(explic\w*|ensin\w*|como (eu )?(faco|fazer|uso|usar|usa|funciona|se faz|posso)|me ajuda a|passo a passo)\b/.test(n)) return null;
  const tipo = /\b(ia|assistente|ajudante|inteligencia artificial|robo|suporte)\b/.test(n) ? 'ia'
    : /\b(login|logar|conta|google|gmail|senha|email|e mail)\b/.test(n) ? 'login'
    : /\b(exclu\w*|remov\w*|apag\w*|delet\w*|lixeira)\b/.test(n) ? 'excluir'
    : /\b(edit\w*|renome\w*|icone|(troc\w*|mud\w*|alter\w*) (o )?nome)\b/.test(n) ? 'editar'
    : /\b(adicion\w*|cadastr\w*|nova tag|criar (uma )?tag|parear|conectar)\b/.test(n) ? 'adicionar'
    : /\b(rastre\w*|toca\w*|tocar|achar|encontr\w*|localiz\w*|procur\w*|distancia|perto|longe)\b/.test(n) ? 'rastrear'
    : null;
  if (!tipo) return null;
  const f = FUNCOES[tipo];
  if (/\b(detalh\w*|complet\w*|passo a passo|minucios\w*|com calma)\b/.test(n)) return f.detalhe;
  return `${f.resumo} Para a explicação completa de ${ROTULOS[tipo]}, peça: explica detalhadamente.`;
}

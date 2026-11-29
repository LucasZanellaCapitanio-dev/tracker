import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Cartao from '../components/Cartao';
import { cores, raio } from '../theme';

// Cada seção abre e fecha com um toque no título (fica mais fácil de navegar com o leitor de tela).
const SECOES = [
  {
    icone: 'tag-plus-outline',
    titulo: 'ADICIONAR UMA TAG',
    paragrafos: [
      'No Início, toque em ADICIONAR TAG (ou no botão azul com o sinal de mais).',
      'O app procura por 15 segundos as tags Bluetooth por perto e mostra o nome e a proximidade de cada uma. Para achar a sua, aproxime-a do celular: ela passa a "muito perto".',
      'Aparelhos sem nome ficam escondidos. Toque em MOSTRAR SEM NOME para vê-los, ou em PROCURAR NOVAMENTE para repetir a busca.',
      'Escolha a tag, dê um nome (mala, chaves...), escolha um ícone e confirme.',
      'Antes, ligue o Bluetooth e permita o Bluetooth para o Tracker. Em alguns celulares a localização também precisa estar ligada.',
      'Por voz é mais fácil: diga "adicionar uma tag" (veja a seção do Assistente).',
    ],
  },
  {
    icone: 'waveform',
    titulo: 'TOCAR E ACHAR A TAG',
    paragrafos: [
      'No Início, cada tag tem um cartão. Deslize para os lados para trocar de tag.',
      'Toque em TOCAR. O celular vibra e emite beeps no ritmo do sinal: quanto mais perto da tag, mais rápida é a vibração e mais agudo é o beep.',
      'Sem sinal da tag, o app não vibra e avisa na tela. Para parar, toque em PARAR. O toque também para sozinho depois de 2 minutos.',
      'O app conecta à tag para medir o sinal e tenta reconectar sozinho se a conexão cair. Ele avisa se não achar a tag em 10 segundos ou se o Bluetooth for desligado.',
    ],
  },
  {
    icone: 'signal-variant',
    titulo: 'DISTÂNCIA E STATUS',
    paragrafos: [
      'Enquanto toca, o cartão mostra: Muito perto, Perto, Longe ou Muito longe.',
      'Os beeps mudam com a distância: quanto mais perto, mais agudos. Quando a tag está praticamente colada no celular, o som vira uma sequência rápida de apitos agudos. Quando o sinal está quase no limite, o som vira dois tons graves e longos.',
      'O status mostra o que acontece: Procurando sinal, Conectado, Sinal fraco, Conexão ruim, Sinal perdido, Sem sinal da tag ou Pronta para tocar. Problemas aparecem em vermelho.',
      'O botão do olho abre os detalhes, com o sinal em dBm (por exemplo, -62 dBm). Quanto mais perto de zero, mais perto está a tag.',
      'A distância é uma estimativa: paredes, o seu corpo e metais enfraquecem o sinal. Confirme com o ritmo da vibração.',
    ],
  },
  {
    icone: 'pencil-outline',
    titulo: 'EDITAR OU REMOVER A TAG',
    paragrafos: [
      'O lápis, no cartão da tag, muda o nome e o ícone. A lixeira remove a tag, depois de uma confirmação.',
    ],
  },
  {
    icone: 'bluetooth',
    titulo: 'QUAIS APARELHOS FUNCIONAM',
    paragrafos: [
      'O Tracker é para tags Bluetooth LE (baixo consumo), como chaveiros rastreadores.',
      'Fones, caixas de som, TVs e aparelhos de Bluetooth clássico, ou já conectados ao celular, em geral não aparecem na busca. O app só mostra o que está por perto agora.',
    ],
  },
  {
    icone: 'robot-happy-outline',
    titulo: 'ASSISTENTE (IA)',
    paragrafos: [
      'Abra pelo botão do robô no Início, ou diga "Tracker" em qualquer tela.',
      'Digite a pergunta e envie, ou toque no microfone, fale (pelo menos 2 segundos) e toque de novo para enviar.',
      'A resposta aparece na tela e é falada. O botão VOZ, no topo, liga e desliga a fala. O botão REPETIR, em cada resposta, fala de novo. Dizer "repete" também funciona.',
      'Ela explica o app, tira dúvidas e responde perguntas simples, como uma conta. Também abre telas: peça "abrir configurações", "como usar" ou "início".',
      'Ela conhece as suas tags. Pergunte "quais são as minhas tags?" e ela diz só os nomes. Peça "detalha as tags" para ouvir ícone, se está tocando, distância e data de criação.',
      'Para pedir explicações, diga "como adicionar uma tag", "como editar", "como excluir", "como rastrear", "como usar o assistente" ou "como funciona o login". A resposta vem resumida. Diga "explica detalhadamente" para ouvir todos os passos. Diga "quais são as funcionalidades?" para ouvir o resumo do app.',
      'Para adicionar uma tag por voz, diga "adicionar uma tag" (ou "adicionar uma tag chamada chaves"). O app procura por 6 segundos, sem sair da tela, e lê os aparelhos achados com o número e a proximidade: "1, Tag A, perto. 2, Tag B, longe. Qual você quer adicionar?". Diga o número ou o nome. Se você não tiver dito o nome da tag, ele pergunta, e a tag é criada na hora, sem tocar em CRIAR TAG. Diga "cancelar" para desistir. Se uma tag estiver tocando, o toque para durante a busca. Para só ouvir o que há por perto, diga "quais tags posso conectar?".',
      'Para criar conta por voz, diga "criar conta com o e-mail ... e a senha ..." (ou "entrar na conta"). O app soletra o e-mail e a senha e pergunta se está certo. Diga "sim" para preencher os campos e confirmar a senha, ou "troque a terceira letra da senha por m", "apague a última letra", "repete a senha". Depois toque em CRIAR CONTA (ou ENTRAR). A senha aparece oculta na tela, mas o que você diz passa pelo servidor de IA: use por sua conta e risco.',
      'Ela faz ações: "toca a mala" e "para" (ligam e desligam o TOCAR), "qual a distância da mala?" (toca a tag, mede e diz se está perto ou longe), "renomeia a mala para bolsa", "muda o ícone da mala para celular" e "remove a tag mala" (ela sempre pede confirmação: diga "sim" ou "não", ou toque nos botões).',
      'Depois de criada, a tag aceita ajustes por voz: "renomeia" e "muda o ícone" são feitos na hora, e o app confirma em voz alta.',
      'Para entrar com o Google por voz, diga "entrar com o Google". O app abre as Configurações e a lista de contas do Android. Essa lista é uma tela do próprio celular: use o TalkBack para ouvir os e-mails e tocar duas vezes no que quiser.',
      'Quando você pergunta com a voz ("Tracker") e o Assistente está fechado, ele trabalha em segundo plano, sem trocar de tela. A resposta é falada e aparece numa faixa escura por cima da tela, por alguns segundos. Toque na faixa para abrir a conversa.',
      'O toque continua enquanto você conversa com o assistente, e para ao ir para outras telas. Ela não sabe onde estão os seus objetos: só mede a distância quando a tag está por perto e tocando.',
      'A conversa fica guardada enquanto o app estiver aberto, mesmo ao trocar de tela, e recomeça do zero quando você fecha o app. Precisa de internet: o texto e o áudio vão para um servidor com IA. O servidor é gratuito e "dorme" quando parado, então a primeira resposta pode levar cerca de 1 minuto.',
    ],
  },
  {
    icone: 'microphone-message',
    titulo: 'ESCUTA POR VOZ CONSTANTE (TRACKER)',
    paragrafos: [
      'Com ela ligada, o app fica ouvindo e só reage à palavra "Tracker". Ligue em Configurações, em ESCUTA POR VOZ CONSTANTE. Na primeira vez, o app pede a permissão do microfone. Privacidade: o microfone fica aberto enquanto o app está aberto; se o celular não reconhecer a fala no próprio aparelho, o áudio é enviado ao Google; e o que você pede ao assistente vai ao servidor do Tracker.',
      'Como falar: diga "Tracker" e a pergunta na mesma frase, ou só "Tracker", espere o aviso e faça a pergunta. "Hey Tracker" também funciona. O app entende várias formas parecidas de falar Tracker.',
      'Como terminar: diga "Tracker" de novo no fim, por exemplo "Tracker, o que significa sinal fraco, Tracker". Ou fique 3 segundos em silêncio. Evite dizer "Tracker" no meio da pergunta, porque ele envia na hora. Cada pergunta dura no máximo 30 segundos.',
      'Avisos: ao ouvir "Tracker", o celular vibra curto, toca um bipe agudo e mostra um ícone de volume vermelho no canto superior direito (pequeno e cinza quando só espera). Ao enviar, vibra duas vezes. Se você não falar nada, cancela com uma vibração longa. Se uma tag estiver tocando, o beep dela fica em silêncio durante a conversa e volta depois.',
      'O assistente responde em voz alta, sem trocar a tela em que você está. Funciona em qualquer tela, inclusive durante o formulário de conta.',
      'Respostas sem dizer "Tracker": quando o app faz uma pergunta (sim ou não, "Está certo?", "qual aparelho?", "qual nome?"), ele toca um bipe e vibra, e ouve a sua resposta por 15 segundos sem precisar dizer "Tracker". Só funciona com a escuta ligada.',
      'Para controlar o toque, diga "Tracker, toca a mala" e "Tracker, para".',
      'Limites: só funciona com o app aberto e a tela ligada, gasta mais bateria e pode precisar de internet. Pausa enquanto o assistente fala ou grava.',
    ],
  },
  {
    icone: 'cog-outline',
    titulo: 'CONFIGURAÇÕES',
    paragrafos: [
      'VIBRAÇÃO DO RASTREADOR e SOM DO RASTREADOR ligam e desligam a vibração e os beeps do TOCAR.',
      'ESCUTA POR VOZ CONSTANTE liga o "Tracker". Ela vem desligada.',
      'Na primeira vez que o app é aberto, ele pergunta se você quer ativar a escuta por voz constante. Se aceitar, o app fala um resumo das funcionalidades. Você pode mudar a escolha aqui, a qualquer momento.',
      'Ao mudar uma opção, o celular toca um bipe de dois tons subindo e vibra duas vezes, para avisar que foi salvo.',
      'CONTA (OPCIONAL), no fim da tela, protege os seus dados. Veja a seção abaixo.',
    ],
  },
  {
    icone: 'account-circle-outline',
    titulo: 'CONTA E BACKUP (OPCIONAL)',
    paragrafos: [
      'Tags e configurações ficam salvas no celular e em uma cópia na nuvem. Sem conta, essa cópia é anônima: se você desinstalar o app, ela não pode ser recuperada.',
      'Para proteger os dados, abra Configurações, vá até CONTA (OPCIONAL) e toque em CRIAR CONTA. Use um e-mail e uma senha de sua escolha. Os dados que já estão no app passam a ficar nessa conta.',
      'Depois de reinstalar o app, ou em outro celular, abra Configurações e toque em JÁ TENHO CONTA. As tags da conta voltam para o celular. Se o celular tiver tags de visitante, o app pergunta se você quer passá-las para a conta. Os dados de visitante são apagados de qualquer forma; se você não passar, o celular fica só com as tags da conta.',
      'Esqueceu a senha? Em JÁ TENHO CONTA, digite o e-mail e toque em ESQUECI A SENHA para receber um link por e-mail.',
      'SAIR DA CONTA mantém as tags no celular e na conta, mas, sem conta, elas ficam só neste celular (nada é copiado na nuvem) até você entrar de novo ou criar uma conta. EXCLUIR CONTA apaga a conta e a cópia dela na nuvem, pedindo a senha; as tags continuam no celular, também sem cópia na nuvem.',
      'ENTRAR COM O GOOGLE cria a conta ou entra com um e-mail do Gmail, sem digitar senha. Se você já tinha tags de visitante, elas passam para a conta. O app abre a lista de contas do Android: use o TalkBack para escolher. Por voz, diga "entrar com o Google".',
      'Quando algo dá certo (tag criada, editada ou removida, conta criada, entrada, saída), o celular toca um bipe de dois tons subindo e vibra duas vezes. Quando dá erro, toca um tom grave e longo com vibração longa.',
      'Precisa de internet para criar a conta, entrar, excluir e sincronizar.',
    ],
  },
];

function Secao({ item, aberta, onAlternar }) {
  return (
    <Cartao style={s.secao}>
      <TouchableOpacity
        style={s.cabecalho}
        onPress={onAlternar}
        accessibilityRole="button"
        accessibilityLabel={item.titulo.toLowerCase()}
        accessibilityHint={aberta ? 'Toque para fechar' : 'Toque para abrir'}
        accessibilityState={{ expanded: aberta }}
      >
        <MaterialCommunityIcons name={item.icone} size={48} color={cores.texto} />
        <Text style={s.titulo}>{item.titulo}</Text>
        <MaterialCommunityIcons name={aberta ? 'chevron-up' : 'chevron-down'} size={44} color={cores.texto} />
      </TouchableOpacity>
      {aberta ? (
        <View style={s.corpo}>
          {item.paragrafos.map((p, i) => (
            <Text key={i} style={s.texto}>{p}</Text>
          ))}
        </View>
      ) : null}
    </Cartao>
  );
}

export default function Descricao() {
  const [aberta, setAberta] = useState(null); // uma seção aberta por vez

  return (
    <ScrollView style={s.tela} contentContainerStyle={s.pad}>
      <Text style={s.intro}>Toque em um título para abrir.</Text>
      {SECOES.map((item) => (
        <Secao
          key={item.titulo}
          item={item}
          aberta={aberta === item.titulo}
          onAlternar={() => setAberta(aberta === item.titulo ? null : item.titulo)}
        />
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.amarelo },
  pad: { padding: 20, gap: 16 },
  intro: { fontSize: 24, fontWeight: '700', color: cores.texto, textAlign: 'center' },
  secao: { borderRadius: raio.cartao, padding: 0, overflow: 'hidden' },
  cabecalho: { minHeight: 110, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 14 },
  titulo: { flex: 1, fontSize: 28, fontWeight: '800', color: cores.texto },
  corpo: { paddingHorizontal: 20, paddingBottom: 20, gap: 14 },
  texto: { fontSize: 24, fontWeight: '600', color: cores.texto, lineHeight: 34 },
});

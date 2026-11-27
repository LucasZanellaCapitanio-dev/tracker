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
      'Na tela Início, toque em ADICIONAR TAG (ou no botão azul com o sinal de mais).',
      'O app procura por 15 segundos as tags Bluetooth que estão por perto. Cada resultado mostra o nome e a proximidade.',
      'Para achar a sua tag na lista, aproxime-a do celular: a proximidade dela muda para "muito perto".',
      'Aparelhos sem nome ficam escondidos. Toque em MOSTRAR SEM NOME para vê-los. Para repetir a busca, toque em PROCURAR NOVAMENTE.',
      'Escolha a tag, digite um nome (por exemplo, mala ou chaves), escolha um ícone e confirme.',
      'Antes, deixe o Bluetooth ligado e permita o Bluetooth para o Tracker quando o celular perguntar. Em alguns celulares a localização também precisa estar ligada.',
    ],
  },
  {
    icone: 'waveform',
    titulo: 'TOCAR E ACHAR A TAG',
    paragrafos: [
      'No Início, cada tag tem um cartão. Deslize para os lados para trocar de tag. Abaixo do cartão aparece "1 de 3", por exemplo.',
      'Toque em TOCAR. O celular vibra e emite beeps no ritmo do sinal: quanto mais perto da tag, mais rápida é a vibração e mais agudo é o beep. Longe, a vibração fica lenta e o beep grave.',
      'Se o app não receber sinal da tag, ele não vibra e avisa na tela. Isso é diferente de estar perto.',
      'Para parar, toque em PARAR. O toque também para sozinho depois de 2 minutos, para poupar a bateria.',
      'O app conecta à tag para medir o sinal com mais frequência. Se a conexão cair, ele tenta reconectar sozinho. Se não achar a tag em 10 segundos, mostra um aviso. Se o Bluetooth for desligado durante o toque, ele também avisa.',
    ],
  },
  {
    icone: 'signal-variant',
    titulo: 'DISTÂNCIA E STATUS',
    paragrafos: [
      'Enquanto toca, o cartão mostra uma palavra: Muito perto, Perto, Longe ou Muito longe. Com a tag parada, aparece só "Distância".',
      'Abaixo, o status mostra o que está acontecendo: Procurando sinal, Conectado, Sinal fraco, Conexão ruim, Sinal perdido, Sem sinal da tag ou Pronta para tocar. Os problemas aparecem em vermelho.',
      'Toque no botão do olho para ver os detalhes. Lá, a distância aparece como o valor do sinal em dBm (por exemplo, -62 dBm). Quanto mais perto de zero, mais perto está a tag.',
      'A distância é uma estimativa. Paredes, o seu corpo, bolsas e metais enfraquecem o sinal. Use as palavras como guia e confirme com o ritmo da vibração.',
    ],
  },
  {
    icone: 'pencil-outline',
    titulo: 'EDITAR OU REMOVER A TAG',
    paragrafos: [
      'No cartão da tag, o botão do lápis muda o nome e o ícone. O botão da lixeira remove a tag, e o app pede uma confirmação antes.',
      'Se a tag estiver tocando quando você removê-la, o toque para.',
    ],
  },
  {
    icone: 'bluetooth',
    titulo: 'QUAIS APARELHOS FUNCIONAM',
    paragrafos: [
      'O Tracker foi feito para tags Bluetooth LE (baixo consumo), como chaveiros rastreadores.',
      'Fones, caixas de som, TVs e outros aparelhos que usam Bluetooth clássico, ou que já estão conectados ao celular, em geral não aparecem na busca.',
      'O app só procura aparelhos que estão por perto agora. Ele não mostra a lista de aparelhos já pareados.',
    ],
  },
  {
    icone: 'robot-happy-outline',
    titulo: 'ASSISTENTE (IA)',
    paragrafos: [
      'Abra o assistente pelo botão do robô no Início, ou diga "Hey Tracker" em qualquer tela.',
      'Você pode digitar a pergunta e tocar em enviar, ou tocar no microfone, falar e tocar de novo para enviar. Fale por pelo menos 2 segundos.',
      'A resposta aparece na tela e é falada em voz alta. O botão VOZ, no topo, liga e desliga a fala. Em cada resposta, o botão REPETIR fala a resposta de novo. Dizer "repete" também funciona, e o app não precisa consultar a IA.',
      'O que ela faz: explica como usar o app, tira dúvidas e responde perguntas simples, como uma conta. Você também pode pedir "abrir configurações", "como usar", "adicionar tag" ou "início", e o app abre essa tela.',
      'O que ela não faz: não vê as suas tags, não toca nem localiza a tag por você e não sabe onde estão os seus objetos. Para achar um objeto, use o botão TOCAR.',
      'A conversa começa do zero cada vez que você abre o assistente.',
      'A IA precisa de internet. O texto e o áudio são enviados a um servidor, que usa um serviço de IA para responder. A voz da resposta é gerada no próprio celular.',
      'O servidor é gratuito e "dorme" quando fica parado. A primeira resposta depois de um tempo pode levar cerca de 1 minuto.',
    ],
  },
  {
    icone: 'microphone-message',
    titulo: 'ESCUTA POR VOZ (HEY TRACKER)',
    paragrafos: [
      'Com ela ligada, o app fica ouvindo e só reage quando você diz "Hey Tracker". Ligue em Configurações, em ESCUTA POR VOZ. Na primeira vez, o app pede a permissão do microfone.',
      'Como falar: diga tudo na mesma frase, "Hey Tracker, o que significa sinal fraco?". Ou diga só "Hey Tracker", espere o aviso e faça a pergunta.',
      'Como terminar: diga "Ajude, Tracker" ou fique 3 segundos em silêncio. Se você continuar falando, a contagem recomeça. Uma pergunta dura no máximo 30 segundos.',
      'Avisos: quando ouve "Hey Tracker", o celular dá uma vibração curta, toca um bipe agudo e mostra um ícone de volume vermelho no canto superior direito. Com um ícone pequeno e cinza, ele só está esperando o "Hey Tracker". Ao enviar a pergunta, vibra duas vezes. Se você só disse "Hey Tracker" e ficou calado, ele cancela com uma vibração longa.',
      'A pergunta vai para o assistente, que abre sozinho e responde em voz alta. A escuta funciona em qualquer tela.',
      'Cuidado: se você estiver digitando um nome de tag e disser "Hey Tracker", o app vai para o assistente e o que foi digitado se perde.',
      'A escuta pausa enquanto o assistente fala ou grava, para não ouvir a si mesma, e volta depois.',
      'Limites: só funciona com o app aberto e a tela ligada. Gasta mais bateria. Pode usar a internet do Google para entender a fala e falhar sem conexão. Em Android abaixo do 13, o sistema pode tocar um som a cada vez que a escuta reabre.',
      'Ela não controla o TOCAR. Dizer "parar" não para o toque.',
    ],
  },
  {
    icone: 'cog-outline',
    titulo: 'CONFIGURAÇÕES',
    paragrafos: [
      'VIBRAÇÃO DO RASTREADOR liga e desliga a vibração do TOCAR.',
      'SOM DO RASTREADOR liga e desliga os beeps do TOCAR.',
      'ESCUTA POR VOZ liga o "Hey Tracker". Ela vem desligada.',
      'As tags e as configurações ficam salvas no celular e também numa cópia na nuvem, criada sem cadastro. Se você desinstalar o app, essa cópia não pode ser recuperada.',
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

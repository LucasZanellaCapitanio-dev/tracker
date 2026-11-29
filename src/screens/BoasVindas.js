import React, { useEffect } from 'react';
import { Modal, View, Text, ScrollView, StyleSheet } from 'react-native';
import Botao from '../components/Botao';
import { falar, pararFala } from '../fala';
import { cores, raio } from '../theme';

const TEXTO = 'Quer ativar a escuta por voz constante? Com ela, basta dizer "Tracker" e fazer o seu pedido, sem tocar na tela. Privacidade: o microfone fica ligado enquanto o app estiver aberto. A fala é convertida em texto pelo reconhecimento de voz do Android; se o seu celular não fizer isso no próprio aparelho, o áudio é enviado ao Google. O que você pede ao assistente é enviado ao servidor do Tracker, para a IA responder. Você pode mudar isso depois, em Configurações.';
const FALA = 'Bem-vindo ao Tracker. Quer ativar a escuta por voz constante para facilitar o uso? Com ela, basta dizer Tracker e fazer o seu pedido, sem tocar na tela. Aviso de privacidade: o microfone fica ligado enquanto o app estiver aberto. Se o seu celular não reconhecer a fala no próprio aparelho, o áudio é enviado ao Google. O que você pede ao assistente vai ao servidor do Tracker. Você pode mudar isso depois, em Configurações. Toque no botão SIM, ATIVAR, ou no botão AGORA NÃO.';

// Aparece só na primeira vez que o app é aberto: pergunta se a pessoa quer a escuta por voz constante.
export default function BoasVindas({ visivel, onAceitar, onRecusar }) {
  useEffect(() => {
    if (!visivel) return undefined;
    const t = setTimeout(() => falar(FALA), 600);
    return () => { clearTimeout(t); pararFala(); };
  }, [visivel]);

  const aceitar = () => { pararFala(); onAceitar(); };
  const recusar = () => { pararFala(); onRecusar(); };

  return (
    <Modal visible={!!visivel} animationType="fade" onRequestClose={recusar}>
      <View style={s.tela} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={s.pad}>
          <Text style={s.titulo} accessibilityRole="header">BEM-VINDO AO TRACKER</Text>
          <View style={s.cartao}>
            <Text style={s.texto}>{TEXTO}</Text>
          </View>
          <Botao titulo="SIM, ATIVAR" tamanho="grande" onPress={aceitar} />
          <Botao titulo="AGORA NÃO" variante="claro" tamanho="grande" onPress={recusar} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.amarelo },
  pad: { padding: 24, paddingTop: 60, gap: 20 },
  titulo: { fontSize: 36, fontWeight: '800', color: cores.texto, textAlign: 'center' },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.cartao, padding: 20 },
  texto: { fontSize: 26, fontWeight: '600', color: cores.texto, lineHeight: 36 },
});

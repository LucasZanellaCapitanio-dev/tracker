import React from 'react';
import { View, Text, ScrollView, Switch, StyleSheet } from 'react-native';
import Cartao from '../components/Cartao';
import { cores, fonte } from '../theme';
import { usePreferencias, definirPreferencia } from '../preferencias';
import { useEstadoEscuta } from '../escuta';

function Linha({ rotulo, ultima, valor, onChange }) {
  return (
    <View style={[s.linha, !ultima && s.divisor]}>
      <Text style={s.rotulo}>{rotulo}</Text>
      <Switch
        value={valor}
        onValueChange={onChange}
        accessibilityLabel={rotulo}
        trackColor={{ false: cores.cinza, true: cores.escuro }}
        ios_backgroundColor={cores.cinza}
        thumbColor={cores.amarelo}
        style={s.interruptor}
      />
    </View>
  );
}

export default function Configuracoes() {
  const p = usePreferencias();
  const escuta = useEstadoEscuta();
  const statusEscuta = escuta.aviso || (escuta.fase === 'ouvindo' ? 'Ouvindo sua pergunta...' : 'Escutando. Diga "Hey Tracker".');

  return (
    <ScrollView style={s.tela} contentContainerStyle={s.pad}>
      <Cartao style={s.grupo}>
        <Linha rotulo="VIBRAÇÃO DO RASTREADOR" valor={p.vibracao} onChange={(v) => definirPreferencia('vibracao', v)} />
        <Linha rotulo="SOM DO RASTREADOR" valor={p.som} onChange={(v) => definirPreferencia('som', v)} />
        <Linha rotulo="ESCUTA POR VOZ (HEY TRACKER)" valor={p.escutaVoz} onChange={(v) => definirPreferencia('escutaVoz', v)} ultima />
      </Cartao>
      {p.escutaVoz ? (
        <Cartao style={s.aviso}>
          <Text style={s.avisoTexto}>{statusEscuta}</Text>
          <Text style={s.avisoTexto}>Diga "Hey Tracker" e faça sua pergunta. Para enviar, diga "Ajude, Tracker" ou fique 3 segundos em silêncio.</Text>
          <Text style={s.avisoTexto}>Só escuta com o app aberto e a tela ligada. Gasta mais bateria.</Text>
        </Cartao>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.amarelo },
  pad: { padding: 20 },
  grupo: { padding: 0, overflow: 'hidden' },
  aviso: { marginTop: 20, padding: 18, gap: 12 },
  avisoTexto: { fontSize: 24, fontWeight: '700', color: cores.texto },
  linha: {
    minHeight: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  divisor: { borderBottomWidth: 2, borderBottomColor: cores.texto },
  rotulo: { flex: 1, fontSize: 28, fontWeight: '800', color: cores.texto },
  interruptor: { transform: [{ scaleX: 1.6 }, { scaleY: 1.6 }] },
});
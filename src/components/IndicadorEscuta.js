import React from 'react';
import { View, StyleSheet, Platform, StatusBar } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEstadoEscuta } from '../escuta';
import { cores } from '../theme';

// Sinal visual da escuta por voz, no canto superior direito (por cima do cabeçalho):
//  - esperando "Hey Tracker": volume baixo, pequeno e discreto;
//  - ouvindo a pergunta: volume alto, maior, em vermelho.
// Não aparece com a escuta desligada ou pausada. O leitor de tela ignora este ícone
// (quem não enxerga já recebe o bipe e a vibração).
export default function IndicadorEscuta() {
  const { fase } = useEstadoEscuta();
  if (fase !== 'espera' && fase !== 'ouvindo') return null;
  const ouvindo = fase === 'ouvindo';
  const topo = (Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 50) + 8;
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[s.base, { top: topo }, ouvindo ? s.ouvindo : s.espera]}
    >
      <MaterialCommunityIcons name={ouvindo ? 'volume-high' : 'volume-low'} size={ouvindo ? 30 : 20} color={ouvindo ? cores.branco : cores.escuro} />
    </View>
  );
}

const s = StyleSheet.create({
  base: { position: 'absolute', right: 12, alignItems: 'center', justifyContent: 'center', zIndex: 10, elevation: 10 },
  espera: { width: 32, height: 32, borderRadius: 16, backgroundColor: cores.cinzaAzulado, opacity: 0.7 },
  ouvindo: { width: 46, height: 46, borderRadius: 23, backgroundColor: cores.vermelho },
});

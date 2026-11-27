import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Platform, StatusBar, Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Cabecalho, BarraNav } from './src/components/Navegacao';
import Inicio from './src/screens/TelaInicio';
import Configuracoes from './src/screens/Configuracoes';
import Descricao from './src/screens/Descricao';
import Assistente from './src/screens/Assistente';
import AdicionarTag from './src/screens/AdicionarTag';
import NovaTag from './src/screens/NovaTag';
import EditarTag from './src/screens/EditarTag';
import { cores } from './src/theme';
import { carregarLocal, sincronizar, guardarTag, apagarTag, guardarPreferencias, diagnosticar } from './src/armazenamento';
import { hidratarPreferencias, aoMudarPreferencias } from './src/preferencias';

// Enquanto estiver testando o salvamento, deixe true: ao abrir o app aparece um aviso dizendo se o celular e o Firebase estão gravando.
// Quando tudo funcionar, troque para false.
const DEPURAR = true;

const TITULOS = {
  config: 'CONFIGURAÇÕES',
  inicio: 'TRACKER',
  como: 'COMO USAR',
  assistente: 'ASSISTENTE',
  adicionar: 'ADICIONAR TAG',
  novaTag: 'ADICIONAR TAG',
  editar: 'EDITAR TAG',
};
const NA_BARRA = ['config', 'inicio', 'como'];
// Telas fora da barra ganham uma seta para voltar.
const VOLTAR = { assistente: 'inicio', adicionar: 'inicio', novaTag: 'adicionar', editar: 'inicio' };

export default function App() {
  return (
    <SafeAreaProvider>
      <Principal />
    </SafeAreaProvider>
  );
}

function Principal() {
  const [tela, setTela] = useState('inicio');
  const [aparelho, setAparelho] = useState({ id: null, nome: 'aparelho 1' });
  const [tags, setTags] = useState([]); // vem do que está salvo no celular (e da nuvem)
  const [carregado, setCarregado] = useState(false);
  const [editando, setEditando] = useState({ nome: '', icone: 'briefcase-outline' });
  const tagsRef = useRef([]);       // sempre a lista mais recente (evita salvar uma lista velha)
  const alteracoes = useRef(0);     // conta as mudanças feitas pela pessoa (para a sincronização não sobrescrevê-las)

  const aplicarLista = (lista) => { tagsRef.current = lista; setTags(lista); };
  const mudarLista = (lista) => { alteracoes.current += 1; aplicarLista(lista); };

  // Ao abrir o app: mostra na hora o que está salvo no celular e depois confere a nuvem.
  useEffect(() => {
    let ativo = true;
    (async () => {
      const local = await carregarLocal();
      if (!ativo) return;
      hidratarPreferencias(local.prefs);
      aplicarLista(local.tags);
      // Cada mudança nas Configurações é salva (celular + nuvem).
      aoMudarPreferencias((p) => { alteracoes.current += 1; guardarPreferencias(p); });
      setCarregado(true);
      if (DEPURAR) {
        diagnosticar().then((r) =>
          Alert.alert('Diagnóstico', `Memória do celular: ${r.local}\nFirebase: ${r.firebase}\nTags lidas ao abrir: ${local.tags.length}`)
        );
      }

      const antes = alteracoes.current;
      const nuvem = await sincronizar(local.tags, local.prefs, () => alteracoes.current === antes);
      if (!ativo || !nuvem || alteracoes.current !== antes) return;
      aplicarLista(nuvem.tags);
      hidratarPreferencias(nuvem.prefs);
    })();
    return () => { ativo = false; };
  }, []);

  const adicionarTag = (tag) => {
    const lista = [...tagsRef.current, tag];
    mudarLista(lista);
    guardarTag(tag, lista);
  };

  const editarTag = (id, dados) => {
    const lista = tagsRef.current.map((t) => (t.id === id ? { ...t, ...dados } : t));
    mudarLista(lista);
    guardarTag(lista.find((t) => t.id === id), lista);
  };

  const removerTag = (tag) => {
    const lista = tagsRef.current.filter((t) => t.id !== tag.id);
    mudarLista(lista);
    apagarTag(tag.id, lista);
  };

  const esquerda = VOLTAR[tela]
    ? { icone: 'arrow-left', rotulo: 'Voltar', onPress: () => setTela(VOLTAR[tela]) }
    : undefined;

  // Adicionar tag faz parte do fluxo do Início, então o ícone da casa fica marcado.
  const ativa = NA_BARRA.includes(tela) ? tela : tela === 'adicionar' || tela === 'novaTag' || tela === 'editar' ? 'inicio' : null;

  let conteudo;
  if (!carregado) conteudo = <View style={{ flex: 1, backgroundColor: cores.amarelo }} />; // um instante, enquanto lê o celular
  else if (tela === 'config') conteudo = <Configuracoes />;
  else if (tela === 'como') conteudo = <Descricao />;
  else if (tela === 'assistente') conteudo = <Assistente onNavegar={setTela} />;
  else if (tela === 'adicionar') conteudo = <AdicionarTag onEscolher={(d) => { setAparelho(d); setTela('novaTag'); }} />;
  else if (tela === 'novaTag') conteudo = (
    <NovaTag
      aparelho={aparelho.nome}
      onConfirmar={(dados) => {
        // A tag guarda o id do aparelho pareado: é com ele que o botão TOCAR mede o sinal.
        const agora = Date.now();
        adicionarTag({
          id: String(agora),
          criadoEm: agora,
          nome: (dados && dados.nome) || aparelho.nome,
          icone: (dados && dados.icone) || 'briefcase-outline',
          deviceId: aparelho.id,
        });
        setTela('inicio');
      }}
    />
  ); 
  else if (tela === 'editar') conteudo = <EditarTag tag={editando} onSalvar={(dados) => { editarTag(editando.id, { nome: dados.nome, icone: dados.icone }); setTela('inicio'); }} />;
  else conteudo = <Inicio tags={tags} onAdicionar={() => setTela('adicionar')} onEditar={(tag) => { setEditando(tag); setTela('editar'); }} onRemover={removerTag} onAssistente={() => setTela('assistente')} />;

  return (
    <View style={s.root}>
      <Cabecalho titulo={TITULOS[tela]} fundo={cores.branco} esquerda={esquerda} />
      <View style={{ flex: 1 }}>
        {conteudo}
      </View>
      <BarraNav ativa={ativa} onChange={setTela} fundo={cores.branco} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: cores.branco, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 50 },
});
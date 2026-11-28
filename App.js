import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Platform, StatusBar } from 'react-native';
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
import { carregarLocal, sincronizar, guardarTag, apagarTag, guardarPreferencias } from './src/armazenamento';
import { hidratarPreferencias, aoMudarPreferencias } from './src/preferencias';
import { iniciarEscuta } from './src/escuta';
import IndicadorEscuta from './src/components/IndicadorEscuta';
import { useToque } from './src/bluetooth';

const TITULOS = {
  config: 'CONFIGURAÇÕES',
  inicio: 'TRACKER',
  como: 'COMO USAR',
  assistente: 'ASSISTENTE',
  adicionar: 'ADICIONAR TAG',
  novaTag: 'ADICIONAR TAG',
  editar: 'EDITAR TAG',
};
const SEM_SUGESTAO = { nome: '', icone: null };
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
  const [pedidoVoz, setPedidoVoz] = useState(null); // pergunta ouvida pelo "Hey Tracker", entregue ao Assistente
  const [editando, setEditando] = useState({ nome: '', icone: 'briefcase-outline' });
  const [sugestao, setSugestao] = useState(SEM_SUGESTAO); // nome/ícone pedidos ao Assistente para a próxima tag
  const toque = useToque(); // fica aqui para o Assistente também poder tocar e medir a distância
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

      const antes = alteracoes.current;
      const nuvem = await sincronizar(local.tags, local.prefs, () => alteracoes.current === antes);
      if (!ativo || !nuvem || alteracoes.current !== antes) return;
      aplicarLista(nuvem.tags);
      hidratarPreferencias(nuvem.prefs);
    })();
    return () => { ativo = false; };
  }, []);

  // Escuta por voz ("Hey Tracker"): em qualquer tela, abre o Assistente com a pergunta ouvida.
  // Só liga depois de carregar as preferências (a opção fica nas Configurações).
  useEffect(() => {
    if (!carregado) return undefined;
    return iniciarEscuta((texto) => {
      setPedidoVoz({ id: Date.now(), texto });
      setTela('assistente');
    });
  }, [carregado]);

  // O toque só continua no Início e no Assistente (nas outras telas, como a busca de tags, ele para).
  useEffect(() => {
    if (tela !== 'inicio' && tela !== 'assistente') toque.parar();
  }, [tela]);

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
    if (toque.tocandoId === tag.id) toque.parar();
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
  else if (tela === 'config') conteudo = (
    <Configuracoes
      tags={tags}
      onRestaurar={(d) => {
        // a conta trouxe dados novos: atualiza a tela sem salvar de novo (já foram gravados no celular)
        alteracoes.current += 1;
        aplicarLista(d.tags);
        hidratarPreferencias(d.prefs);
      }}
    />
  );
  else if (tela === 'como') conteudo = <Descricao />;
  else if (tela === 'assistente') conteudo = (
    <Assistente
      onNavegar={setTela}
      pedido={pedidoVoz}
      tags={tags}
      toque={toque}
      onAdicionar={(nome, icone, ap) => {
        setSugestao({ nome: nome || '', icone: icone || null });
        if (ap) { setAparelho({ id: ap.id, nome: ap.nome }); setTela('novaTag'); } // aparelho já escolhido por voz: vai direto para nome e ícone
        else setTela('adicionar');
      }}
      onEditarTag={editarTag}
      onRemoverTag={removerTag}
    />
  );
  else if (tela === 'adicionar') conteudo = <AdicionarTag onEscolher={(d) => { setAparelho(d); setTela('novaTag'); }} />;
  else if (tela === 'novaTag') conteudo = (
    <NovaTag
      key={aparelho.id}
      aparelho={aparelho.nome}
      nomeInicial={sugestao.nome}
      icone={sugestao.icone || 'briefcase-outline'}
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
        setSugestao(SEM_SUGESTAO);
        setTela('inicio');
      }}
    />
  ); 
  else if (tela === 'editar') conteudo = <EditarTag tag={editando} onSalvar={(dados) => { editarTag(editando.id, { nome: dados.nome, icone: dados.icone }); setTela('inicio'); }} />;
  else conteudo = <Inicio tags={tags} toque={toque} onAdicionar={() => { setSugestao(SEM_SUGESTAO); setTela('adicionar'); }} onEditar={(tag) => { setEditando(tag); setTela('editar'); }} onRemover={removerTag} onAssistente={() => setTela('assistente')} />;

  return (
    <View style={s.root}>
      <Cabecalho titulo={TITULOS[tela]} fundo={cores.branco} esquerda={esquerda} />
      <View style={{ flex: 1 }}>
        {conteudo}
      </View>
      <BarraNav ativa={ativa} onChange={setTela} fundo={cores.branco} />
      <IndicadorEscuta />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: cores.branco, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 50 },
});
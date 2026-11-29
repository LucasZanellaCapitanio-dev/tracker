import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, StatusBar } from 'react-native';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { hidratarPreferencias, aoMudarPreferencias, definirPreferencia } from './src/preferencias';
import { iniciarEscuta, pausarEscuta, retomarEscuta, abrirJanelaResposta } from './src/escuta';
import BoasVindas from './src/screens/BoasVindas';
import { falar } from './src/fala';
import { RESUMO_APP } from './src/ajudaFuncoes';
import IndicadorEscuta from './src/components/IndicadorEscuta';
import { useToque } from './src/bluetooth';
import { acordarServidor } from './src/servidor';
import { bipeConcluido, bipeErro, prepararConfirmacao } from './src/confirmacao';

const TITULOS = {
  config: 'CONFIGURAÇÕES',
  inicio: 'TRACKER',
  como: 'COMO USAR',
  assistente: 'ASSISTENTE',
  adicionar: 'ADICIONAR TAG',
  novaTag: 'ADICIONAR TAG',
  editar: 'EDITAR TAG',
};
const CHAVE_BOAS_VINDAS = '@tracker/boasVindasVistas';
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
  const [boasVindas, setBoasVindas] = useState(false); // pergunta da primeira abertura (escuta por voz constante)
  const [pedidos, setPedidos] = useState([]); // FILA de perguntas ouvidas pelo "Tracker", entregues ao Assistente (um pedido novo não apaga o anterior)
  const [editando, setEditando] = useState({ nome: '', icone: 'briefcase-outline' });
  const [sugestao, setSugestao] = useState(SEM_SUGESTAO); // nome/ícone pedidos ao Assistente para a próxima tag
  const toque = useToque(); // fica aqui para o Assistente também poder tocar e medir a distância
  const tagsRef = useRef([]);       // sempre a lista mais recente (evita salvar uma lista velha)
  const alteracoes = useRef(0);     // conta as mudanças feitas pela pessoa (para a sincronização não sobrescrevê-las)

  // O bipe só toca depois que o celular terminou de salvar (assim a pessoa sabe que deu certo).
  const salvou = (promessa) => { Promise.resolve(promessa).then(bipeConcluido, bipeErro); };
  useEffect(() => { prepararConfirmacao(); acordarServidor(); }, []); // o servidor gratuito dorme: acorda ao abrir o app

  // Resposta do Assistente com a tela dele fechada: faixa curta embaixo (toque abre o chat).
  const [aviso, setAviso] = useState(null);
  const timerAviso = useRef(null);
  const mostrarAviso = (texto) => { setAviso(texto); clearTimeout(timerAviso.current); timerAviso.current = setTimeout(() => setAviso(null), 9000); };
  useEffect(() => { if (tela === 'assistente') setAviso(null); }, [tela]);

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
      // Primeira abertura do app (sem tags salvas e sem ter respondido a pergunta): oferece a escuta por voz.
      try {
        const visto = await AsyncStorage.getItem(CHAVE_BOAS_VINDAS);
        if (!visto) {
          if (local.tags.length) AsyncStorage.setItem(CHAVE_BOAS_VINDAS, '1'); // quem já usava o app não precisa da pergunta
          else if (ativo) setBoasVindas(true);
        }
      } catch (e) { /* sem a pergunta, segue normal */ }

      const antes = alteracoes.current;
      const nuvem = await sincronizar(local.tags, local.prefs, () => alteracoes.current === antes);
      if (!ativo || !nuvem || alteracoes.current !== antes) return;
      aplicarLista(nuvem.tags);
      hidratarPreferencias(nuvem.prefs);
    })();
    return () => { ativo = false; };
  }, []);

  // Escuta por voz ("Tracker"): em qualquer tela, entrega a pergunta ouvida ao Assistente.
  // Só liga depois de carregar as preferências (a opção fica nas Configurações).
  useEffect(() => {
    if (!carregado) return undefined;
    return iniciarEscuta((texto) => {
      setPedidos((f) => [...f, { id: `${Date.now()}-${f.length}`, texto }].slice(-5)); // o Assistente trabalha em segundo plano: não troca de tela
    });
  }, [carregado]);

  // O toque só continua no Início e no Assistente (nas outras telas, como a busca de tags, ele para).
  useEffect(() => {
    if (tela !== 'inicio' && tela !== 'assistente') toque.parar();
  }, [tela]);

  const responderBoasVindas = (aceitou) => {
    setBoasVindas(false);
    AsyncStorage.setItem(CHAVE_BOAS_VINDAS, '1').catch(() => {});
    if (!aceitou) {
      falar('Tudo bem. A escuta por voz continua desligada. Você pode ligar depois, em Configurações. Para saber como o app funciona, toque em Como usar, na barra de baixo.');
      return;
    }
    definirPreferencia('escutaVoz', true); // o app pede a permissão do microfone
    bipeConcluido();
    setTimeout(() => { // o assistente fala o resumo do app e abre a escuta para a pessoa responder sem dizer "Tracker"
      pausarEscuta('fala');
      falar(RESUMO_APP, () => { retomarEscuta('fala'); abrirJanelaResposta(); });
    }, 900);
  };

  const adicionarTag = (tag) => {
    const lista = [...tagsRef.current, tag];
    mudarLista(lista);
    salvou(guardarTag(tag, lista));
    return tag;
  };

  // Criada direto pelo Assistente, com o aparelho que ele já escolheu (sem passar pela tela de nome e ícone).
  const criarTagDireto = (nome, icone, ap) => {
    const agora = Date.now();
    return adicionarTag({ id: String(agora), criadoEm: agora, nome: nome || ap.nome, icone: icone || 'briefcase-outline', deviceId: ap.id });
  };

  const editarTag = (id, dados) => {
    const lista = tagsRef.current.map((t) => (t.id === id ? { ...t, ...dados } : t));
    mudarLista(lista);
    salvou(guardarTag(lista.find((t) => t.id === id), lista));
  };

  const removerTag = (tag) => {
    if (toque.tocandoId === tag.id) toque.parar();
    const lista = tagsRef.current.filter((t) => t.id !== tag.id);
    mudarLista(lista);
    salvou(apagarTag(tag.id, lista));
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
  else if (tela === 'assistente') conteudo = null; // o Assistente fica sempre montado (abaixo), só escondido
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

  // O Assistente fica montado o tempo todo: o chat se mantém até fechar o app e ele atende os pedidos de voz sem abrir a tela.
  const assistente = carregado ? (
    <View style={tela === 'assistente' ? { flex: 1 } : undefined}>
      <Assistente
        visivel={tela === 'assistente'}
        onMensagem={mostrarAviso}
        onNavegar={setTela}
        pedidos={pedidos}
        onConsumirPedido={(id) => setPedidos((f) => f.filter((p) => p.id !== id))}
        tags={tags}
        toque={toque}
        onAdicionar={(nome, icone, ap) => {
          setSugestao({ nome: nome || '', icone: icone || null });
          if (ap) { setAparelho({ id: ap.id, nome: ap.nome }); setTela('novaTag'); } // aparelho já escolhido por voz: vai direto para nome e ícone
          else setTela('adicionar');
        }}
        onCriarTag={criarTagDireto}
        onEditarTag={editarTag}
        onRemoverTag={removerTag}
      />
    </View>
  ) : null;

  return (
    <View style={s.root}>
      <Cabecalho titulo={TITULOS[tela]} fundo={cores.branco} esquerda={esquerda} />
      <View style={{ flex: 1 }}>
        {conteudo}
        {assistente}
        {aviso && tela !== 'assistente' ? (
          <TouchableOpacity style={s.aviso} onPress={() => setTela('assistente')} accessible={false} importantForAccessibility="no-hide-descendants">
            <Text style={s.avisoTexto} numberOfLines={4}>{aviso}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <BarraNav ativa={ativa} onChange={setTela} fundo={cores.branco} />
      <IndicadorEscuta />
      <BoasVindas visivel={boasVindas} onAceitar={() => responderBoasVindas(true)} onRecusar={() => responderBoasVindas(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  aviso: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: cores.escuro, paddingHorizontal: 16, paddingVertical: 12 },
  avisoTexto: { color: cores.branco, fontSize: 18, fontWeight: '700' },
  root: { flex: 1, backgroundColor: cores.branco, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 50 },
});
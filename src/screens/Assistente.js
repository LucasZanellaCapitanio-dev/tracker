import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, Keyboard, Platform, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import ConfirmarRemocao from './ConfirmarRemocao';
import { extrairAcoes, achar, montarContexto, iconeDe, limparNome, ICONES } from '../acoes';
import { cores, raio, fonte } from '../theme';
import { pausarEscuta, retomarEscuta } from '../escuta';

// Gravação em voz mono e mais leve (melhor para reconhecer fala)
const GRAVACAO = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 64000 };

// >>> TROQUE pelo endereço que o Render mostrou (sem barra no final) <<<
const API = 'https://tracker-servidor.onrender.com';
const SAUDACAO = 'Olá! Sou o assistente do Tracker. Como posso ajudar?';

// Controle da escuta por voz ("Hey Tracker"): ela pausa enquanto o app fala ou grava, para não ouvir a si mesmo.
let falaAtual = 0;       // identifica a fala em andamento (uma fala nova invalida os avisos da anterior)
let ultimoPedido = 0;    // id do último pedido por voz já enviado (evita reenviar ao voltar para a tela)

// ---------- NAVEGAÇÃO POR PEDIDO (texto ou voz) ----------
// ids iguais aos de tela do App.js
const NOMES_TELAS = { config: 'Configurações', inicio: 'Início', como: 'Como usar', adicionar: 'Adicionar tag' };

const DESTINOS = [
  { id: 'config', re: /\b(configurac\w*|ajustes?|opcoes)\b/ },
  { id: 'como', re: /\b(como usar|tutorial|instrucoes|tela de ajuda)\b/ },
  { id: 'adicionar', re: /\b(adicion\w*|nova|novo|cadastr\w*)\s+(uma\s+|um\s+)?(tag|aparelho|dispositivo)\b/ },
  { id: 'inicio', re: /\b(inicio|tela inicial|principal|home|voltar)\b/ },
];
const VERBO_IR = /\b(ir|va|vai|vamos|abr\w*|ver|mostr\w*|naveg\w*|lev\w*|troc\w*|mud\w*|quero|acess\w*|entr\w*)\b/;

const normalizar = (txt) => (txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();

// Devolve o id da tela pedida ("quero ir para as configurações") ou null.
// Exige um verbo de ir/abrir, ou uma frase curta só com o nome da tela.
function destinoDe(txt) {
  const n = normalizar(txt);
  if (!n) return null;
  if (/^(como|o que|qual|quais|por que|onde|quando)\b/.test(n)) return null; // pergunta: deixa a IA responder
  const achado = DESTINOS.find((d) => d.re.test(n));
  if (!achado) return null;
  if (achado.id === 'adicionar' && /\b(chamad\w*|nome|icone)\b/.test(n)) return null; // tem nome/ícone: a IA cuida
  const curta = n.split(' ').length <= 3;
  return VERBO_IR.test(n) || curta ? achado.id : null;
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Mensagens de aviso/erro não contam como "última resposta" para repetir.
const ehAviso = (t) => /^(Erro|Sem permissão|Gravação muito curta|Falha|Não consegui|Seu celular não tem voz|O áudio ficou)/.test(t);

// "repete", "repita", "de novo", "não entendi"... (só em frases curtas, para não confundir com perguntas)
function pedeRepeticao(txt) {
  const n = (txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\s]/g, ' ').trim();
  const palavras = n.split(/\s+/).filter(Boolean);
  return palavras.length > 0 && palavras.length <= 6 && /\b(repet\w*|repita\w*|de novo|outra vez|nao entendi|nao ouvi)\b/.test(n) && !/\b(toc\w*|remov\w*|medi\w*|adicion\w*)\b/.test(n);
}

function ultimaResposta(lista) {
  for (let i = lista.length - 1; i >= 0; i--) {
    if (lista[i].role === 'assistant' && !ehAviso(lista[i].content)) return lista[i].content;
  }
  return SAUDACAO;
}

function Balao({ role, children, onRepetir }) {
  const robo = role !== 'user';
  return (
    <View style={[s.balao, robo ? s.balaoRobo : s.balaoUsuario]}>
      <View style={s.balaoTopo}>
        <MaterialCommunityIcons name={robo ? 'robot-happy-outline' : 'account'} size={48} color={cores.texto} />
        {robo && onRepetir ? (
          <TouchableOpacity style={s.repetirBalao} onPress={onRepetir} accessibilityRole="button" accessibilityLabel="Repetir esta resposta em voz alta">
            <MaterialCommunityIcons name="volume-high" size={30} color={cores.texto} />
            <Text style={s.repetirBalaoTexto}>REPETIR</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <Text style={s.balaoTexto}>{children}</Text>
    </View>
  );
}

export default function Assistente({ onNavegar, pedido, tags = [], toque, onAdicionar, onEditarTag, onRemoverTag }) {
  const [msgs, setMsgs] = useState([]);
  const [texto, setTexto] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [voz, setVoz] = useState(true);
  const [gravando, setGravando] = useState(false);
  const inicio = useRef(0);
  const gravador = useAudioRecorder(GRAVACAO);
  const timerNav = useRef(null);
  const rolagem = useRef(null);
  const raiz = useRef(null);
  const [alturaTeclado, setAlturaTeclado] = useState(0); // quanto do fim da tela o teclado cobre
  const [remocao, setRemocao] = useState(null); // tag que a IA pediu para remover, esperando o "sim"
  // Valores sempre atuais para as ações assíncronas (medir distância, confirmar remoção).
  const tagsRef = useRef(tags); tagsRef.current = tags;
  const toqueRef = useRef(toque); toqueRef.current = toque;
  const remocaoRef = useRef(null); remocaoRef.current = remocao;
  const vozRef = useRef(true); vozRef.current = voz;
  const montado = useRef(true);
  useEffect(() => () => { montado.current = false; }, []);

  // No Android moderno a tela não encolhe sozinha com o teclado. Aqui mede quanto o teclado cobre da tela
  // (já descontando a barra de navegação do app, que fica embaixo) e sobe a barra de digitar na mesma medida.
  useEffect(() => {
    const abrir = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      const topoTeclado = e.endCoordinates.screenY;
      if (!raiz.current) return;
      raiz.current.measureInWindow((x, y, w, h) => {
        setAlturaTeclado(Math.max(0, Math.round(y + h - topoTeclado)));
        setTimeout(() => rolagem.current?.scrollToEnd({ animated: true }), 50);
      });
    });
    const fechar = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setAlturaTeclado(0));
    return () => { abrir.remove(); fechar.remove(); };
  }, []);

  // se a pessoa sair da tela sozinha antes da navegação automática, cancela
  useEffect(() => () => clearTimeout(timerNav.current), []);

  // se sair da tela no meio de uma gravação, devolve o microfone para a escuta por voz
  useEffect(() => () => retomarEscuta('gravando'), []);

  // Pergunta ouvida pelo "Hey Tracker": envia assim que o Assistente estiver livre.
  const enviarRef = useRef(null);
  enviarRef.current = enviar;
  useEffect(() => {
    if (!pedido || pedido.id === ultimoPedido || carregando || gravando) return;
    ultimoPedido = pedido.id;
    enviarRef.current(pedido.texto);
  }, [pedido, carregando, gravando]);

  // Vai para outra tela depois de mostrar (e falar) a frase, para dar tempo de ler/ouvir
  function irPara(id) {
    clearTimeout(timerNav.current);
    timerNav.current = setTimeout(() => onNavegar && onNavegar(id), 2200);
  }

  function depois(fn) {
    clearTimeout(timerNav.current);
    timerNav.current = setTimeout(fn, 2200);
  }

  function anunciar(texto, quandoLivre) {
    if (!montado.current) return;
    setMsgs((m) => [...m, { role: 'assistant', content: texto }]);
    if (!vozRef.current) return;
    if (!quandoLivre) { falarTexto(texto); return; }
    (async () => { // espera a fala anterior terminar para não cortá-la
      for (let i = 0; i < 20; i++) {
        try { if (!(await Speech.isSpeakingAsync())) break; } catch { break; }
        await esperar(300);
      }
      if (montado.current) falarTexto(texto);
    })();
  }

  // Toca a tag (se ainda não toca) e espera o app medir a distância.
  async function medir(tag) {
    if (toqueRef.current.tocandoId !== tag.id) toqueRef.current.alternar(tag);
    const ini = Date.now();
    while (montado.current && Date.now() - ini < 15000) {
      await esperar(500);
      const { tocandoId, status } = toqueRef.current;
      if (tocandoId === tag.id && status.distancia) {
        anunciar(`A tag ${tag.nome} está ${status.distancia}. Ela continua tocando. Diga parar para encerrar.`, true);
        return;
      }
      if ((tocandoId !== tag.id && Date.now() - ini > 3000) || (tocandoId === tag.id && ['sem_sinal', 'perdido'].includes(status.tipo))) break;
    }
    if (montado.current) anunciar(`Não consegui medir a distância da tag ${tag.nome}. Aproxime-a do celular e confira se está ligada.`, true);
  }

  // Executa os comandos que a IA escreveu entre colchetes. Devolve avisos de falha para juntar à resposta.
  function executar(acoes) {
    const avisos = [];
    const lista = tagsRef.current;
    const alvo = (nome) => {
      const r = achar(lista, nome);
      if (r.tag) return r.tag;
      if (r.varias) avisos.push(`Há mais de uma tag com esse nome: ${r.varias.map((t) => t.nome).join(', ')}. Diga qual.`);
      else avisos.push(lista.length ? `Não achei a tag ${nome}. Suas tags são: ${lista.map((t) => t.nome).join(', ')}.` : 'Você ainda não tem tags.');
      return null;
    };
    for (const a of acoes) {
      const [x, y] = a.args;
      if (a.tipo === 'IR') {
        if (NOMES_TELAS[x]) irPara(x);
      } else if (a.tipo === 'TOCAR') {
        const t = alvo(x);
        if (t && toqueRef.current.tocandoId !== t.id) toqueRef.current.alternar(t);
      } else if (a.tipo === 'PARAR') {
        toqueRef.current.parar();
      } else if (a.tipo === 'MEDIR') {
        const t = alvo(x);
        if (t) medir(t);
      } else if (a.tipo === 'ADICIONAR') {
        const nome = limparNome(x);
        const ic = iconeDe(y);
        depois(() => onAdicionar && onAdicionar(nome, ic));
      } else if (a.tipo === 'RENOMEAR') {
        const t = alvo(x);
        const novo = limparNome(y);
        if (t && !novo) avisos.push('Não entendi o novo nome.');
        else if (t) onEditarTag && onEditarTag(t.id, { nome: novo });
      } else if (a.tipo === 'ICONE') {
        const t = alvo(x);
        const ic = iconeDe(y);
        if (t && !ic) avisos.push(`Ícones disponíveis: ${ICONES.map((i) => i.rotulo.toLowerCase()).join(', ')}.`);
        else if (t) onEditarTag && onEditarTag(t.id, { icone: ic });
      } else if (a.tipo === 'REMOVER') {
        const t = alvo(x);
        if (t) setRemocao(t); // abre a confirmação; só remove depois do "sim"
      }
    }
    return avisos;
  }

  // Mostra (e fala) a resposta da IA e executa os comandos dela.
  function mostrarResposta(base, resposta) {
    const { limpo, acoes } = extrairAcoes(resposta);
    const avisos = executar(acoes);
    const final = [limpo, ...avisos].filter(Boolean).join(' ') || (acoes.length ? 'Pronto.' : 'Sem resposta.');
    setMsgs([...base, { role: 'assistant', content: final }]);
    if (voz) falarTexto(final);
  }

  // "sim" / "não" falados ou digitados enquanto a confirmação de remoção está aberta.
  function respostaConfirmacao(txt) {
    if (!remocaoRef.current) return null;
    const n = normalizar(txt);
    if (n.split(' ').length > 3) return null;
    if (/^(sim|confirmo|confirmar|pode|remova|remove|isso|claro)\b/.test(n)) return 'sim';
    if (/^(nao|cancela\w*|deixa|esquece)\b/.test(n)) return 'nao';
    return null;
  }

  function resolverRemocao(sim) {
    const tag = remocaoRef.current;
    if (!tag) return;
    remocaoRef.current = null;
    setRemocao(null);
    if (sim) {
      onRemoverTag && onRemoverTag(tag);
      anunciar(`A tag ${tag.nome} foi removida.`);
    } else {
      anunciar(`Tudo bem, mantive a tag ${tag.nome}.`);
    }
  }

  function navegar(id) {
    const frase = `Navegando para a tela ${NOMES_TELAS[id]}.`;
    setMsgs((m) => [...m, { role: 'assistant', content: frase }]);
    if (voz) falarTexto(frase);
    irPara(id);
  }

  // o próprio celular fala a resposta (grátis, sem servidor)
  function avisar(texto) {
    setMsgs((m) => [...m, { role: 'assistant', content: texto }]);
  }

  async function falarTexto(texto) {
    const id = ++falaAtual;
    const liberar = () => { if (id === falaAtual) retomarEscuta('fala'); }; // só a fala mais recente libera a escuta
    pausarEscuta('fala');
    setTimeout(liberar, Math.min(90000, 4000 + texto.length * 100)); // garantia: nunca deixa a escuta pausada para sempre
    try {
      Speech.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const opcoes = {
        language: 'pt-BR',
        rate: 0.95,
        onDone: liberar,
        onStopped: liberar,
        onError: () => { liberar(); avisar('Não consegui falar a resposta em voz alta.'); },
      };
      try {
        const vozes = await Speech.getAvailableVoicesAsync();
        const pt = vozes.find((v) => (v.language || '').toLowerCase().replace('_', '-') === 'pt-br')
          || vozes.find((v) => (v.language || '').toLowerCase().startsWith('pt'));
        if (pt) opcoes.voice = pt.identifier;
        else if (vozes.length > 0) avisar('Seu celular não tem voz em português. Instale em Configurações, Idioma, Saída de texto para fala.');
      } catch { /* sem lista de vozes: tenta falar mesmo assim */ }
      Speech.speak(texto, opcoes);
    } catch (e) {
      liberar();
      avisar(`Erro na voz: ${e?.message ?? e}`);
    }
  }

  // Liga/desliga a voz da IA. Desligando, para de falar na hora.
  function alternarVoz() {
    if (voz) Speech.stop();
    setVoz(!voz);
  }

  // Sem parâmetro, envia o que está digitado. Com um texto (pedido por voz), envia esse texto.
  async function enviar(entrada) {
    const doTeclado = typeof entrada !== 'string';
    const pergunta = (doTeclado ? texto : entrada).trim();
    if (!pergunta || carregando) return;
    const novas = [...msgs, { role: 'user', content: pergunta }];
    setMsgs(novas);
    if (doTeclado) setTexto('');
    const conf = respostaConfirmacao(pergunta);
    if (conf) { resolverRemocao(conf === 'sim'); return; }
    if (remocaoRef.current) { remocaoRef.current = null; setRemocao(null); } // outro assunto: cancela a remoção
    if (pedeRepeticao(pergunta)) {
      falarTexto(ultimaResposta(msgs)); // repete exatamente o que foi dito, sem perguntar de novo à IA
      return;
    }
    const destinoLocal = destinoDe(pergunta);
    if (destinoLocal) {
      navegar(destinoLocal);
      return;
    }
    setCarregando(true);
    try {
      const r = await fetch(`${API}/ajuda`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensagens: novas, contexto: montarContexto(tagsRef.current, toqueRef.current.tocandoId, toqueRef.current.status) }),
      });
      const { texto: resposta, erro } = await r.json();
      if (!resposta) { setMsgs([...novas, { role: 'assistant', content: erro ?? 'Sem resposta.' }]); return; }
      mostrarResposta(novas, resposta);
    } catch {
      setMsgs([...novas, { role: 'assistant', content: 'Não consegui responder agora.' }]);
    } finally {
      setCarregando(false);
    }
  }

  // Envia o áudio com XMLHttpRequest. O fetch do Expo não aceita arquivo no FormData
  // ("Unsupported FormDataPart implementation"), mas o XMLHttpRequest aceita.
  function enviarAudio(uri, historico, contexto) {
    return new Promise((resolve, reject) => {
      const f = new FormData();
      f.append('audio', { uri, name: 'voz.m4a', type: 'audio/m4a' });
      f.append('historico', JSON.stringify(historico));
      f.append('contexto', contexto);
      const xhr = new XMLHttpRequest();
      xhr.timeout = 90000; // o servidor gratuito pode demorar a acordar
      xhr.onload = () => {
        try { resolve(JSON.parse(xhr.responseText)); } catch (e) { reject(new Error('resposta inválida do servidor')); }
      };
      xhr.onerror = () => reject(new Error('sem conexão com o servidor'));
      xhr.ontimeout = () => reject(new Error('o servidor demorou demais'));
      xhr.open('POST', `${API}/voz`);
      xhr.send(f);
    });
  }

  // 1º toque: começa a gravar. 2º toque: para, envia e toca a resposta.
  async function falar() {
    if (carregando) return;
    if (!gravando) {
      try {
        Speech.stop(); // a voz do app não pode ser gravada junto
        pausarEscuta('gravando'); // o microfone é só da gravação
        const { granted } = await requestRecordingPermissionsAsync();
        if (!granted) {
          retomarEscuta('gravando');
          setMsgs([...msgs, { role: 'assistant', content: 'Sem permissão do microfone. Ative nas permissões do app Tracker, nas configurações do celular.' }]);
          return;
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await gravador.prepareToRecordAsync();
        gravador.record();
        inicio.current = Date.now();
        setGravando(true);
      } catch (e) {
        retomarEscuta('gravando');
        setMsgs([...msgs, { role: 'assistant', content: `Erro ao gravar: ${e?.message ?? e}` }]);
      }
      return;
    }
    setGravando(false);
    if (Date.now() - inicio.current < 1000) {
      await gravador.stop();
      retomarEscuta('gravando');
      setMsgs([...msgs, { role: 'assistant', content: 'Gravação muito curta. Fale por pelo menos 2 segundos.' }]);
      return;
    }
    setCarregando(true);
    try {
      await gravador.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (!gravador.uri) throw new Error('sem arquivo');
      const d = await enviarAudio(gravador.uri, msgs, montarContexto(tagsRef.current, toqueRef.current.tocandoId, toqueRef.current.status));
      if (!d.texto) {
        setMsgs([...msgs, { role: 'assistant', content: d.erro ?? 'Sem resposta.' }]);
        return;
      }
      const conf = respostaConfirmacao(d.pergunta);
      if (conf) {
        setMsgs([...msgs, { role: 'user', content: d.pergunta }]);
        resolverRemocao(conf === 'sim');
        return;
      }
      if (remocaoRef.current) { remocaoRef.current = null; setRemocao(null); }
      if (pedeRepeticao(d.pergunta)) {
        setMsgs([...msgs, { role: 'user', content: d.pergunta }]);
        falarTexto(ultimaResposta(msgs));
        return;
      }
      const destinoLocal = destinoDe(d.pergunta);
      if (destinoLocal) {
        setMsgs([...msgs, { role: 'user', content: d.pergunta }]);
        navegar(destinoLocal);
        return;
      }
      mostrarResposta([...msgs, ...(d.pergunta ? [{ role: 'user', content: d.pergunta }] : [])], d.texto);
    } catch (e) {
      setMsgs([...msgs, { role: 'assistant', content: `Erro ao enviar o áudio: ${e?.message ?? e}` }]);
    } finally {
      retomarEscuta('gravando');
      setCarregando(false);
    }
  }

  return (
    <View ref={raiz} collapsable={false} style={[s.tela, { paddingBottom: alturaTeclado }]}>
      <TouchableOpacity
        style={[s.voz, !voz && s.vozOff]}
        onPress={alternarVoz}
        accessibilityRole="switch"
        accessibilityLabel={voz ? 'Voz ligada. Toque para desligar' : 'Voz desligada. Toque para ligar'}
        accessibilityState={{ checked: voz }}
      >
        {/* bolinha à direita = voz ligada | à esquerda = voz desligada */}
        {!voz && <View style={s.vozBolinha} />}
        <Text style={s.vozTexto}>VOZ</Text>
        {voz && <View style={s.vozBolinha} />}
      </TouchableOpacity>


      <ScrollView ref={rolagem} contentContainerStyle={s.pad} onContentSizeChange={() => rolagem.current?.scrollToEnd({ animated: true })}>
        <Balao role="assistant" onRepetir={() => falarTexto(SAUDACAO)}>{SAUDACAO}</Balao>
        {msgs.map((m, i) => (
          <Balao key={i} role={m.role} onRepetir={m.role === 'assistant' && !ehAviso(m.content) ? () => falarTexto(m.content) : undefined}>{m.content}</Balao>
        ))}
        {gravando ? <Balao role="assistant">Estou ouvindo... toque no microfone para enviar.</Balao> : null}
        {carregando ? <Balao role="assistant">Pensando...</Balao> : null}
      </ScrollView>

      <View style={s.entradaBorda}>
        <View style={s.entrada}>
          <MaterialCommunityIcons name="magnify" size={44} color={cores.texto} />
          <TextInput
            style={s.campo}
            value={texto}
            onChangeText={setTexto}
            placeholder="Sua dúvida..."
            placeholderTextColor={cores.escuro}
            accessibilityLabel="Escreva sua dúvida"
            onSubmitEditing={enviar}
          />
          {texto.trim() ? (
            <TouchableOpacity style={s.enviar} onPress={enviar} accessibilityRole="button" accessibilityLabel="Enviar mensagem">
              <MaterialCommunityIcons name="send" size={38} color={cores.texto} />
            </TouchableOpacity>
          ) : null}
          {/* Microfone sempre fixo no canto direito da barra */}
          <TouchableOpacity style={[s.mic, gravando && s.micGravando]} onPress={falar} accessibilityRole="button" accessibilityLabel={gravando ? 'Gravando. Toque para enviar' : 'Falar com o assistente'}>
            <MaterialCommunityIcons name={gravando ? 'stop' : 'microphone'} size={48} color={cores.branco} />
          </TouchableOpacity>
        </View>
      </View>

      <ConfirmarRemocao
        visivel={!!remocao}
        nome={remocao ? remocao.nome.toLowerCase() : ''}
        onCancelar={() => resolverRemocao(false)}
        onConfirmar={() => resolverRemocao(true)}
      />
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.amarelo },
  balaoTopo: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  repetirBalao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: raio.pill,
    backgroundColor: cores.amarelo,
  },
  repetirBalaoTexto: { fontSize: 20, fontWeight: '800', color: cores.texto },
  voz: {
    alignSelf: 'center',
    width: 240,
    height: 56,
    marginTop: 12,
    borderRadius: raio.pill,
    backgroundColor: cores.azul,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  vozOff: { backgroundColor: cores.cinza },
  vozTexto: { flex: 1, textAlign: 'center', fontSize: fonte.titulo - 4, fontWeight: '800', color: cores.texto },
  vozBolinha: { width: 40, height: 40, borderRadius: 20, backgroundColor: cores.texto },
  pad: { padding: 16, gap: 14 },
  balao: { maxWidth: '88%', borderRadius: raio.cartao, padding: 18, gap: 6, backgroundColor: cores.branco },
  balaoRobo: { alignSelf: 'flex-start' },
  balaoUsuario: { alignSelf: 'flex-end' },
  balaoTexto: { fontSize: 28, fontWeight: '800', color: cores.texto },
  entradaBorda: {
    margin: 12,
  },
  entrada: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 14,
    paddingRight: 6,
    height: 96,
    borderRadius: raio.pill,
    backgroundColor: cores.branco,
  },
  campo: { flex: 1, minWidth: 0, fontSize: 28, fontWeight: '700', color: cores.texto },
  enviar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: cores.amarelo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micGravando: { backgroundColor: '#E53935' },
  mic: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: cores.texto,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
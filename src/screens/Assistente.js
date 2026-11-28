import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, Keyboard, Platform, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import ConfirmarRemocao from './ConfirmarRemocao';
import { limparEmail, limparSenha, extrairAcoes, achar, montarContexto, iconeDe, limparNome, norm, ICONES, soletrar, campoDe, trocarCaractere, inserirApos, apagarCaractere, substituirTrecho } from '../acoes';
import { pausarSom, retomarSom, buscarProximos, descreverProximidade } from '../bluetooth';
import { obterConta } from '../conta';
import { obterRascunho, definirRascunho, limparRascunho, entregarRascunho } from '../rascunhoConta';
import { cores, raio, fonte } from '../theme';
import { pausarEscuta, retomarEscuta } from '../escuta';

// Gravação em voz mono e mais leve (melhor para reconhecer fala)
const GRAVACAO = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 64000 };

// >>> TROQUE pelo endereço que o Render mostrou (sem barra no final) <<<
const API = 'https://tracker-servidor.onrender.com';
const SAUDACAO = 'Olá! Sou o assistente do Tracker. Como posso ajudar?';

// Controle da escuta por voz ("Hey Tracker"): ela pausa enquanto o app fala ou grava, para não ouvir a si mesmo.
let falaAtual = 0;       // identifica a fala em andamento (uma fala nova invalida os avisos da anterior)
let ultimaBusca = { t: 0, lista: [] }; // aparelhos achados na última busca por voz (para "adicionar o aparelho X")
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
    if (lista[i].role === 'assistant' && !ehAviso(lista[i].content)) return lista[i].fala ?? lista[i].content;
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
  useEffect(() => () => { montado.current = false; limparRascunho(); retomarSom('assistente'); retomarSom('fala'); }, []);
  const buscando = useRef(false);
  // O beep do rastreamento fica mudo enquanto a conversa com a IA acontece e volta sozinho depois.
  const pedidoPendente = !!pedido && pedido.id !== ultimoPedido;
  useEffect(() => {
    if (carregando || gravando || pedidoPendente) pausarSom('assistente'); else retomarSom('assistente');
  }, [carregando, gravando, pedidoPendente]);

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

  function contextoAtual() {
    const t = toqueRef.current;
    let c = montarContexto(tagsRef.current, t.tocandoId, t.status);
    const co = obterConta();
    c += co ? ` Conta: conectado em ${co.email}.` : ' Conta: sem login (visitante).';
    const r = obterRascunho();
    if (r) c += ` Rascunho da conta (modo ${r.modo}): e-mail ${r.email ? r.email.length + ' caracteres' : 'vazio'}, senha ${r.senha ? r.senha.length + ' caracteres' : 'vazia'}${r.aguardando ? ', aguardando confirmação' : ''}.`;
    if (Date.now() - ultimaBusca.t < 300000 && ultimaBusca.lista.length) {
      c += ` Aparelhos achados na última busca: ${ultimaBusca.lista.map((d, i) => `${i + 1}) "${limparNome(d.nome)}"`).join('; ')}.`;
    }
    return c;
  }

  const semSegredo = (arr) => arr.map(({ role, content }) => ({ role, content }));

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

  // Procura aparelhos BLE por perto e lê os nomes (os que ainda não são tags).
  async function buscar() {
    if (buscando.current) return;
    buscando.current = true;
    try {
      const parou = !!toqueRef.current.tocandoId;
      if (parou) toqueRef.current.parar(); // a busca e o toque usam o mesmo scanner
      const r = await buscarProximos(6000);
      if (!montado.current) return;
      const pre = parou ? 'Parei o toque para procurar. ' : '';
      if (r.erro) {
        const m = { indisponivel: 'O Bluetooth não está disponível nesta versão do app.', permissao: 'Permita o Bluetooth para o Tracker nas permissões do celular.', desligado: 'O Bluetooth está desligado. Ligue e peça de novo.', busca: 'Não consegui procurar. Confira se a localização do celular está ligada.' };
        anunciar(pre + m[r.erro], true);
        return;
      }
      const ja = (id) => tagsRef.current.some((t) => t.deviceId && String(t.deviceId).toUpperCase() === String(id).toUpperCase());
      const nomeados = r.lista.filter((d) => d.nome).sort((a, b) => (b.rssi ?? -999) - (a.rssi ?? -999));
      const novos = nomeados.filter((d) => !ja(d.id)).slice(0, 8);
      const semNome = r.lista.length - nomeados.length;
      ultimaBusca = { t: Date.now(), lista: novos };
      let t;
      if (!novos.length) {
        t = 'Não achei aparelhos com nome para cadastrar. Aproxime a tag do celular e peça de novo.';
      } else {
        const lista = novos.map((d) => `${limparNome(d.nome)}${d.rssi != null ? ', ' + descreverProximidade(d.rssi) : ''}`).join('; ');
        t = `Achei ${novos.length} ${novos.length === 1 ? 'aparelho' : 'aparelhos'} com nome: ${lista}.`;
      }
      if (semNome > 0) t += ` Também achei ${semNome} sem nome. Para vê-los, abra Adicionar tag.`;
      if (novos.length) t += ` Para cadastrar, diga, por exemplo: adicionar ${limparNome(novos[0].nome)} com o nome mala.`;
      anunciar(pre + t, true);
    } finally {
      buscando.current = false;
    }
  }

  // Texto de conferência: o e-mail aparece escrito; a senha só é soletrada em voz (a tela mostra "oculta").
  function mensagemConta(r, campos) {
    const mostra = [];
    const fala = [];
    if (campos.has('email') && r.email) { mostra.push(`E-mail: ${r.email}.`); fala.push(`E-mail: ${soletrar(r.email)}.`); }
    if (campos.has('senha') && r.senha) { mostra.push(`Senha: oculta, ${r.senha.length} caracteres.`); fala.push(`Senha: ${soletrar(r.senha)}.`); }
    const faltando = [!r.email && 'o e-mail', !r.senha && 'a senha'].filter(Boolean);
    const fim = faltando.length ? ` Falta dizer ${faltando.join(' e ')}.` : ' Está certo? Diga sim para preencher, ou diga o que trocar.';
    return { content: mostra.join(' ') + fim, fala: fala.join(' ') + fim };
  }

  function anunciarConta(r, campos) {
    const m = mensagemConta(r, campos);
    setMsgs((l) => [...l, { role: 'assistant', content: m.content, fala: m.fala }]);
    if (vozRef.current) falarTexto(m.fala);
  }

  function preencherConta(r) {
    const falta = [!r.email && 'o e-mail', !r.senha && 'a senha'].filter(Boolean);
    if (falta.length) { anunciar(`Ainda falta dizer ${falta.join(' e ')}.`); return; }
    if (r.senha.length < 6) { anunciar('A senha precisa ter pelo menos 6 caracteres. Diga a senha de novo ou acrescente caracteres.'); return; }
    const criar = r.modo !== 'entrar';
    anunciar(criar
      ? 'Vou abrir as Configurações e preencher o e-mail, a senha e a confirmação da senha. Depois, toque em CRIAR CONTA.'
      : 'Vou abrir as Configurações e preencher o e-mail e a senha. Depois, toque em ENTRAR.');
    depois(() => { entregarRascunho(); onNavegar && onNavegar('config'); });
  }

  // Respostas locais (sem IA) enquanto o e-mail e a senha esperam confirmação. Devolve true se tratou.
  function tratarConta(pergunta) {
    const r = obterRascunho();
    if (!r || !r.aguardando || remocaoRef.current) return false;
    const n = normalizar(pergunta);
    const palavras = n.split(' ').filter(Boolean).length;
    if (palavras <= 8 && /\b(repet\w*|ler|leia|solet\w*|fale|fala|diga|diz)\b/.test(n) && /\b(senha|mail|email)\b/.test(n)) {
      const campos = new Set();
      if (/senha/.test(n)) campos.add('senha');
      if (/mail/.test(n)) campos.add('email');
      anunciarConta(r, campos);
      return true;
    }
    if (palavras <= 3 && (/^(sim|correto|certo|confirmo|confirmar|preenche|preencher|isso|isso mesmo)\b/.test(n) || /^(esta|ta) (certo|correto)$/.test(n) || n === 'pode preencher')) { preencherConta(r); return true; }
    if (palavras <= 3 && /^(cancela\w*|deixa|esquece|apaga\w*)\b/.test(n)) { limparRascunho(); anunciar('Tudo bem, apaguei os dados da conta.'); return true; }
    if (palavras <= 3 && /^(nao|errado|incorreto)\b/.test(n)) { anunciar('Diga o que trocar, por exemplo: troque a terceira letra da senha por m. Ou diga cancelar.'); return true; }
    return false;
  }

  // Executa os comandos que a IA escreveu entre colchetes.
  // Devolve avisos de falha (para juntar à resposta) e, se mexeu em e-mail/senha, a mensagem de conferência.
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
    const logado = obterConta();
    let rasc = obterRascunho();
    let ctx = null; // { campos: Set, ditou }
    const garantir = () => {
      if (!rasc) rasc = { modo: 'criar', email: '', senha: '', aguardando: false };
      if (!ctx) ctx = { campos: new Set(), ditou: false };
      return rasc;
    };
    let avisouLogado = false;
    const editar = (a, fn) => {
      const campo = campoDe(a.args[0]);
      if (!campo || !rasc || !rasc[campo]) { avisos.push('Ainda não tenho esse dado. Diga o e-mail e a senha primeiro.'); return; }
      const r = fn(rasc[campo]);
      if (r.erro) { avisos.push(r.erro); return; }
      garantir()[campo] = r.valor;
      ctx.campos.add(campo);
    };
    for (const a of acoes) {
      const [x, y] = a.args;
      if (['EMAIL', 'SENHA', 'CONTA', 'TROCAR', 'INSERIR', 'APAGAR', 'SUBSTITUIR', 'LER'].includes(a.tipo) && logado) {
        if (!avisouLogado) { avisouLogado = true; avisos.push(`Você já está conectado à conta ${logado.email}. Saia da conta, em Configurações, antes de criar ou entrar em outra.`); }
        continue;
      }
      if (a.tipo === 'IR') {
        if (NOMES_TELAS[x]) irPara(x);
      } else if (a.tipo === 'TOCAR') {
        const t = alvo(x);
        if (t) {
          const tq = toqueRef.current;
          if (tq.tocandoId !== t.id) tq.alternar(t);
          else if (['sem_sinal', 'perdido'].includes(tq.status.tipo)) { tq.parar(); setTimeout(() => toqueRef.current.alternar(t), 400); } // estava "tocando" sem sinal: recomeça
        }
      } else if (a.tipo === 'PARAR') {
        toqueRef.current.parar();
      } else if (a.tipo === 'MEDIR') {
        const t = alvo(x);
        if (t) medir(t);
      } else if (a.tipo === 'BUSCAR') {
        buscar();
      } else if (a.tipo === 'ADICIONAR') {
        const nome = limparNome(x);
        const ic = iconeDe(y);
        const pedido = a.args[2];
        let ap = null;
        if (pedido) {
          const lb = Date.now() - ultimaBusca.t < 300000 ? ultimaBusca.lista : [];
          const alvoN = norm(pedido);
          ap = /^\d+$/.test(pedido.trim())
            ? lb[parseInt(pedido, 10) - 1]
            : lb.find((d) => norm(d.nome) && (norm(d.nome).includes(alvoN) || alvoN.includes(norm(d.nome))));
          if (!ap) { avisos.push('Não achei esse aparelho na última busca. Peça para procurar os aparelhos por perto.'); continue; }
        }
        depois(() => onAdicionar && onAdicionar(nome, ic, ap ? { id: ap.id, nome: ap.nome } : null));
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
      } else if (a.tipo === 'EMAIL') {
        garantir().email = limparEmail(a.args.join('|'));
        ctx.campos.add('email'); ctx.ditou = true;
      } else if (a.tipo === 'SENHA') {
        garantir().senha = limparSenha(a.args.join('|'));
        ctx.campos.add('senha'); ctx.ditou = true;
      } else if (a.tipo === 'CONTA') {
        garantir().modo = /entr/.test(norm(x)) ? 'entrar' : 'criar';
        if (rasc.email) ctx.campos.add('email');
        if (rasc.senha) ctx.campos.add('senha');
      } else if (a.tipo === 'TROCAR') {
        editar(a, (v) => trocarCaractere(v, y, a.args.slice(2).join('|')));
      } else if (a.tipo === 'INSERIR') {
        editar(a, (v) => inserirApos(v, y, a.args.slice(2).join('|')));
      } else if (a.tipo === 'APAGAR') {
        editar(a, (v) => apagarCaractere(v, y));
      } else if (a.tipo === 'SUBSTITUIR') {
        editar(a, (v) => substituirTrecho(v, y, a.args.slice(2).join('|')));
      } else if (a.tipo === 'LER') {
        const c = campoDe(x);
        if (!rasc || (!rasc.email && !rasc.senha)) avisos.push('Ainda não tenho e-mail nem senha para ler.');
        else { garantir(); if (c) ctx.campos.add(c); else { ctx.campos.add('email'); ctx.campos.add('senha'); } }
      }
    }
    let conta = null;
    if (ctx && rasc) {
      if (ctx.campos.size === 0) { ctx.campos.add('email'); ctx.campos.add('senha'); }
      rasc.aguardando = true;
      definirRascunho(rasc);
      conta = { ...mensagemConta(rasc, ctx.campos), ditou: ctx.ditou };
    }
    return { avisos, conta };
  }

  // Mostra (e fala) a resposta da IA e executa os comandos dela.
  function mostrarResposta(base, resposta) {
    const { limpo, acoes } = extrairAcoes(resposta);
    const { avisos, conta } = executar(acoes);
    let lista = base;
    if (conta && conta.ditou) { // a pessoa ditou os dados: apaga a frase dela do histórico (não fica na tela nem vai de novo ao servidor)
      let k = -1;
      base.forEach((m, idx) => { if (m.role === 'user') k = idx; });
      if (k >= 0) lista = base.map((m, idx) => (idx === k ? { ...m, content: '(Você ditou os dados da conta.)' } : m));
    }
    let msg;
    if (conta) {
      msg = { role: 'assistant', content: [conta.content, ...avisos].join(' '), fala: [conta.fala, ...avisos].join(' ') };
    } else {
      const final = [limpo, ...avisos].filter(Boolean).join(' ') || (acoes.length ? 'Pronto.' : 'Sem resposta.');
      msg = { role: 'assistant', content: final };
    }
    setMsgs([...lista, msg]);
    if (voz) falarTexto(msg.fala ?? msg.content);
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
    const liberar = () => { if (id === falaAtual) { retomarEscuta('fala'); retomarSom('fala'); } }; // só a fala mais recente libera a escuta e o beep
    pausarEscuta('fala');
    pausarSom('fala');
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
    if (tratarConta(pergunta)) return;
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
        body: JSON.stringify({ mensagens: semSegredo(novas), contexto: contextoAtual() }),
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
      const d = await enviarAudio(gravador.uri, semSegredo(msgs), contextoAtual());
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
      if (obterRascunho() && obterRascunho().aguardando && !remocaoRef.current) {
        setMsgs([...msgs, { role: 'user', content: d.pergunta }]);
        if (tratarConta(d.pergunta)) return;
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
          <Balao key={i} role={m.role} onRepetir={m.role === 'assistant' && !ehAviso(m.content) ? () => falarTexto(m.fala ?? m.content) : undefined}>{m.content}</Balao>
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
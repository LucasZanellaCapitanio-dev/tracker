import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, ScrollView, Switch, Alert, Keyboard, Platform, StyleSheet } from 'react-native';
import Cartao from '../components/Cartao';
import Botao from '../components/Botao';
import { cores, fonte } from '../theme';
import { usePreferencias, definirPreferencia, obterPreferencias } from '../preferencias';
import { useEstadoEscuta, pausarEscuta, retomarEscuta } from '../escuta';
import { useConta, criarConta, entrarConta, sairConta, recuperarSenha, traduzirErro, verificarCredenciais, limparVisitante, excluirConta, credencialGoogle, vincularGoogle, entrarComCredencial } from '../conta';
import { conciliarAposEntrar, espelharNaNuvem } from '../armazenamento';
import { falar } from '../fala';
import { bipeConcluido, bipeErro } from '../confirmacao';
import { consumirEntrega, guardarParaReabrir, aoEntregar, limparRascunho } from '../rascunhoConta';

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

// Pergunta se os dados de visitante (salvos antes de entrar) vão para a conta. Eles são apagados de qualquer forma.
function perguntarPassar(n) {
  return new Promise((resolve) => {
    Alert.alert(
      'Dados de visitante',
      'Você tem ' + n + (n === 1 ? ' tag salva' : ' tags salvas') + ' como visitante. Quer passá-' + (n === 1 ? 'la' : 'las') + ' para a conta? Os dados de visitante serão apagados de qualquer forma.',
      [
        { text: 'NÃO PASSAR', onPress: () => resolve(false) },
        { text: 'PASSAR PARA A CONTA', onPress: () => resolve(true) },
      ],
      { cancelable: false }
    );
  });
}

export default function Configuracoes({ tags = [], onRestaurar = () => {} }) {
  const p = usePreferencias();
  const escuta = useEstadoEscuta();
  const conta = useConta();
  const statusEscuta = escuta.aviso || (escuta.fase === 'ouvindo' ? 'Ouvindo sua pergunta...' : 'Escutando. Diga "Tracker".');

  const [modo, setModo] = useState('inicio'); // inicio | criar | entrar
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [senha2, setSenha2] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [info, setInfo] = useState('');

  // Teclado: no Android moderno a tela não encolhe sozinha. Mede quanto o teclado cobre e sobe o conteúdo.
  const raiz = useRef(null);
  const rolagem = useRef(null);
  const [alturaTeclado, setAlturaTeclado] = useState(0);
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

  // A escuta por voz continua com o formulário aberto (o ícone não some e dá para falar com a IA).
  // Se "Tracker" levar ao Assistente, o que já foi preenchido é guardado na memória e volta ao reabrir.
  const formRef = useRef({});
  formRef.current = { modo, email, senha, conta };
  useEffect(() => () => {
    const f = formRef.current;
    if ((f.modo === 'criar' || f.modo === 'entrar') && !f.conta && (f.email || f.senha)) {
      guardarParaReabrir({ modo: f.modo, email: f.email, senha: f.senha, aguardando: true });
    }
  }, []);

  // Fala um aviso (com a escuta pausada) e devolve uma promessa que termina quando acabar.
  function falarAviso(texto) {
    return new Promise((resolve) => {
      let fim = false;
      const acabar = () => { if (fim) return; fim = true; retomarEscuta('fala'); resolve(); };
      pausarEscuta('fala');
      setTimeout(acabar, Math.min(20000, 3000 + texto.length * 90));
      falar(texto, acabar); // fala.js tem a voz única do app e a garantia de tempo
    });
  }

  // O Assistente pode ditar o e-mail e a senha: abre o formulário já preenchido (a pessoa só toca no botão final).
  const aplicarEntrega = () => {
    const e = consumirEntrega();
    if (!e || conta) return;
    if (e.modo === 'google') {
      falarAviso('Vai aparecer a lista de contas do Google. Use o TalkBack para escolher o seu e-mail e confirmar.').then(() => entrarGoogle());
      return;
    }
    abrir(e.modo === 'entrar' ? 'entrar' : 'criar');
    setEmail(e.email);
    setSenha(e.senha);
    setSenha2(e.senha);
    setTimeout(() => rolagem.current?.scrollToEnd({ animated: true }), 300);
    falarAviso(e.modo === 'entrar'
      ? 'Pronto. E-mail e senha preenchidos. Use o TalkBack para tocar no botão ENTRAR.'
      : 'Pronto. E-mail, senha e confirmação da senha preenchidos. Use o TalkBack para tocar no botão CRIAR CONTA.');
  };
  const aplicarRef = useRef(null); aplicarRef.current = aplicarEntrega;
  // Na abertura da tela e também quando o Assistente (que fica em segundo plano) entrega algo com a tela já aberta.
  useEffect(() => {
    aplicarRef.current();
    return aoEntregar(() => aplicarRef.current());
  }, []);

  // Erro na tela + bipe grave (menos quando a pessoa só fechou a lista de contas do Google).
  const falhou = (x) => { setErro(traduzirErro(x)); if (!(x && x.code === 'google/cancelado')) bipeErro(); };
  const mudarPref = (chave, valor) => { definirPreferencia(chave, valor); bipeConcluido(); };

  const abrir = (m) => { setModo(m); setErro(''); setInfo(''); setSenha(''); setSenha2(''); setMostrar(false); };
  const fechar = () => { abrir('inicio'); setEmail(''); limparRascunho(); Keyboard.dismiss(); };

  async function confirmar() {
    setErro(''); setInfo('');
    const e = email.trim();
    if (!e || !senha) { setErro('Preencha o e-mail e a senha.'); return; }
    if (modo === 'criar') {
      if (senha !== senha2) { setErro('As duas senhas não são iguais.'); return; }
    }
    setOcupado(true);
    try {
      if (modo === 'criar') {
        await criarConta(e, senha);
        try { await espelharNaNuvem(tags, obterPreferencias()); } catch (x) { /* reenvia na próxima abertura */ }
        fechar();
        bipeConcluido();
        Alert.alert('Conta criada', 'Seus dados agora estão protegidos na conta ' + e + '. Enviamos um e-mail para confirmar o endereço. Se reinstalar o app, toque em JÁ TENHO CONTA para recuperá-los.');
      } else {
        await verificarCredenciais(e, senha); // 1) confere a senha sem mexer em nada
        const passar = tags.length > 0 ? await perguntarPassar(tags.length) : false; // 2) pergunta
        await limparVisitante(); // 3) apaga a cópia de visitante da nuvem
        await entrarConta(e, senha); // 4) entra
        let sincronizou = true;
        try {
          const novo = await conciliarAposEntrar(tags, obterPreferencias(), passar); // 5) passa ou descarta os dados
          onRestaurar(novo);
        } catch (x) {
          sincronizou = false;
          if (!passar) { try { await sairConta(); } catch (y) { /* segue */ } throw x; } // não deixa dado de visitante subir sem a pessoa querer
        }
        fechar();
        bipeConcluido();
        Alert.alert(
          'Conta conectada',
          sincronizou ? 'Você entrou em ' + e + '. Seus dados estão sincronizados.' : 'Você entrou em ' + e + ', mas não deu para sincronizar os dados agora. Abra o app de novo com internet.'
        );
      }
    } catch (x) {
      falhou(x);
    }
    setOcupado(false);
  }

  // Google: a pessoa só escolhe o e-mail na lista. Conta nova = promove o visitante; conta que já existe = entra (como JÁ TENHO CONTA).
  async function entrarGoogle() {
    setErro(''); setInfo('');
    setOcupado(true);
    try {
      const cred = await credencialGoogle();
      const r = await vincularGoogle(cred);
      if (r === 'criada') {
        try { await espelharNaNuvem(tags, obterPreferencias()); } catch (x) { /* reenvia na próxima abertura */ }
        bipeConcluido();
        Alert.alert('Conta conectada', 'Seus dados agora estão protegidos na sua conta do Google.');
      } else {
        const passar = tags.length > 0 ? await perguntarPassar(tags.length) : false;
        await limparVisitante();
        await entrarComCredencial(cred);
        let sincronizou = true;
        try {
          const novo = await conciliarAposEntrar(tags, obterPreferencias(), passar);
          onRestaurar(novo);
        } catch (x) {
          sincronizou = false;
          if (!passar) { try { await sairConta(); } catch (y) { /* segue */ } throw x; }
        }
        bipeConcluido();
        Alert.alert('Conta conectada', sincronizou ? 'Você entrou com o Google. Seus dados estão sincronizados.' : 'Você entrou com o Google, mas não deu para sincronizar os dados agora. Abra o app de novo com internet.');
      }
    } catch (x) {
      falhou(x);
    }
    setOcupado(false);
  }

  async function esqueciSenha() {
    setErro(''); setInfo('');
    const e = email.trim();
    if (!e) { setErro('Digite o seu e-mail acima e toque de novo.'); return; }
    setOcupado(true);
    try {
      await recuperarSenha(e);
      setInfo('Enviamos um e-mail para ' + e + ' com o link para criar uma nova senha.');
      bipeConcluido();
    } catch (x) {
      falhou(x);
    }
    setOcupado(false);
  }

  function pedirExclusao() {
    setErro('');
    if (!conta.google && !senha) { setErro('Digite a sua senha para confirmar.'); return; }
    Alert.alert(
      'Excluir a conta?',
      'A conta e a cópia dela na nuvem serão apagadas e não poderão ser recuperadas. As tags continuam neste celular.',
      [
        { text: 'CANCELAR', style: 'cancel' },
        {
          text: 'EXCLUIR',
          style: 'destructive',
          onPress: async () => {
            setOcupado(true);
            try {
              await excluirConta(senha);
              fechar();
              bipeConcluido();
              Alert.alert('Conta excluída', 'A conta e os dados dela na nuvem foram apagados. Suas tags continuam neste celular, mas não serão copiadas na nuvem até você criar ou entrar em uma conta.');
            } catch (x) {
              falhou(x);
            }
            setOcupado(false);
          },
        },
      ]
    );
  }

  function sair() {
    Alert.alert(
      'Sair da conta?',
      'Seus dados continuam neste celular e salvos na conta. Sem conta, as tags ficam só neste celular. Para recuperá-los depois, entre de novo.',
      [
        { text: 'CANCELAR', style: 'cancel' },
        {
          text: 'SAIR',
          style: 'destructive',
          onPress: async () => {
            try { await sairConta(); } catch (x) { Alert.alert('Não foi possível sair', 'Tente de novo.'); return; }
            bipeConcluido(); // saiu da conta (nada é enviado à nuvem: as tags ficam só neste celular até você entrar de novo)
          },
        },
      ]
    );
  }

  return (
    <View ref={raiz} collapsable={false} style={[s.tela, { paddingBottom: alturaTeclado }]}>
      <ScrollView ref={rolagem} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Cartao style={s.grupo}>
          <Linha rotulo="VIBRAÇÃO DO RASTREADOR" valor={p.vibracao} onChange={(v) => mudarPref('vibracao', v)} />
          <Linha rotulo="SOM DO RASTREADOR" valor={p.som} onChange={(v) => mudarPref('som', v)} />
          <Linha rotulo="ESCUTA POR VOZ CONSTANTE (TRACKER)" valor={p.escutaVoz} onChange={(v) => mudarPref('escutaVoz', v)} ultima />
        </Cartao>
        <Cartao style={s.aviso}>
          <Text style={s.texto}>Privacidade da voz: com a escuta ligada, o microfone fica aberto enquanto o app está aberto. Se o seu celular não reconhecer a fala no próprio aparelho, o áudio é enviado ao Google. O que você pede ao assistente vai ao servidor do Tracker.</Text>
        </Cartao>
        {p.escutaVoz ? (
          <Cartao style={s.aviso}>
            <Text style={s.avisoTexto}>{statusEscuta}</Text>
            <Text style={s.avisoTexto}>"Tracker" → inicia a pergunta</Text>
            <Text style={s.avisoTexto}>"Tracker" de novo → envia</Text>
          </Cartao>
        ) : null}

        <Cartao style={s.aviso}>
          {conta && modo === 'inicio' ? (
            <>
              <Text style={s.titulo} accessibilityRole="header">CONTA CONECTADA</Text>
              <Text style={s.avisoTexto}>{conta.email}</Text>
              <Text style={s.texto}>Seus dados estão protegidos nesta conta.</Text>
              <Botao titulo="SAIR DA CONTA" tamanho="medio" onPress={sair} />
              <Botao titulo="EXCLUIR CONTA" variante="perigo" tamanho="medio" onPress={() => abrir('excluir')} />
            </>
          ) : conta ? (
            <>
              <Text style={s.titulo} accessibilityRole="header">EXCLUIR CONTA</Text>
              <Text style={s.texto}>Isso apaga a conta {conta.email} e a cópia dela na nuvem. As tags continuam neste celular. {conta.google ? 'Para confirmar, você vai escolher a conta do Google de novo.' : 'Digite a senha para confirmar.'}</Text>
              {!conta.google ? <TextInput
                style={s.campo}
                value={senha}
                onChangeText={setSenha}
                placeholder="Senha"
                placeholderTextColor="#555555"
                accessibilityLabel="Senha"
                secureTextEntry={!mostrar}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
              /> : null}
              {!conta.google ? <Botao titulo={mostrar ? 'ESCONDER SENHA' : 'MOSTRAR SENHA'} variante="claro" tamanho="medio" onPress={() => setMostrar(!mostrar)} /> : null}
              {erro ? <Text style={s.erro} accessibilityLiveRegion="polite">{erro}</Text> : null}
              {ocupado ? <Text style={s.texto} accessibilityLiveRegion="polite">Aguarde...</Text> : null}
              <Botao titulo="EXCLUIR CONTA" variante="perigo" tamanho="medio" onPress={ocupado ? undefined : pedirExclusao} />
              <Botao titulo="CANCELAR" variante="claro" tamanho="medio" onPress={ocupado ? undefined : fechar} />
            </>
          ) : modo === 'inicio' ? (
            <>
              <Text style={s.titulo} accessibilityRole="header">CONTA (OPCIONAL)</Text>
              <Text style={s.texto}>Sem conta, se você desinstalar o app, seus dados se perdem. Com uma conta, você recupera tudo em qualquer celular.</Text>
              <Botao titulo="ENTRAR COM O GOOGLE" tamanho="medio" onPress={ocupado ? undefined : entrarGoogle} />
              {erro ? <Text style={s.erro} accessibilityLiveRegion="polite">{erro}</Text> : null}
              {ocupado ? <Text style={s.texto} accessibilityLiveRegion="polite">Aguarde...</Text> : null}
              <Botao titulo="CRIAR CONTA COM E-MAIL" variante="claro" tamanho="medio" onPress={() => abrir('criar')} />
              <Botao titulo="JÁ TENHO CONTA" variante="claro" tamanho="medio" onPress={() => abrir('entrar')} />
            </>
          ) : (
            <>
              <Text style={s.titulo} accessibilityRole="header">{modo === 'criar' ? 'CRIAR CONTA' : 'ENTRAR NA CONTA'}</Text>
              <TextInput
                style={s.campo}
                value={email}
                onChangeText={setEmail}
                placeholder="E-mail"
                placeholderTextColor="#555555"
                accessibilityLabel="E-mail"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
              />
              <TextInput
                style={s.campo}
                value={senha}
                onChangeText={setSenha}
                placeholder="Senha"
                placeholderTextColor="#555555"
                accessibilityLabel="Senha"
                secureTextEntry={!mostrar}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={modo === 'criar' ? 'new-password' : 'password'}
              />
              {modo === 'criar' ? (
                <TextInput
                  style={s.campo}
                  value={senha2}
                  onChangeText={setSenha2}
                  placeholder="Repita a senha"
                  placeholderTextColor="#555555"
                  accessibilityLabel="Repita a senha"
                  secureTextEntry={!mostrar}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                />
              ) : null}
              <Botao titulo={mostrar ? 'ESCONDER SENHA' : 'MOSTRAR SENHA'} variante="claro" tamanho="medio" onPress={() => setMostrar(!mostrar)} />
              {erro ? <Text style={s.erro} accessibilityLiveRegion="polite">{erro}</Text> : null}
              {info ? <Text style={s.texto} accessibilityLiveRegion="polite">{info}</Text> : null}
              {ocupado ? <Text style={s.texto} accessibilityLiveRegion="polite">Aguarde...</Text> : null}
              <Botao titulo={modo === 'criar' ? 'CRIAR CONTA' : 'ENTRAR'} tamanho="medio" onPress={ocupado ? undefined : confirmar} />
              {modo === 'entrar' ? <Botao titulo="ESQUECI A SENHA" variante="claro" tamanho="medio" onPress={ocupado ? undefined : esqueciSenha} /> : null}
              <Botao titulo="CANCELAR" variante="claro" tamanho="medio" onPress={ocupado ? undefined : fechar} />
            </>
          )}
        </Cartao>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.amarelo },
  pad: { padding: 20, paddingBottom: 40 },
  grupo: { padding: 0, overflow: 'hidden' },
  aviso: { marginTop: 20, padding: 18, gap: 12 },
  avisoTexto: { fontSize: 24, fontWeight: '700', color: cores.texto },
  titulo: { fontSize: 28, fontWeight: '800', color: cores.texto },
  texto: { fontSize: 22, fontWeight: '600', color: cores.texto, lineHeight: 30 },
  erro: { fontSize: 22, fontWeight: '800', color: cores.vermelho },
  campo: {
    minHeight: 64,
    borderWidth: 2,
    borderColor: cores.texto,
    borderRadius: 16,
    paddingHorizontal: 14,
    fontSize: 26,
    fontWeight: '600',
    color: cores.texto,
  },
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

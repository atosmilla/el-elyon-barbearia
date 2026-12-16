/* Dados compartilhados entre o site (index.html) e o painel (admin.html).
   Nesta prévia tudo fica guardado no navegador (localStorage). Quando o cliente
   fechar, trocar só as funções ler/gravar por um banco de dados. */
const EB = (() => {
  const PREFIXO = 'elyon:'; // as prévias dividem o mesmo domínio: não reutilizar o prefixo de outro site
  const WHATS = '5547933835556';
  const PERIODOS = [['09:00', '20:00']];
  const FECHADO = [0]; // domingo
  const PASSO = 30;

  const SERVICOS_PADRAO = [
    { id: 'degrade', nome: 'Corte degradê', min: 30, preco: null, grupo: 'Cabelo' },
    { id: 'social', nome: 'Corte social', min: 30, preco: null, grupo: 'Cabelo' },
    { id: 'infantil', nome: 'Corte infantil', min: 30, preco: null, grupo: 'Cabelo' },
    { id: 'feminino', nome: 'Corte feminino', min: 60, preco: null, grupo: 'Cabelo' },
    { id: 'corte-barba', nome: 'Corte e barba', min: 60, preco: null, grupo: 'Combos' },
    { id: 'corte-sobrancelha', nome: 'Corte e sobrancelha', min: 30, preco: null, grupo: 'Combos' },
    { id: 'completo', nome: 'Corte, barba e sobrancelha', min: 60, preco: null, grupo: 'Combos' },
    { id: 'barba', nome: 'Barba', min: 30, preco: null, grupo: 'Barba e acabamento' },
    { id: 'pezinho', nome: 'Pezinho', min: 15, preco: null, grupo: 'Barba e acabamento' },
    { id: 'sobrancelha', nome: 'Sobrancelha', min: 15, preco: null, grupo: 'Barba e acabamento' },
  ];

  const ler = (k, padrao) => {
    try { const v = JSON.parse(localStorage.getItem(PREFIXO + k)); return v ?? padrao; }
    catch { return padrao; }
  };
  const gravar = (k, v) => {
    try { localStorage.setItem(PREFIXO + k, JSON.stringify(v)); return true; }
    catch { return false; }
  };

  // Data e hora de Brasília, não importa o fuso do aparelho.
  function agora() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date()).map(x => [x.type, x.value]));
    return { data: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
  }
  const paraMin = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const paraHora = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const dataObj = iso => new Date(iso + 'T12:00:00Z');
  const somaDias = (iso, n) => { const d = dataObj(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diaSemana = iso => dataObj(iso).getUTCDay();
  const aberto = iso => !FECHADO.includes(diaSemana(iso));
  const fmtData = (iso, op = { day: '2-digit', month: '2-digit' }) =>
    new Intl.DateTimeFormat('pt-BR', { ...op, timeZone: 'UTC' }).format(dataObj(iso));
  const dinheiro = v => (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const servicos = () => ler('servicos', SERVICOS_PADRAO);
  const reservas = () => ler('reservas', []);
  const gastos = () => ler('gastos', []);

  // Todos os horários do dia para um serviço de `dur` minutos, com o estado de cada um.
  function horarios(iso, dur) {
    if (!aberto(iso)) return [];
    const ocupados = reservas().filter(r => r.data === iso && r.status !== 'cancelado')
      .map(r => [paraMin(r.hora), paraMin(r.hora) + Math.ceil(r.min / PASSO) * PASSO]);
    const t = agora(), out = [];
    for (const [ini, fim] of PERIODOS) {
      for (let m = paraMin(ini); m < paraMin(fim); m += PASSO) {
        let estado = 'livre';
        if (iso < t.data || (iso === t.data && m <= t.min)) estado = 'passou';
        else if (ocupados.some(([a, b]) => m >= a && m < b)) estado = 'ocupado';
        else if (m + dur > paraMin(fim) || ocupados.some(([a, b]) => m < b && m + dur > a)) estado = 'curto';
        out.push({ hora: paraHora(m), estado });
      }
    }
    return out;
  }

  function reservar(r) {
    const slot = horarios(r.data, r.min).find(s => s.hora === r.hora);
    if (!slot || slot.estado !== 'livre') return null;
    const nova = { id: novoId(), status: 'agendado', pagamento: '', criado: Date.now(), ...r };
    return gravar('reservas', [...reservas(), nova]) ? nova : null;
  }

  return { WHATS, PERIODOS, SERVICOS_PADRAO, ler, gravar, agora, paraMin, paraHora, somaDias, diaSemana, aberto,
           fmtData, dinheiro, esc, novoId, servicos, reservas, gastos, horarios, reservar };
})();

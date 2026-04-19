import { useState, useMemo, useRef } from "react";
import { BarChart, Bar, LineChart, Line, ComposedChart, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, Legend, ReferenceLine, PieChart, Pie } from "recharts";
import * as Papa from "papaparse";

// ═══════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════
const MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

const EXP_CATS = {
  folha:      { l:"Folha de Pagamento",    fixed:true  },
  aluguel:    { l:"Aluguel",               fixed:true  },
  energia:    { l:"Energia / Água",        fixed:true  },
  contador:   { l:"Contador / Honorários", fixed:true  },
  sistema:    { l:"Sistema / Software",    fixed:true  },
  marketing:  { l:"Marketing",             fixed:false },
  manutencao: { l:"Manutenção",            fixed:false },
  embalagens: { l:"Embalagens / Material", fixed:false },
  financeiro: { l:"Juros / Tarifas Banco", fixed:false },
  imposto:    { l:"Impostos / DAS",        fixed:false },
  outros:     { l:"Outros",                fixed:false },
};

const REV_CATS = {
  balcao:   "Venda Balcão",
  delivery: "Delivery / iFood",
  atacado:  "Atacado / Revenda",
  outros:   "Outros",
};

const DTP = { vital:0, agiota:1, fornecedor:2, boleto:2, banco:3, imposto:3 };
const PC  = {
  0:{ label:"VITAL",       color:"#f87171" },
  1:{ label:"PERIGOSA",    color:"#fb923c" },
  2:{ label:"OPERACIONAL", color:"#facc15" },
  3:{ label:"NEGOCIÁVEL",  color:"#60a5fa" },
};
const DTYPES = [
  { v:"vital","l":"⚡ Vital — Estoque / Luz / Água" },
  { v:"agiota",      l:"🔥 Agiota / Terceiro"          },
  { v:"fornecedor",  l:"⚠️ Fornecedor"                  },
  { v:"boleto",      l:"⚠️ Boleto"                      },
  { v:"banco",       l:"📋 Banco"                        },
  { v:"imposto",     l:"📋 Imposto / DAS"               },
];
const DINT = { vital:"0",agiota:"3.5",fornecedor:"0.33",boleto:"0.33",banco:"0.15",imposto:"0.33" };

// ═══════════════════════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════════════════════
const fmt   = n => new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(n||0);
const fmtPct= n => `${(n||0).toFixed(1)}%`;
const fmtD  = s => { try { return new Date(s+"T12:00").toLocaleDateString("pt-BR"); } catch { return s; } };
const tod   = () => new Date().toISOString().slice(0,10);
const getYM = s => { try { const d=new Date(s+"T12:00"); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; } catch { return ""; } };
const ymLbl = ym => { if(!ym) return ""; const[y,m]=ym.split("-"); return `${MESES[+m-1]}/${y.slice(2)}`; };
const daysU = s  => Math.ceil((new Date(s+"T23:59:59")-Date.now())/86400000);
let _uid=500; const uid=()=>String(++_uid);

// ═══════════════════════════════════════════════════════
//  INITIAL DATA (sample — replace with real data)
// ═══════════════════════════════════════════════════════
const INIT_REV = [
  { id:"r1",  date:"2026-02-07", amount:26600, category:"balcao",   description:"Vendas 1ª sem. fevereiro" },
  { id:"r2",  date:"2026-02-14", amount:27300, category:"balcao",   description:"Vendas 2ª sem. fevereiro" },
  { id:"r3",  date:"2026-02-21", amount:26800, category:"balcao",   description:"Vendas 3ª sem. fevereiro" },
  { id:"r4",  date:"2026-02-28", amount:24800, category:"balcao",   description:"Vendas 4ª sem. fevereiro" },
  { id:"r5",  date:"2026-03-07", amount:29500, category:"balcao",   description:"Vendas 1ª sem. março"     },
  { id:"r6",  date:"2026-03-14", amount:30200, category:"balcao",   description:"Vendas 2ª sem. março"     },
  { id:"r7",  date:"2026-03-21", amount:29800, category:"balcao",   description:"Vendas 3ª sem. março"     },
  { id:"r8",  date:"2026-03-31", amount:28500, category:"balcao",   description:"Vendas sem. final março"  },
  { id:"r9",  date:"2026-04-15", amount:63000, category:"balcao",   description:"Vendas 1ª quinzena abril" },
  { id:"r10", date:"2026-04-19", amount:16800, category:"balcao",   description:"Vendas dias 16–19 abril"  },
];

const INIT_EXP = [
  { id:"e1",  date:"2026-02-05", amount:15200, category:"folha",     description:"Folha fevereiro",       isFixed:true  },
  { id:"e2",  date:"2026-02-10", amount:5500,  category:"aluguel",   description:"Aluguel fevereiro",     isFixed:true  },
  { id:"e3",  date:"2026-02-15", amount:2650,  category:"energia",   description:"CPFL fevereiro",        isFixed:true  },
  { id:"e4",  date:"2026-02-28", amount:800,   category:"contador",  description:"Honorários fevereiro",  isFixed:true  },
  { id:"e5",  date:"2026-02-20", amount:1850,  category:"imposto",   description:"DAS fevereiro",         isFixed:false },
  { id:"e6",  date:"2026-02-18", amount:720,   category:"embalagens",description:"Sacolas/embalagens",    isFixed:false },
  { id:"e7",  date:"2026-02-25", amount:2200,  category:"financeiro",description:"Juros agiotas fev",     isFixed:false },
  { id:"e8",  date:"2026-03-05", amount:15200, category:"folha",     description:"Folha março",           isFixed:true  },
  { id:"e9",  date:"2026-03-10", amount:5500,  category:"aluguel",   description:"Aluguel março",         isFixed:true  },
  { id:"e10", date:"2026-03-14", amount:2780,  category:"energia",   description:"CPFL março",            isFixed:true  },
  { id:"e11", date:"2026-03-28", amount:800,   category:"contador",  description:"Honorários março",      isFixed:true  },
  { id:"e12", date:"2026-03-20", amount:1920,  category:"imposto",   description:"DAS março",             isFixed:false },
  { id:"e13", date:"2026-03-08", amount:1200,  category:"marketing", description:"Panfletos / redes",     isFixed:false },
  { id:"e14", date:"2026-03-22", amount:680,   category:"manutencao",description:"Manutenção geladeira",  isFixed:false },
  { id:"e15", date:"2026-03-25", amount:4800,  category:"financeiro",description:"Juros agiotas março",   isFixed:false },
  { id:"e16", date:"2026-04-05", amount:15200, category:"folha",     description:"Folha abril",           isFixed:true  },
  { id:"e17", date:"2026-04-10", amount:5500,  category:"aluguel",   description:"Aluguel abril",         isFixed:true  },
  { id:"e18", date:"2026-04-12", amount:2800,  category:"energia",   description:"CPFL abril",            isFixed:true  },
  { id:"e19", date:"2026-04-01", amount:800,   category:"contador",  description:"Honorários abril",      isFixed:true  },
  { id:"e20", date:"2026-04-17", amount:3600,  category:"financeiro",description:"Juros agiotas abril",   isFixed:false },
];

const INIT_DEBTS = [
  { id:"d1", creditor:"Agiota — João Silva",     value:8500,  dueDate:"2026-04-19", type:"agiota",     dailyInterest:3.5,  dangerLevel:5, status:"active", notes:"Vence HOJE" },
  { id:"d2", creditor:"Agiota — Pedro Mendes",   value:12000, dueDate:"2026-04-21", type:"agiota",     dailyInterest:2.8,  dangerLevel:5, status:"active", notes:"" },
  { id:"d3", creditor:"CPFL Energia",            value:2800,  dueDate:"2026-04-22", type:"vital",      dailyInterest:0.1,  dangerLevel:5, status:"active", notes:"Risco de corte" },
  { id:"d4", creditor:"Reposição Estoque Seco",  value:5500,  dueDate:"2026-04-20", type:"vital",      dailyInterest:0,    dangerLevel:5, status:"active", notes:"Prateleiras a 30%" },
  { id:"d5", creditor:"Frios & Laticínios LTDA", value:3100,  dueDate:"2026-04-10", type:"fornecedor", dailyInterest:0.33, dangerLevel:3, status:"active", notes:"9 dias atrasado" },
  { id:"d6", creditor:"Bebidas Paulista SA",      value:4200,  dueDate:"2026-04-15", type:"fornecedor", dailyInterest:0.5,  dangerLevel:3, status:"active", notes:"4 dias atrasado" },
  { id:"d7", creditor:"BB — Cheque Especial",     value:15000, dueDate:"2026-05-10", type:"banco",      dailyInterest:0.15, dangerLevel:2, status:"active", notes:"" },
  { id:"d8", creditor:"SIMPLES Nacional",         value:3800,  dueDate:"2026-04-30", type:"imposto",    dailyInterest:0.33, dangerLevel:3, status:"active", notes:"" },
];

// ═══════════════════════════════════════════════════════
//  DESIGN TOKENS
// ═══════════════════════════════════════════════════════
const BG="#09090b",BG2="#18181b",BG3="#27272a",BG4="#3f3f46";
const TX="#e4e4e7",TX2="#a1a1aa",MUT="#71717a";
const RED="#f87171",ORG="#fb923c",YEL="#facc15",BLU="#60a5fa",GRN="#34d399";

const S = {
  app:  { fontFamily:"'Courier New',monospace", background:BG, minHeight:"100vh", color:TX },
  hdr:  { background:BG, borderBottom:`1px solid ${BG3}`, padding:"14px 20px", display:"flex", justifyContent:"space-between", alignItems:"center", position:"sticky", top:0, zIndex:20 },
  nav:  { display:"flex", gap:4, padding:"10px 20px", borderBottom:`1px solid ${BG3}`, overflowX:"auto" },
  body: { padding:"20px", maxWidth:920, margin:"0 auto" },
  card: { background:BG2, border:`1px solid ${BG3}`, borderRadius:10, padding:"18px 20px", marginBottom:14 },
  st:   { fontSize:10, letterSpacing:3, color:RED, fontWeight:700, marginBottom:14, textTransform:"uppercase", paddingBottom:8, borderBottom:`1px solid ${BG3}`, display:"flex", justifyContent:"space-between", alignItems:"center" },
  inp:  { background:BG, border:`1px solid ${BG4}`, borderRadius:6, padding:"9px 12px", color:TX, fontFamily:"'Courier New',monospace", fontSize:13, outline:"none", width:"100%", boxSizing:"border-box" },
  sel:  { background:BG, border:`1px solid ${BG4}`, borderRadius:6, padding:"9px 12px", color:TX, fontFamily:"'Courier New',monospace", fontSize:13, outline:"none", width:"100%" },
  lbl:  { display:"block", fontSize:10, color:MUT, letterSpacing:2, marginBottom:5, fontWeight:700, textTransform:"uppercase" },
  g2:   { display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 },
  g3:   { display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10 },
  g4:   { display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:10 },
  row:  { display:"flex", gap:10, flexWrap:"wrap", marginBottom:14 },
};

const TTS = { background:BG2, border:`1px solid ${BG3}`, color:TX, fontFamily:"'Courier New'", fontSize:11 };

// ═══════════════════════════════════════════════════════
//  MICRO COMPONENTS
// ═══════════════════════════════════════════════════════
const Metric = ({ v, l, color=BLU, onClick, sub }) => (
  <div onClick={onClick} style={{ background:BG2, border:`1px solid ${color}33`, borderLeft:`3px solid ${color}`, borderRadius:8, padding:"13px 15px", flex:1, minWidth:120, cursor:onClick?"pointer":"default" }}>
    <div style={{ color, fontWeight:900, fontSize:20 }}>{v}</div>
    {sub && <div style={{ color:ORG, fontSize:11, fontWeight:700, marginTop:2 }}>{sub}</div>}
    <div style={{ fontSize:10, color:MUT, letterSpacing:2, marginTop:4, textTransform:"uppercase", lineHeight:1.4 }}>{l}</div>
  </div>
);

const Card = ({ title, children, action }) => (
  <div style={S.card}>
    <div style={S.st}><span>{title}</span>{action && <span style={{ fontSize:11, fontWeight:400, letterSpacing:0, color:TX2 }}>{action}</span>}</div>
    {children}
  </div>
);

const Bdg = ({ text, color }) => (
  <span style={{ background:`${color}18`, color, border:`1px solid ${color}44`, borderRadius:4, padding:"2px 7px", fontSize:10, fontWeight:700, letterSpacing:1, whiteSpace:"nowrap" }}>{text}</span>
);

const Btn = ({ children, onClick, c="default", full, sx={} }) => {
  const M = { danger:{bg:RED,fg:BG}, success:{bg:GRN,fg:BG}, warn:{bg:ORG,fg:BG}, blue:{bg:"#3b82f6",fg:"#fff"}, ghost:{bg:"transparent",fg:TX2}, default:{bg:BG3,fg:TX2} };
  const b = M[c]||M.default;
  return <button onClick={onClick} style={{ padding:"8px 15px", borderRadius:6, border:"none", cursor:"pointer", fontFamily:"'Courier New',monospace", fontWeight:700, fontSize:11, letterSpacing:1, background:b.bg, color:b.fg, width:full?"100%":"auto", transition:"opacity .15s", ...sx }}>{children}</button>;
};

const Inp = ({ label, ...p }) => (
  <div><label style={S.lbl}>{label}</label><input style={S.inp} {...p} /></div>
);

const Sel = ({ label, opts, ...p }) => (
  <div><label style={S.lbl}>{label}</label>
    <select style={S.sel} {...p}>{opts.map(o=><option key={o.v} value={o.v}>{o.l}</option>)}</select>
  </div>
);

const Row = ({ style: sx={}, children }) => <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 0",borderBottom:`1px solid ${BG3}`,...sx }}>{children}</div>;

// ═══════════════════════════════════════════════════════
//  MAIN APP
// ═══════════════════════════════════════════════════════
export default function App() {
  const [tab,  setTab]  = useState("dashboard");
  const [revs, setRevs] = useState(INIT_REV);
  const [exps, setExps] = useState(INIT_EXP);
  const [debs, setDebs] = useState(INIT_DEBTS);
  const [txs,  setTxs]  = useState([]);
  const [cmv,  setCmv]  = useState(68);
  const [imp,  setImp]  = useState(null);
  const [icols,setIcols]= useState({date:"",amount:"",desc:""});
  const [ai,   setAi]   = useState({ resp:"", load:false, ctx:"" });
  const [toast,setToast]= useState("");
  const fileRef = useRef(null);
  const [period, setPeriod] = useState({ preset:"thisMonth", start:"", end:"" });
  const [showCustom, setShowCustom] = useState(false);

  // ── FORMS ─────────────────────────────────────────────
  const [rF,setRF] = useState({ date:tod(), amount:"", category:"balcao", description:"" });
  const [eF,setEF] = useState({ date:tod(), amount:"", category:"folha",  description:"", isFixed:true });
  const [dF,setDF] = useState({ creditor:"", value:"", dueDate:"", type:"agiota", dailyInterest:"3.5", dangerLevel:3, notes:"" });

  // ── PERIOD FILTER ────────────────────────────────────
  const dateRange = useMemo(()=>{
    const now=new Date(), y=now.getFullYear(), mo=now.getMonth()+1;
    const p2=n=>String(n).padStart(2,"0"), t=tod();
    if(period.preset==="today")     return { s:t, e:t, label:"Hoje" };
    if(period.preset==="thisWeek")  { const d=new Date(now); d.setDate(now.getDate()-now.getDay()); return { s:d.toISOString().slice(0,10), e:t, label:"Esta Semana" }; }
    if(period.preset==="thisMonth") return { s:`${y}-${p2(mo)}-01`, e:t, label:`${MESES[mo-1]}/${y}` };
    if(period.preset==="lastMonth") { const lm=mo===1?{y:y-1,m:12}:{y,m:mo-1}; const ld=new Date(lm.y,lm.m,0).getDate(); return { s:`${lm.y}-${p2(lm.m)}-01`, e:`${lm.y}-${p2(lm.m)}-${p2(ld)}`, label:`${MESES[lm.m-1]}/${lm.y}` }; }
    if(period.preset==="thisYear")  return { s:`${y}-01-01`, e:t, label:`Ano ${y}` };
    if(period.preset==="all")       return { s:"2020-01-01", e:"2030-12-31", label:"Todos os Períodos" };
    if(period.preset==="custom")    return { s:period.start||`${y}-01-01`, e:period.end||t, label:`${fmtD(period.start||`${y}-01-01`)} → ${fmtD(period.end||t)}` };
    return { s:`${y}-${p2(mo)}-01`, e:t, label:`${MESES[mo-1]}/${y}` };
  },[period]);

  // ── COMPUTED ──────────────────────────────────────────
  const filtRevs = useMemo(()=>revs.filter(r=>r.date>=dateRange.s&&r.date<=dateRange.e),[revs,dateRange]);
  const filtExps = useMemo(()=>exps.filter(e=>e.date>=dateRange.s&&e.date<=dateRange.e),[exps,dateRange]);

  const activeDebs = useMemo(()=>debs.filter(d=>d.status!=="paid"), [debs]);
  const totalDebt  = useMemo(()=>activeDebs.reduce((s,d)=>s+d.value,0), [activeDebs]);
  const dailyBurn  = useMemo(()=>activeDebs.reduce((s,d)=>s+d.value*d.dailyInterest/100,0), [activeDebs]);

  const enrichDebs = useMemo(()=>
    activeDebs.map(d=>({...d,priority:DTP[d.type]??3,dailyCost:d.value*d.dailyInterest/100}))
              .sort((a,b)=>a.priority-b.priority||b.dangerLevel-a.dangerLevel),
  [activeDebs]);

  const monthlyDRE = useMemo(()=>{
    const map={};
    const ensure=ym=>{if(!map[ym])map[ym]={ym,rev:0,fixE:0,varE:0,finE:0};};
    filtRevs.forEach(r=>{ const ym=getYM(r.date); ensure(ym); map[ym].rev+=r.amount; });
    filtExps.forEach(e=>{ const ym=getYM(e.date); ensure(ym); const k=e.category==="financeiro"?"finE":e.isFixed?"fixE":"varE"; map[ym][k]+=e.amount; });
    return Object.values(map).sort((a,b)=>a.ym.localeCompare(b.ym)).map(m=>{
      const cmvAmt=m.rev*cmv/100, gp=m.rev-cmvAmt, ebitda=gp-m.fixE-m.varE, net=ebitda-m.finE;
      return {...m,cmvAmt,gp,ebitda,net,label:ymLbl(m.ym),margin:m.rev>0?net/m.rev*100:0};
    });
  },[filtRevs,filtExps,cmv]);

  // Period totals (sum of entire filtered range)
  const periodTot = useMemo(()=>{
    const rev=filtRevs.reduce((s,r)=>s+r.amount,0);
    const fixE=filtExps.filter(e=>e.isFixed&&e.category!=="financeiro").reduce((s,e)=>s+e.amount,0);
    const varE=filtExps.filter(e=>!e.isFixed&&e.category!=="financeiro").reduce((s,e)=>s+e.amount,0);
    const finE=filtExps.filter(e=>e.category==="financeiro").reduce((s,e)=>s+e.amount,0);
    const cmvAmt=rev*cmv/100, gp=rev-cmvAmt, ebitda=gp-fixE-varE, net=ebitda-finE;
    return {rev,fixE,varE,finE,cmvAmt,gp,ebitda,net,margin:rev>0?net/rev*100:0};
  },[filtRevs,filtExps,cmv]);

  const cur = useMemo(()=>monthlyDRE[monthlyDRE.length-1]||{rev:0,cmvAmt:0,gp:0,fixE:0,varE:0,finE:0,ebitda:0,net:0,margin:0,label:"—"},[monthlyDRE]);
  const todayRev = useMemo(()=>revs.filter(r=>r.date===tod()).reduce((s,r)=>s+r.amount,0),[revs]);
  const todayExp = useMemo(()=>exps.filter(e=>e.date===tod()).reduce((s,e)=>s+e.amount,0),[exps]);

  // ── HANDLERS ─────────────────────────────────────────
  const toast_ = msg => { setToast(msg); setTimeout(()=>setToast(""),2800); };

  const addRev  = ()=>{ if(!rF.amount||!rF.date){toast_("❌ Preencha valor e data!");return;} setRevs(p=>[...p,{id:uid(),...rF,amount:parseFloat(rF.amount),source:"manual"}]); setRF(p=>({...p,amount:"",description:""})); toast_("✅ Receita lançada!"); };
  const addExp  = ()=>{ if(!eF.amount||!eF.date){toast_("❌ Preencha valor e data!");return;} setExps(p=>[...p,{id:uid(),...eF,amount:parseFloat(eF.amount)}]); setEF(p=>({...p,amount:"",description:""})); toast_("✅ Despesa lançada!"); };
  const addDebt = ()=>{ if(!dF.value||!dF.dueDate){toast_("❌ Preencha valor e vencimento!");return;} setDebs(p=>[...p,{id:uid(),creditor:dF.creditor||"Dívida",value:parseFloat(dF.value),dueDate:dF.dueDate,type:dF.type,dailyInterest:parseFloat(dF.dailyInterest)||0,dangerLevel:dF.dangerLevel,status:"active",notes:dF.notes}]); setDF({creditor:"",value:"",dueDate:"",type:"agiota",dailyInterest:"3.5",dangerLevel:3,notes:""}); toast_("✅ Dívida lançada!"); setTab("dividas"); };
  const toggleD = id => setDebs(p=>p.map(d=>d.id===id?{...d,status:d.status==="paid"?"active":"paid"}:d));
  const removeD = id => setDebs(p=>p.filter(d=>d.id!==id));
  const removeR = id => setRevs(p=>p.filter(r=>r.id!==id));
  const removeE = id => setExps(p=>p.filter(e=>e.id!==id));

  const handleFile = async e => {
    const f=e.target.files[0]; if(!f)return;
    const txt=await f.text();
    const r=Papa.parse(txt,{header:true,skipEmptyLines:true,dynamicTyping:false});
    if(r.data.length){setImp({headers:r.meta.fields||[],rows:r.data.slice(0,4),all:r.data}); setIcols({date:r.meta.fields?.[0]||"",amount:r.meta.fields?.[1]||"",desc:r.meta.fields?.[2]||""});}
    e.target.value="";
  };

  const confirmImp = () => {
    if(!imp||!icols.date||!icols.amount){toast_("❌ Mapeie data e valor!");return;}
    const rows=imp.all.map(row=>{
      const raw=(row[icols.amount]||"").replace(/[R$\s.]/g,"").replace(",",".");
      const amt=parseFloat(raw)||0;
      return {id:uid(),date:row[icols.date]?.trim()||tod(),amount:Math.abs(amt),description:row[icols.desc]||"Importado",type:amt>=0?"credit":"debit",category:"outros",source:"import"};
    }).filter(t=>t.amount>0);
    setTxs(p=>[...p,...rows]); setImp(null); toast_(`✅ ${rows.length} transações importadas!`);
  };

  const getAI = async () => {
    setAi(p=>({...p,load:true,resp:""}));
    const dreStr=monthlyDRE.slice(-3).map(m=>`${m.label}: Receita ${fmt(m.rev)}, CMV ${fmt(m.cmvAmt)}, Lucro Bruto ${fmt(m.gp)}, Desp.Fixas ${fmt(m.fixE)}, Desp.Var ${fmt(m.varE)}, Desp.Fin ${fmt(m.finE)}, Resultado ${fmt(m.net)} (margem ${m.margin.toFixed(1)}%)`).join("\n");
    const debStr=enrichDebs.map(d=>`${d.creditor}: ${fmt(d.value)} @ ${d.dailyInterest}%/dia [${PC[d.priority].label}]${d.notes?" – "+d.notes:""}`).join("\n");
    const prompt=`Você é um consultor financeiro sênior especialista em varejo e supermercados no interior de São Paulo. Analise com rigor e honestidade a situação da Oliver's Supermercado.

DADOS FINANCEIROS:
DRE POR PERÍODO:
${dreStr}

DÍVIDAS ATIVAS (total ${fmt(totalDebt)}, queima ${fmt(dailyBurn)}/dia em juros):
${debStr}

CMV configurado: ${cmv}%
CONTEXTO ADICIONAL: ${ai.ctx||"Empresa familiar, pai controla o caixa sem registrar movimentações, empresa em Franca/SP, gestor filho tentando reestruturar."}

Responda com:
🚨 DIAGNÓSTICO HONESTO (3 linhas diretas, sem rodeios)
⚡ 3 AÇÕES IMEDIATAS (próximas 48h, com valores específicos em R$)
📅 PLANO 30/60/90 DIAS (marcos mensuráveis)
💡 COMO RESOLVER A DÍVIDA MAIS CRÍTICA (script de negociação específico)
🤝 COMO ENGAJAR O PROPRIETÁRIO (abordagem para não gerar conflito familiar)
📊 3 INDICADORES PARA MONITORAR TODO DIA (com metas numéricas)
Seja direto, prático, use números reais dos dados fornecidos.`;
    try {
      const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:1200,messages:[{role:"user",content:prompt}]})});
      const data=await res.json();
      setAi(p=>({...p,resp:data.content?.[0]?.text||"Erro ao gerar.",load:false}));
    } catch { setAi(p=>({...p,resp:"Erro de conexão. Tente novamente.",load:false})); }
  };

  // ── NAV ───────────────────────────────────────────────
  const TABS=[["dashboard","🏠 PAINEL"],["receitas","💰 RECEITAS"],["despesas","📤 DESPESAS"],["dividas","💳 DÍVIDAS"],["dre","📊 DRE"],["importar","📂 IMPORTAR"],["consultor","🤖 IA CONSULTOR"],["relatorio","🖨️ RELATÓRIO"]];

  // ══════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════
  return (
    <div style={S.app}>
      {/* Toast */}
      <div style={{position:"fixed",bottom:20,right:20,background:toast.startsWith("✅")?GRN:RED,color:BG,padding:"11px 18px",borderRadius:8,fontFamily:"'Courier New',monospace",fontWeight:700,fontSize:12,zIndex:999,transform:toast?"translateY(0)":"translateY(80px)",opacity:toast?1:0,transition:"all .25s",pointerEvents:"none"}}>{toast}</div>

      {/* Header */}
      <div style={S.hdr}>
        <div>
          <div style={{fontWeight:900,fontSize:16,letterSpacing:3,color:RED,textTransform:"uppercase"}}>🚨 Oliver's — Reestruturação Financeira</div>
          <div style={{fontSize:10,color:MUT,letterSpacing:2,marginTop:2}}>CENTRO DE CONTROLE · MODO GUERRA · {new Date().toLocaleDateString("pt-BR")}</div>
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{color:ORG,fontWeight:900,fontSize:13}}>🔥 {fmt(dailyBurn)}/dia em juros</div>
          <div style={{color:RED,fontSize:11,marginTop:2}}>💳 {fmt(totalDebt)} total de dívidas</div>
        </div>
      </div>

      {/* Nav */}
      <div style={S.nav}>
        {TABS.map(([k,l])=>(
          <button key={k} onClick={()=>setTab(k)} style={{padding:"7px 13px",borderRadius:6,border:"none",cursor:"pointer",fontSize:11,letterSpacing:2,fontWeight:700,fontFamily:"'Courier New',monospace",background:tab===k?RED:BG2,color:tab===k?BG:MUT,whiteSpace:"nowrap",transition:"all .15s"}}>{l}</button>
        ))}
      </div>

      {/* Period Filter Bar */}
      <div style={{background:BG2,borderBottom:`1px solid ${BG3}`,padding:"8px 20px",display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}} className="no-print">
        <span style={{fontSize:10,color:MUT,letterSpacing:2,whiteSpace:"nowrap"}}>PERÍODO:</span>
        {[
          ["today","Hoje"],["thisWeek","Esta Semana"],["thisMonth","Este Mês"],
          ["lastMonth","Mês Anterior"],["thisYear","Este Ano"],["all","Todos"],["custom","Personalizado"],
        ].map(([k,l])=>(
          <button key={k} onClick={()=>{ setPeriod(p=>({...p,preset:k})); setShowCustom(k==="custom"); }} style={{padding:"4px 11px",borderRadius:5,border:`1px solid ${period.preset===k?ORG:BG3}`,background:period.preset===k?`${ORG}22`:BG,color:period.preset===k?ORG:MUT,fontSize:10,fontWeight:700,fontFamily:"'Courier New',monospace",letterSpacing:1,cursor:"pointer",whiteSpace:"nowrap"}}>{l}</button>
        ))}
        {showCustom && (<>
          <div style={{display:"flex",gap:6,alignItems:"center"}}>
            <span style={{fontSize:10,color:MUT}}>De:</span>
            <input type="date" min="2020-01-01" max="2030-12-31" value={period.start} onChange={e=>setPeriod(p=>({...p,start:e.target.value}))} style={{...S.inp,width:130,padding:"3px 8px",fontSize:11}} />
            <span style={{fontSize:10,color:MUT}}>Até:</span>
            <input type="date" min="2020-01-01" max="2030-12-31" value={period.end} onChange={e=>setPeriod(p=>({...p,end:e.target.value}))} style={{...S.inp,width:130,padding:"3px 8px",fontSize:11}} />
          </div>
        </>)}
        <span style={{marginLeft:"auto",fontSize:10,color:ORG,fontWeight:700,whiteSpace:"nowrap"}}>📅 {dateRange.label}</span>
      </div>

      <div style={S.body}>

        {/* ═══════════ DASHBOARD ═══════════ */}
        {tab==="dashboard" && (<>
          <div style={S.row}>
            <Metric v={fmt(periodTot.rev)}   l={`Receita Bruta · ${dateRange.label}`}   color={GRN} />
            <Metric v={fmt(periodTot.gp)}    l="Lucro Bruto do Período"                  color={BLU} />
            <Metric v={fmt(periodTot.net)}   l="Resultado Líquido"                       color={periodTot.net>=0?GRN:RED} sub={periodTot.net<0?"⚠️ NEGATIVO":null} />
            <Metric v={fmt(totalDebt)}       l="Total de Dívidas"                        color={RED} />
          </div>

          {periodTot.net<0 && (
            <div style={{background:`${RED}11`,border:`1px solid ${RED}44`,borderRadius:8,padding:"12px 16px",marginBottom:14,fontSize:12,lineHeight:1.8}}>
              🚨 <strong>ALERTA CRÍTICO:</strong> Resultado do período {dateRange.label} é {fmt(periodTot.net)}. Juros correndo a {fmt(dailyBurn)}/dia acumulam <strong style={{color:RED}}>{fmt(dailyBurn*30)}</strong> em 30 dias se não houver ação imediata.
            </div>
          )}

          <Card title="Evolução do Resultado Mensal">
            <div style={{height:200}}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthlyDRE} margin={{top:5,right:20,bottom:5,left:10}}>
                  <XAxis dataKey="label" tick={{fill:MUT,fontSize:10}} />
                  <YAxis tick={{fill:MUT,fontSize:10}} tickFormatter={v=>`R$${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={v=>[fmt(v)]} contentStyle={TTS} />
                  <Legend wrapperStyle={{fontSize:10,color:MUT}} />
                  <Bar dataKey="rev"    name="Receita Bruta"   fill={`${GRN}33`} radius={[3,3,0,0]} />
                  <Bar dataKey="gp"     name="Lucro Bruto"     fill={`${BLU}33`} radius={[3,3,0,0]} />
                  <Bar dataKey="fixE"   name="Desp. Fixas"     fill={`${RED}33`} radius={[3,3,0,0]} />
                  <Line dataKey="net"   name="Resultado Líq."  stroke={cur.net<0?RED:GRN} strokeWidth={2.5} dot={{r:5,fill:cur.net<0?RED:GRN}} />
                  <ReferenceLine y={0} stroke={BG3} strokeDasharray="4 2" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div style={S.g2}>
            <Card title="Resultado de Hoje">
              <div style={{fontSize:13,lineHeight:2.2}}>
                <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:MUT}}>💰 Receitas lançadas</span><strong style={{color:GRN}}>{fmt(todayRev)}</strong></div>
                <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:MUT}}>📤 Despesas lançadas</span><strong style={{color:RED}}>{fmt(todayExp)}</strong></div>
                <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:MUT}}>🔥 Juros correndo</span><strong style={{color:ORG}}>{fmt(dailyBurn)}</strong></div>
                <div style={{display:"flex",justifyContent:"space-between",borderTop:`1px solid ${BG3}`,paddingTop:8,marginTop:4}}>
                  <span>SALDO DO DIA</span>
                  <strong style={{color:todayRev-todayExp-dailyBurn>=0?GRN:RED,fontSize:16}}>{fmt(todayRev-todayExp-dailyBurn)}</strong>
                </div>
              </div>
            </Card>

            <Card title="Top Dívidas Críticas">
              {enrichDebs.slice(0,5).map(d=>(
                <Row key={d.id}>
                  <div style={{fontSize:11,overflow:"hidden"}}><span style={{color:PC[d.priority].color,marginRight:6}}>●</span>{d.creditor.split("—")[0].trim().slice(0,20)}</div>
                  <div style={{display:"flex",gap:8,alignItems:"center"}}>
                    <span style={{fontSize:11,fontWeight:700,color:PC[d.priority].color}}>{fmt(d.value)}</span>
                    <span style={{fontSize:10,color:MUT}}>{d.dailyInterest}%/d</span>
                  </div>
                </Row>
              ))}
              <Btn c="danger" onClick={()=>setTab("dividas")} full sx={{marginTop:10}}>Ver Matriz Completa →</Btn>
            </Card>
          </div>

          <Card title={`Mini DRE — ${dateRange.label}`} action={`CMV: ${cmv}%`}>
            {[
              ["(+) Receita Bruta",          periodTot.rev,    GRN, false],
              [`(-) CMV (${cmv}%)`,           -periodTot.cmvAmt,ORG, false],
              ["= Lucro Bruto",               periodTot.gp,     BLU, true ],
              ["(-) Despesas Fixas",          -periodTot.fixE,  RED, false],
              ["(-) Despesas Variáveis",      -periodTot.varE,  YEL, false],
              ["= EBITDA",                    periodTot.ebitda, periodTot.ebitda>=0?GRN:RED, true],
              ["(-) Despesas Financeiras",    -periodTot.finE,  RED, false],
              ["= Resultado Líquido",         periodTot.net,    periodTot.net>=0?GRN:RED, true],
              [`→ Margem Líquida`,            null,             MUT, false, `${periodTot.margin.toFixed(1)}%`],
            ].map(([l,v,c,bold,custom])=>(
              <Row key={l}>
                <span style={{fontSize:12,color:bold?TX:MUT,fontWeight:bold?700:400}}>{l}</span>
                <span style={{fontWeight:bold?900:700,color:c,fontSize:bold?15:13}}>{custom||fmt(v)}</span>
              </Row>
            ))}
          </Card>

          <Card title="🎯 Plano de Ação Imediato">
            {[
              ["🔴","AGORA — Negocie os agiotas",`Você queima ${fmt(enrichDebs.filter(d=>d.type==="agiota").reduce((s,d)=>s+d.dailyCost,0))}/dia só em agiotas. Prioridade #1: ofereça pagamento parcial hoje mesmo.`],
              ["🟠","HOJE — Garanta luz e estoque","Sem energia = sem funcionamento. Sem mercadoria = sem faturamento. Pague CPFL e reponha estoque mínimo antes de qualquer banco."],
              ["🟡","ESSA SEMANA — Ligue para fornecedores","Fornecedores preferem 40% à vista + parcelamento a perder o cliente. Negocie prazo e parcela mínima."],
              ["📝","TODO DIA — Registre 100% das movimentações","Cada centavo que entra ou sai deve ser registrado aqui. Sem histórico não há diagnóstico. Distribua esta tarefa para alguém da equipe."],
            ].map(([emoji,title,desc])=>(
              <div key={title} style={{padding:"10px 0",borderBottom:`1px solid ${BG3}`}}>
                <div style={{fontWeight:700,fontSize:12,marginBottom:3}}>{emoji} {title}</div>
                <div style={{fontSize:11,color:TX2,lineHeight:1.7}}>{desc}</div>
              </div>
            ))}
          </Card>
        </>)}

        {/* ═══════════ RECEITAS ═══════════ */}
        {tab==="receitas" && (<>
          <Card title="⚡ Lançar Receita">
            <div style={{display:"grid",gap:12}}>
              <div style={S.g3}>
                <Inp label="Data *" type="date" value={rF.date} onChange={e=>setRF(p=>({...p,date:e.target.value}))} />
                <Inp label="Valor (R$) *" type="number" placeholder="0,00" value={rF.amount} onChange={e=>setRF(p=>({...p,amount:e.target.value}))} />
                <Sel label="Categoria" opts={Object.entries(REV_CATS).map(([v,l])=>({v,l}))} value={rF.category} onChange={e=>setRF(p=>({...p,category:e.target.value}))} />
              </div>
              <Inp label="Descrição" placeholder="Ex: Vendas turno manhã, faturamento caixa..." value={rF.description} onChange={e=>setRF(p=>({...p,description:e.target.value}))} />
              <Btn c="success" onClick={addRev} full sx={{padding:"12px"}}>✅ LANÇAR RECEITA</Btn>
            </div>
          </Card>

          <Card title="Faturamento por Período" action={`Total: ${fmt(revs.reduce((s,r)=>s+r.amount,0))}`}>
            <div style={{height:180}}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyDRE} margin={{top:5,right:20,bottom:5,left:10}}>
                  <XAxis dataKey="label" tick={{fill:MUT,fontSize:10}} />
                  <YAxis tick={{fill:MUT,fontSize:10}} tickFormatter={v=>`R$${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={v=>[fmt(v)]} contentStyle={TTS} />
                  <Bar dataKey="rev" name="Receita" fill={GRN} radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title="Histórico de Receitas" action={`${revs.length} lançamentos`}>
            {revs.slice().reverse().slice(0,20).map(r=>(
              <Row key={r.id}>
                <div style={{fontSize:11,display:"flex",gap:10,alignItems:"center"}}>
                  <span style={{color:MUT}}>{fmtD(r.date)}</span>
                  <Bdg text={REV_CATS[r.category]||r.category} color={GRN} />
                  <span style={{color:TX2}}>{r.description?.slice(0,30)}</span>
                  {r.source==="import"&&<span style={{fontSize:10,color:BLU}}>[importado]</span>}
                </div>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <span style={{color:GRN,fontWeight:700}}>{fmt(r.amount)}</span>
                  <button onClick={()=>removeR(r.id)} style={{background:"none",border:"none",color:MUT,cursor:"pointer",fontSize:14,lineHeight:1}}>✕</button>
                </div>
              </Row>
            ))}
            {revs.length>20&&<div style={{color:MUT,fontSize:11,marginTop:8,textAlign:"center"}}>+{revs.length-20} lançamentos anteriores</div>}
          </Card>
        </>)}

        {/* ═══════════ DESPESAS ═══════════ */}
        {tab==="despesas" && (<>
          <Card title="⚡ Lançar Despesa">
            <div style={{display:"grid",gap:12}}>
              <div style={S.g2}>
                <Inp label="Data *" type="date" value={eF.date} onChange={e=>setEF(p=>({...p,date:e.target.value}))} />
                <Inp label="Valor (R$) *" type="number" placeholder="0,00" value={eF.amount} onChange={e=>setEF(p=>({...p,amount:e.target.value}))} />
              </div>
              <div style={S.g2}>
                <Sel label="Categoria" opts={Object.entries(EXP_CATS).map(([v,c])=>({v,l:c.l}))} value={eF.category} onChange={e=>setEF(p=>({...p,category:e.target.value,isFixed:EXP_CATS[e.target.value]?.fixed??false}))} />
                <div>
                  <label style={S.lbl}>Tipo</label>
                  <div style={{display:"flex",gap:8}}>
                    {["Fixa","Variável"].map((t,i)=>(
                      <button key={t} onClick={()=>setEF(p=>({...p,isFixed:i===0}))} style={{flex:1,padding:"9px",borderRadius:6,border:"none",cursor:"pointer",fontWeight:700,fontSize:12,fontFamily:"'Courier New',monospace",background:(eF.isFixed&&i===0)||(!eF.isFixed&&i===1)?BLU:BG3,color:(eF.isFixed&&i===0)||(!eF.isFixed&&i===1)?BG:MUT,transition:"all .15s"}}>{t}</button>
                    ))}
                  </div>
                </div>
              </div>
              <Inp label="Descrição" placeholder="Ex: Folha de abril, conserto câmara fria, fornecedor boleto..." value={eF.description} onChange={e=>setEF(p=>({...p,description:e.target.value}))} />
              <Btn c="danger" onClick={addExp} full sx={{padding:"12px"}}>📤 LANÇAR DESPESA</Btn>
            </div>
          </Card>

          <div style={S.g2}>
            <Card title="Despesas Fixas x Variáveis (mês atual)">
              {(()=>{
                const ym=getYM(tod());
                const curE=exps.filter(e=>getYM(e.date)===ym);
                const fixT=curE.filter(e=>e.isFixed).reduce((s,e)=>s+e.amount,0);
                const varT=curE.filter(e=>!e.isFixed).reduce((s,e)=>s+e.amount,0);
                const data=[{name:"Fixas",valor:fixT,fill:BLU},{name:"Variáveis",valor:varT,fill:ORG}];
                return (
                  <>
                    <div style={{height:140}}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data} layout="vertical" margin={{left:5,right:20}}>
                          <XAxis type="number" tick={{fill:MUT,fontSize:10}} tickFormatter={v=>`R$${(v/1000).toFixed(1)}k`} />
                          <YAxis type="category" dataKey="name" tick={{fill:TX2,fontSize:11}} width={70} />
                          <Tooltip formatter={v=>[fmt(v)]} contentStyle={TTS} />
                          <Bar dataKey="valor" radius={[0,4,4,0]}>{data.map((d,i)=><Cell key={i} fill={d.fill}/>)}</Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div style={{display:"flex",justifyContent:"space-between",marginTop:8,fontSize:12}}>
                      <span style={{color:MUT}}>Total {ymLbl(ym)}</span>
                      <strong style={{color:RED}}>{fmt(fixT+varT)}</strong>
                    </div>
                  </>
                );
              })()}
            </Card>

            <Card title="Por Categoria (mês atual)">
              {(()=>{
                const ym=getYM(tod());
                const byCat=Object.entries(EXP_CATS).map(([cat,cfg])=>({name:cfg.l.slice(0,18),value:exps.filter(e=>getYM(e.date)===ym&&e.category===cat).reduce((s,e)=>s+e.amount,0),fixed:cfg.fixed})).filter(c=>c.value>0).sort((a,b)=>b.value-a.value);
                return byCat.length ? byCat.map(c=>(
                  <Row key={c.name}>
                    <div style={{display:"flex",gap:6,alignItems:"center",fontSize:11}}>
                      <span style={{width:6,height:6,borderRadius:"50%",background:c.fixed?BLU:ORG,display:"inline-block"}} />
                      <span style={{color:TX2}}>{c.name}</span>
                    </div>
                    <span style={{color:c.fixed?BLU:ORG,fontWeight:700,fontSize:12}}>{fmt(c.value)}</span>
                  </Row>
                )) : <div style={{color:MUT,fontSize:12}}>Nenhuma despesa no mês.</div>;
              })()}
            </Card>
          </div>

          <Card title="Histórico de Despesas" action={`${exps.length} lançamentos`}>
            {exps.slice().reverse().slice(0,20).map(e=>(
              <Row key={e.id}>
                <div style={{fontSize:11,display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                  <span style={{color:MUT}}>{fmtD(e.date)}</span>
                  <Bdg text={EXP_CATS[e.category]?.l?.slice(0,14)||e.category} color={e.isFixed?BLU:ORG} />
                  <span style={{color:TX2}}>{e.description?.slice(0,25)}</span>
                </div>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <span style={{color:RED,fontWeight:700,fontSize:12}}>{fmt(e.amount)}</span>
                  <button onClick={()=>removeE(e.id)} style={{background:"none",border:"none",color:MUT,cursor:"pointer",fontSize:14}}>✕</button>
                </div>
              </Row>
            ))}
          </Card>
        </>)}

        {/* ═══════════ DÍVIDAS ═══════════ */}
        {tab==="dividas" && (<>
          <Card title="💳 Nova Dívida">
            <div style={{display:"grid",gap:12}}>
              <Inp label="Credor / Nome" placeholder="Ex: Agiota João, Bebidas Paulista, CPFL..." value={dF.creditor} onChange={e=>setDF(p=>({...p,creditor:e.target.value}))} />
              <div style={S.g3}>
                <Inp label="Valor (R$) *" type="number" placeholder="0,00" value={dF.value} onChange={e=>setDF(p=>({...p,value:e.target.value}))} />
                <Inp label="Vencimento *" type="date" value={dF.dueDate} onChange={e=>setDF(p=>({...p,dueDate:e.target.value}))} />
                <Inp label="Juros (%/dia)" type="number" step="0.1" value={dF.dailyInterest} onChange={e=>setDF(p=>({...p,dailyInterest:e.target.value}))} />
              </div>
              <div style={S.g2}>
                <Sel label="Tipo" opts={DTYPES.map(t=>({v:t.v,l:t.l}))} value={dF.type} onChange={e=>setDF(p=>({...p,type:e.target.value,dailyInterest:DINT[e.target.value]||"0.33"}))} />
                <div>
                  <label style={S.lbl}>Nível de Perigo (1–5)</label>
                  <div style={{display:"flex",gap:6}}>
                    {[1,2,3,4,5].map(n=>{
                      const a=dF.dangerLevel>=n, c=n>=4?RED:n>=3?ORG:YEL;
                      return <button key={n} onClick={()=>setDF(p=>({...p,dangerLevel:n}))} style={{flex:1,padding:"8px 0",borderRadius:6,border:"none",cursor:"pointer",fontWeight:900,fontFamily:"'Courier New',monospace",background:a?c:BG3,color:a?BG:MUT}}>{n}</button>;
                    })}
                  </div>
                </div>
              </div>
              <Inp label="Observações / Contato" placeholder="Condições, urgência, como negociar..." value={dF.notes} onChange={e=>setDF(p=>({...p,notes:e.target.value}))} />
              <div style={{background:`${RED}11`,border:`1px solid ${RED}33`,borderRadius:6,padding:"8px 12px",fontSize:11,color:TX2}}>
                Classificação automática: <strong style={{color:PC[DTP[dF.type]??3].color}}>{PC[DTP[dF.type]??3].label}</strong>
                {" · "}{fmt((parseFloat(dF.value)||0)*((parseFloat(dF.dailyInterest)||0)/100))}/dia em juros
              </div>
              <Btn c="danger" onClick={addDebt} full sx={{padding:"12px"}}>💳 LANÇAR DÍVIDA NA MATRIZ</Btn>
            </div>
          </Card>

          <div style={{display:"flex",justifyContent:"space-between",marginBottom:12,flexWrap:"wrap",gap:8}}>
            <div style={{display:"flex",gap:10}}>
              {[0,1,2,3].map(p=>{
                const cnt=enrichDebs.filter(d=>d.priority===p).length;
                return cnt ? <Bdg key={p} text={`${PC[p].label} (${cnt})`} color={PC[p].color} /> : null;
              })}
            </div>
            <span style={{fontSize:11,color:ORG,fontWeight:700}}>🔥 {fmt(dailyBurn)}/dia em juros · {fmt(totalDebt)} total</span>
          </div>

          {enrichDebs.length===0 && <div style={{...S.card,textAlign:"center",color:MUT,fontSize:13}}>✅ Nenhuma dívida ativa. Clique em "Nova Dívida" para lançar.</div>}

          {enrichDebs.map(d=>{
            const due=daysU(d.dueDate), p=PC[d.priority];
            return (
              <div key={d.id} style={{background:BG2,border:`1px solid ${p.color}44`,borderLeft:`3px solid ${p.color}`,borderRadius:8,padding:"12px 16px",marginBottom:8}}>
                <div style={{display:"flex",justifyContent:"space-between",gap:10}}>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:5}}>
                      <Bdg text={p.label} color={p.color} />
                      {due<0&&<Bdg text={`VENCIDO ${Math.abs(due)}d`} color={RED} />}
                      {due===0&&<Bdg text="VENCE HOJE" color={RED} />}
                      {due>0&&due<=3&&<Bdg text={`VENCE EM ${due}d`} color={ORG} />}
                      {due>3&&due<=10&&<Bdg text={`${due}d restantes`} color={YEL} />}
                    </div>
                    <div style={{fontWeight:700,fontSize:13,marginBottom:4,overflow:"hidden",textOverflow:"ellipsis"}}>{d.creditor}</div>
                    <div style={{fontSize:11,color:MUT,lineHeight:1.7}}>
                      Venc: {fmtD(d.dueDate)} · Juros: {d.dailyInterest}%/dia · Custo: <strong style={{color:ORG}}>{fmt(d.dailyCost)}/dia</strong>
                      {d.notes&&<span style={{color:ORG}}> · {d.notes}</span>}
                    </div>
                  </div>
                  <div style={{textAlign:"right",minWidth:115,flexShrink:0}}>
                    <div style={{color:p.color,fontWeight:900,fontSize:20}}>{fmt(d.value)}</div>
                    <div style={{fontSize:10,color:MUT,marginTop:2}}>{"★".repeat(d.dangerLevel)}{"☆".repeat(5-d.dangerLevel)}</div>
                    <div style={{display:"flex",gap:5,marginTop:8,justifyContent:"flex-end"}}>
                      <Btn c="success" onClick={()=>{toggleD(d.id);toast_("✅ Marcado como pago!");}} sx={{padding:"4px 8px",fontSize:10}}>✓ PAGO</Btn>
                      <Btn c="ghost" onClick={()=>removeD(d.id)} sx={{padding:"4px 8px",fontSize:10,color:RED}}>✕</Btn>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {debs.filter(d=>d.status==="paid").length>0&&(
            <div style={{marginTop:20}}>
              <div style={{fontSize:10,color:MUT,letterSpacing:2,marginBottom:8}}>QUITADAS / NEGOCIADAS ({debs.filter(d=>d.status==="paid").length})</div>
              {debs.filter(d=>d.status==="paid").map(d=>(
                <Row key={d.id} style={{opacity:.4,background:BG2,borderRadius:8,padding:"8px 14px",marginBottom:6}}>
                  <span style={{fontSize:12,textDecoration:"line-through"}}>{d.creditor}</span>
                  <div style={{display:"flex",gap:8,alignItems:"center"}}>
                    <span style={{fontSize:12}}>{fmt(d.value)}</span>
                    <Btn onClick={()=>toggleD(d.id)} sx={{padding:"3px 8px",fontSize:10}}>↩ Reabrir</Btn>
                  </div>
                </Row>
              ))}
            </div>
          )}
        </>)}

        {/* ═══════════ DRE ═══════════ */}
        {tab==="dre" && (<>
          <Card title="Configuração do CMV" action={`Custo das Mercadorias Vendidas: ${cmv}%`}>
            <div style={{display:"flex",gap:14,alignItems:"center"}}>
              <span style={{fontSize:11,color:MUT,whiteSpace:"nowrap"}}>50%</span>
              <input type="range" min="50" max="85" value={cmv} onChange={e=>setCmv(+e.target.value)} style={{flex:1,accentColor:RED}} />
              <span style={{fontSize:11,color:MUT,whiteSpace:"nowrap"}}>85%</span>
              <strong style={{color:ORG,minWidth:40,textAlign:"right"}}>{cmv}%</strong>
            </div>
            <div style={{fontSize:11,color:MUT,marginTop:8}}>Supermercados típicos: 65–72% · Ajuste conforme sua margem real de compra/venda</div>
          </Card>

          <Card title="DRE Comparativo — Evolução Mensal">
            <div style={{height:220}}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthlyDRE} margin={{top:5,right:20,bottom:5,left:10}}>
                  <XAxis dataKey="label" tick={{fill:MUT,fontSize:10}} />
                  <YAxis tick={{fill:MUT,fontSize:10}} tickFormatter={v=>`R$${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={v=>[fmt(v)]} contentStyle={TTS} />
                  <Legend wrapperStyle={{fontSize:10,color:MUT}} />
                  <Bar dataKey="rev"   name="Receita Bruta"   fill={`${GRN}33`} radius={[3,3,0,0]} />
                  <Bar dataKey="gp"    name="Lucro Bruto"     fill={`${BLU}33`} radius={[3,3,0,0]} />
                  <Bar dataKey="fixE"  name="Desp. Fixas"     fill={`${RED}33`} radius={[3,3,0,0]} />
                  <Line dataKey="net"  name="Resultado Líq."  stroke={RED} strokeWidth={2.5} dot={{r:5}} />
                  <ReferenceLine y={0} stroke={BG3} strokeDasharray="4 2" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title="DRE — Tabela Completa por Período">
            <div style={{overflowX:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:11,minWidth:480}}>
                <thead>
                  <tr>
                    <th style={{textAlign:"left",padding:"8px 6px",borderBottom:`1px solid ${BG3}`,color:MUT,letterSpacing:1,minWidth:180}}>LINHA DRE</th>
                    {monthlyDRE.map(m=><th key={m.ym} style={{textAlign:"right",padding:"8px 6px",borderBottom:`1px solid ${BG3}`,color:MUT,letterSpacing:1,minWidth:90}}>{m.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { key:"rev",    label:"(+) Receita Bruta",       bold:false, color:GRN,  neg:false },
                    { key:"cmvAmt", label:`(-) CMV (${cmv}%)`,       bold:false, color:ORG,  neg:true  },
                    { key:"gp",     label:"= Lucro Bruto",           bold:true,  color:BLU,  neg:false },
                    { key:"fixE",   label:"(-) Despesas Fixas",      bold:false, color:RED,  neg:true  },
                    { key:"varE",   label:"(-) Despesas Variáveis",  bold:false, color:YEL,  neg:true  },
                    { key:"ebitda", label:"= EBITDA",                bold:true,  color:null, neg:false },
                    { key:"finE",   label:"(-) Desp. Financeiras",   bold:false, color:RED,  neg:true  },
                    { key:"net",    label:"= Resultado Líquido",     bold:true,  color:null, neg:false },
                    { key:"margin", label:"→ Margem Líquida (%)",    bold:false, color:MUT,  neg:false, pct:true },
                  ].map(row=>(
                    <tr key={row.key} style={{borderBottom:`1px solid ${BG3}`}}>
                      <td style={{padding:"7px 6px",color:row.bold?TX:MUT,fontWeight:row.bold?700:400}}>{row.label}</td>
                      {monthlyDRE.map(m=>{
                        const raw=m[row.key]||0;
                        const val=row.neg?-raw:raw;
                        const c=row.color||(val>=0?GRN:RED);
                        return <td key={m.ym} style={{padding:"7px 6px",textAlign:"right",color:c,fontWeight:row.bold?900:400}}>{row.pct?`${raw.toFixed(1)}%`:fmt(val)}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Margem de Contribuição por Período">
            <div style={{height:160}}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyDRE} margin={{top:5,right:20,bottom:5,left:10}}>
                  <XAxis dataKey="label" tick={{fill:MUT,fontSize:10}} />
                  <YAxis tick={{fill:MUT,fontSize:10}} tickFormatter={v=>`${v.toFixed(0)}%`} />
                  <Tooltip formatter={v=>[`${(v||0).toFixed(1)}%`]} contentStyle={TTS} />
                  <ReferenceLine y={0} stroke={BG3} strokeDasharray="4 2" />
                  <Bar dataKey="margin" name="Margem Líq. %" radius={[4,4,0,0]}>
                    {monthlyDRE.map((m,i)=><Cell key={i} fill={m.margin>=0?GRN:RED} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>)}

        {/* ═══════════ IMPORTAR ═══════════ */}
        {tab==="importar" && (<>
          <Card title="📂 Importar Extrato Bancário (CSV / TXT)">
            <div style={{fontSize:12,color:TX2,marginBottom:14,lineHeight:1.9}}>
              Exporte o extrato do seu banco em CSV e importe aqui para reconciliar. Funciona com Banco do Brasil, Itaú, Bradesco, Nubank, Caixa, Sicoob e outros. Após importar, as transações aparecem no histórico para conferência.
            </div>
            <div style={{background:`${BLU}11`,border:`1px solid ${BLU}33`,borderRadius:6,padding:"10px 14px",marginBottom:14,fontSize:11,color:TX2}}>
              💡 <strong style={{color:BLU}}>Como exportar:</strong> No internet banking ou app do seu banco, vá em Extrato → Exportar/Download → Escolha CSV ou Excel. No Nubank: Perfil → Exportar → CSV.
            </div>
            <input type="file" ref={fileRef} accept=".csv,.txt,.ofx,.xls,.xlsx" onChange={handleFile} style={{display:"none"}} />
            <Btn c="blue" onClick={()=>fileRef.current?.click()} full sx={{padding:"14px",fontSize:13}}>📁 SELECIONAR ARQUIVO (CSV / TXT)</Btn>
          </Card>

          {imp && (
            <Card title="Mapeamento de Colunas — Preview dos Dados">
              <div style={{fontSize:11,color:TX2,marginBottom:10}}>Colunas encontradas: <strong style={{color:BLU}}>{imp.headers.join(", ")}</strong></div>
              <div style={S.g3}>
                <Sel label="Coluna de Data *" opts={imp.headers.map(h=>({v:h,l:h}))} value={icols.date} onChange={e=>setIcols(p=>({...p,date:e.target.value}))} />
                <Sel label="Coluna de Valor *" opts={imp.headers.map(h=>({v:h,l:h}))} value={icols.amount} onChange={e=>setIcols(p=>({...p,amount:e.target.value}))} />
                <Sel label="Coluna Descrição" opts={imp.headers.map(h=>({v:h,l:h}))} value={icols.desc} onChange={e=>setIcols(p=>({...p,desc:e.target.value}))} />
              </div>
              <div style={{overflowX:"auto",marginTop:12,marginBottom:14}}>
                <table style={{width:"100%",borderCollapse:"collapse",fontSize:11}}>
                  <thead><tr>{imp.headers.slice(0,5).map(h=><th key={h} style={{padding:"5px 8px",borderBottom:`1px solid ${BG3}`,color:MUT,textAlign:"left"}}>{h}</th>)}</tr></thead>
                  <tbody>{imp.rows.slice(0,3).map((r,i)=><tr key={i} style={{borderBottom:`1px solid ${BG3}`}}>{imp.headers.slice(0,5).map(h=><td key={h} style={{padding:"5px 8px",color:TX2}}>{String(r[h]||"").slice(0,22)}</td>)}</tr>)}</tbody>
                </table>
              </div>
              <div style={{display:"flex",gap:10}}>
                <Btn c="success" onClick={confirmImp} full sx={{padding:"12px"}}>✅ IMPORTAR {imp.all.length} TRANSAÇÕES</Btn>
                <Btn c="ghost" onClick={()=>setImp(null)} sx={{padding:"12px 18px"}}>Cancelar</Btn>
              </div>
            </Card>
          )}

          {txs.length>0 && (
            <Card title={`Transações Importadas`} action={`${txs.length} total`}>
              {txs.slice(0,20).map(t=>(
                <Row key={t.id}>
                  <div style={{fontSize:11,display:"flex",gap:8,alignItems:"center"}}>
                    <span style={{color:MUT}}>{t.date}</span>
                    <Bdg text={t.type==="credit"?"ENTRADA":"SAÍDA"} color={t.type==="credit"?GRN:RED} />
                    <span style={{color:TX2}}>{t.description?.slice(0,30)}</span>
                  </div>
                  <span style={{fontWeight:700,color:t.type==="credit"?GRN:RED,fontSize:12}}>{fmt(t.amount)}</span>
                </Row>
              ))}
              {txs.length>20&&<div style={{color:MUT,fontSize:11,marginTop:8,textAlign:"center"}}>+{txs.length-20} transações...</div>}
            </Card>
          )}
        </>)}

        {/* ═══════════ IA CONSULTOR ═══════════ */}
        {tab==="consultor" && (<>
          <div style={{background:`${RED}11`,border:`1px solid ${RED}33`,borderRadius:8,padding:"12px 16px",marginBottom:14,fontSize:12,lineHeight:1.8}}>
            🤖 <strong>Consultor Financeiro com IA Generativa.</strong> Baseado nos dados reais do sistema (DRE, dívidas, fluxo de caixa), gera diagnóstico completo com plano de ação, estratégia de negociação e indicadores de monitoramento.
          </div>

          <Card title="Dados Enviados para Análise">
            <div style={{fontSize:11,color:TX2,lineHeight:2}}>
              <div style={{display:"flex",justifyContent:"space-between"}}><span>📊 Períodos analisados</span><strong style={{color:BLU}}>{monthlyDRE.map(m=>m.label).join(", ") || "Nenhum"}</strong></div>
              <div style={{display:"flex",justifyContent:"space-between"}}><span>💰 Receita total período</span><strong style={{color:GRN}}>{fmt(revs.reduce((s,r)=>s+r.amount,0))}</strong></div>
              <div style={{display:"flex",justifyContent:"space-between"}}><span>📤 Despesas totais</span><strong style={{color:RED}}>{fmt(exps.reduce((s,e)=>s+e.amount,0))}</strong></div>
              <div style={{display:"flex",justifyContent:"space-between"}}><span>💳 Dívidas ativas</span><strong style={{color:RED}}>{enrichDebs.length} · {fmt(totalDebt)}</strong></div>
              <div style={{display:"flex",justifyContent:"space-between"}}><span>🔥 Queima diária de juros</span><strong style={{color:ORG}}>{fmt(dailyBurn)}/dia</strong></div>
              <div style={{display:"flex",justifyContent:"space-between"}}><span>📈 Resultado último período</span><strong style={{color:cur.net>=0?GRN:RED}}>{fmt(cur.net)}</strong></div>
            </div>
          </Card>

          <Card title="Contexto Adicional para a IA (opcional)">
            <label style={S.lbl}>Descreva detalhes específicos da situação</label>
            <textarea value={ai.ctx} onChange={e=>setAi(p=>({...p,ctx:e.target.value}))} placeholder="Ex: Meu pai controla o caixa e não anota nada. Temos quinzena de folha dia 20 e não sabemos de onde tirar. O agiota João disse que pode renovar mas quer R$3k de entrada. A loja fatura bem mas o dinheiro some sem registro..." style={{...S.inp,height:90,resize:"vertical",display:"block",marginBottom:0}} />
          </Card>

          <Btn c="danger" onClick={getAI} full sx={{padding:"15px",fontSize:14,marginBottom:14,letterSpacing:2}}>
            {ai.load ? "⏳ ANALISANDO DADOS... AGUARDE..." : "🤖 GERAR DIAGNÓSTICO COMPLETO + PLANO DE AÇÃO"}
          </Btn>

          {ai.load && (
            <div style={{...S.card,textAlign:"center",color:MUT,fontSize:12,padding:"30px 20px"}}>
              <div style={{fontSize:24,marginBottom:12}}>⏳</div>
              Lendo DRE, dívidas e fluxo de caixa...<br/>A IA está preparando seu diagnóstico financeiro personalizado.
            </div>
          )}

          {ai.resp && !ai.load && (
            <Card title="📋 Diagnóstico & Plano de Ação — Gerado pela IA">
              <div style={{fontSize:12,lineHeight:2,color:"#d4d4d8",whiteSpace:"pre-wrap"}}>{ai.resp}</div>
              <div style={{marginTop:16,paddingTop:12,borderTop:`1px solid ${BG3}`,display:"flex",gap:10}}>
                <Btn c="danger" onClick={getAI} sx={{padding:"8px 16px"}}>🔄 Atualizar Análise</Btn>
                <Btn c="ghost" onClick={()=>setAi(p=>({...p,resp:""}))} sx={{padding:"8px 16px"}}>✕ Limpar</Btn>
              </div>
            </Card>
          )}

          <Card title="📖 Manual de Sobrevivência Financeira">
            {[
              ["🔥","Agiota é prioridade máxima",`Juros de 3–5%/dia duplicam a dívida em 14–23 dias. ${fmt(12000)} @ 2.8%/dia vira ${fmt(12000*Math.pow(1.028,30))} em 30 dias. Quite ou negocie primeiro.`],
              ["⚡","Estoque antes de banco","Sem produto na prateleira não tem faturamento. Sem faturamento nada mais importa. Estoque e utilidades são inegociáveis."],
              ["🤝","Fornecedor prefere acordo","Ligue para cada fornecedor atrasado. Proponha 30–40% à vista + parcelamento. A maioria aceita para não perder o cliente."],
              ["📋","Banco é o mais lento","Banco tem processo burocrático. Negocie banco depois de quitar agiotas e fornecedores críticos. Prioridade 3."],
              ["📝","Registro de 100% das movimentações","Todo centavo que entra ou sai do cofre deve ser registrado aqui, com data. Distribua isso: uma pessoa do turno é responsável por lançar diariamente."],
              ["📊","DRE mensal é seu mapa","O DRE mostra onde o dinheiro está indo de verdade. Com 3 meses de dados você consegue negociar com o banco e com fornecedores mostrando evolução."],
            ].map(([e,t,d])=>(
              <div key={t} style={{padding:"10px 0",borderBottom:`1px solid ${BG3}`}}>
                <div style={{fontWeight:700,fontSize:12,marginBottom:3}}>{e} {t}</div>
                <div style={{fontSize:11,color:TX2,lineHeight:1.8}}>{d}</div>
              </div>
            ))}
          </Card>
        </>)}

        {/* ═══════════ RELATÓRIO ═══════════ */}
        {tab==="relatorio" && (<>
          <style>{`
            @media print {
              .no-print { display: none !important; }
              body { background: #fff !important; color: #000 !important; font-family: Arial, sans-serif !important; }
              .print-section { background: #fff !important; color: #000 !important; border: 1px solid #ddd !important; }
              .print-section * { color: #000 !important; background: transparent !important; border-color: #ddd !important; }
              .print-header { color: #000 !important; }
            }
          `}</style>

          {/* Print controls */}
          <div style={{display:"flex",gap:10,marginBottom:16,alignItems:"center",flexWrap:"wrap"}} className="no-print">
            <div style={{flex:1,fontSize:12,color:TX2}}>
              Relatório do período: <strong style={{color:ORG}}>{dateRange.label}</strong> ({dateRange.s} → {dateRange.e})
              <br/><span style={{fontSize:11}}>Use o filtro de período acima para ajustar. Clique em Imprimir para gerar PDF ou imprimir.</span>
            </div>
            <Btn c="success" onClick={()=>window.print()} sx={{padding:"12px 24px",fontSize:13,letterSpacing:2}}>🖨️ IMPRIMIR / GERAR PDF</Btn>
          </div>

          {/* ── REPORT BODY (printable) ── */}
          <div id="print-report" className="print-section">

            {/* Report header */}
            <div style={{background:BG2,border:`1px solid ${BG3}`,borderRadius:10,padding:"20px 24px",marginBottom:14}} className="print-header">
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:12}}>
                <div>
                  <div style={{fontWeight:900,fontSize:20,letterSpacing:3,color:RED,marginBottom:4}}>🏪 OLIVER'S SUPERMERCADO</div>
                  <div style={{fontSize:13,color:TX2}}>Relatório Financeiro — {dateRange.label}</div>
                  <div style={{fontSize:11,color:MUT,marginTop:4}}>Período: {dateRange.s} até {dateRange.e} · Gerado em {new Date().toLocaleString("pt-BR")}</div>
                </div>
                <div style={{textAlign:"right"}}>
                  <div style={{fontSize:11,color:MUT}}>SITUAÇÃO DAS DÍVIDAS</div>
                  <div style={{color:RED,fontWeight:900,fontSize:18}}>{fmt(totalDebt)}</div>
                  <div style={{fontSize:11,color:ORG}}>{fmt(dailyBurn)}/dia em juros</div>
                </div>
              </div>
            </div>

            {/* KPI grid */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:14}}>
              {[
                [fmt(periodTot.rev),   "Receita Bruta",         GRN],
                [fmt(periodTot.cmvAmt),`CMV (${cmv}%)`,         ORG],
                [fmt(periodTot.gp),    "Lucro Bruto",           BLU],
                [fmt(periodTot.net),   "Resultado Líquido",     periodTot.net>=0?GRN:RED],
                [fmt(periodTot.fixE),  "Despesas Fixas",        RED],
                [fmt(periodTot.varE),  "Despesas Variáveis",    YEL],
                [fmt(periodTot.finE),  "Desp. Financeiras",     RED],
                [`${periodTot.margin.toFixed(1)}%`, "Margem Líq.", periodTot.margin>=0?GRN:RED],
              ].map(([v,l,c])=>(
                <div key={l} style={{background:BG2,border:`1px solid ${c}33`,borderLeft:`3px solid ${c}`,borderRadius:8,padding:"10px 12px"}}>
                  <div style={{color:c,fontWeight:900,fontSize:16}}>{v}</div>
                  <div style={{fontSize:10,color:MUT,letterSpacing:2,marginTop:3,textTransform:"uppercase"}}>{l}</div>
                </div>
              ))}
            </div>

            {/* DRE Table */}
            <Card title="DRE — Demonstrativo de Resultado por Período">
              <div style={{overflowX:"auto"}}>
                <table style={{width:"100%",borderCollapse:"collapse",fontSize:12,minWidth:400}}>
                  <thead>
                    <tr>
                      <th style={{textAlign:"left",padding:"8px 6px",borderBottom:`1px solid ${BG3}`,color:MUT,letterSpacing:1}}>LINHA DRE</th>
                      {monthlyDRE.map(m=><th key={m.ym} style={{textAlign:"right",padding:"8px 6px",borderBottom:`1px solid ${BG3}`,color:MUT,letterSpacing:1,minWidth:90}}>{m.label}</th>)}
                      <th style={{textAlign:"right",padding:"8px 6px",borderBottom:`1px solid ${BG3}`,color:ORG,letterSpacing:1,minWidth:100}}>TOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { key:"rev",    label:"(+) Receita Bruta",      bold:false, color:GRN,  neg:false, tot:periodTot.rev    },
                      { key:"cmvAmt", label:`(-) CMV (${cmv}%)`,      bold:false, color:ORG,  neg:true,  tot:-periodTot.cmvAmt},
                      { key:"gp",     label:"= Lucro Bruto",          bold:true,  color:BLU,  neg:false, tot:periodTot.gp     },
                      { key:"fixE",   label:"(-) Despesas Fixas",     bold:false, color:RED,  neg:true,  tot:-periodTot.fixE  },
                      { key:"varE",   label:"(-) Despesas Variáveis", bold:false, color:YEL,  neg:true,  tot:-periodTot.varE  },
                      { key:"ebitda", label:"= EBITDA",               bold:true,  color:null, neg:false, tot:periodTot.ebitda },
                      { key:"finE",   label:"(-) Desp. Financeiras",  bold:false, color:RED,  neg:true,  tot:-periodTot.finE  },
                      { key:"net",    label:"= Resultado Líquido",    bold:true,  color:null, neg:false, tot:periodTot.net    },
                      { key:"margin", label:"→ Margem Líquida (%)",   bold:false, color:MUT,  neg:false, pct:true, tot:periodTot.margin },
                    ].map(row=>(
                      <tr key={row.key} style={{borderBottom:`1px solid ${BG3}`}}>
                        <td style={{padding:"7px 6px",color:row.bold?TX:MUT,fontWeight:row.bold?700:400,fontSize:11}}>{row.label}</td>
                        {monthlyDRE.map(m=>{
                          const raw=m[row.key]||0, val=row.neg?-raw:raw;
                          const c=row.color||(val>=0?GRN:RED);
                          return <td key={m.ym} style={{padding:"7px 6px",textAlign:"right",color:c,fontWeight:row.bold?900:400,fontSize:11}}>{row.pct?`${raw.toFixed(1)}%`:fmt(val)}</td>;
                        })}
                        <td style={{padding:"7px 6px",textAlign:"right",fontWeight:900,fontSize:12,color:row.tot!=null?(row.tot>=0?GRN:RED):MUT,borderLeft:`1px solid ${BG3}`}}>
                          {row.pct?`${(row.tot||0).toFixed(1)}%`:fmt(row.tot||0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Charts row */}
            <div style={S.g2}>
              <Card title="Faturamento por Período">
                <div style={{height:180}}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={monthlyDRE} margin={{top:5,right:15,bottom:5,left:5}}>
                      <XAxis dataKey="label" tick={{fill:MUT,fontSize:10}} />
                      <YAxis tick={{fill:MUT,fontSize:10}} tickFormatter={v=>`R$${(v/1000).toFixed(0)}k`} />
                      <Tooltip formatter={v=>[fmt(v)]} contentStyle={TTS} />
                      <Bar dataKey="rev"  name="Receita"    fill={`${GRN}66`} radius={[3,3,0,0]} />
                      <Bar dataKey="gp"   name="Luc. Bruto" fill={`${BLU}66`} radius={[3,3,0,0]} />
                      <Line dataKey="net" name="Resultado"  stroke={periodTot.net<0?RED:GRN} strokeWidth={2} dot={{r:4}} />
                      <ReferenceLine y={0} stroke={BG3} strokeDasharray="3 2" />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card title="Despesas por Categoria">
                {(()=>{
                  const cats=Object.entries(EXP_CATS).map(([cat,cfg])=>({
                    name:cfg.l.slice(0,16),
                    value:filtExps.filter(e=>e.category===cat).reduce((s,e)=>s+e.amount,0),
                    fixed:cfg.fixed,
                  })).filter(c=>c.value>0).sort((a,b)=>b.value-a.value).slice(0,7);
                  return cats.length ? (
                    <div style={{height:180}}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={cats} layout="vertical" margin={{left:5,right:15,top:5,bottom:5}}>
                          <XAxis type="number" tick={{fill:MUT,fontSize:9}} tickFormatter={v=>`R$${(v/1000).toFixed(0)}k`} />
                          <YAxis type="category" dataKey="name" tick={{fill:TX2,fontSize:9}} width={100} />
                          <Tooltip formatter={v=>[fmt(v)]} contentStyle={TTS} />
                          <Bar dataKey="value" radius={[0,4,4,0]}>{cats.map((c,i)=><Cell key={i} fill={c.fixed?BLU:ORG}/>)}</Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : <div style={{color:MUT,fontSize:12,padding:"20px 0"}}>Nenhuma despesa no período.</div>;
                })()}
              </Card>
            </div>

            {/* Debt matrix in report */}
            <Card title="Matriz de Dívidas — Situação Atual">
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:11}}>
                <thead>
                  <tr style={{borderBottom:`1px solid ${BG3}`}}>
                    {["Credor","Prioridade","Valor","Juros/dia","Custo Diário","Vencimento","Status"].map(h=>(
                      <th key={h} style={{padding:"7px 6px",textAlign:"left",color:MUT,letterSpacing:1,fontSize:10}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {enrichDebs.map(d=>{
                    const due=daysU(d.dueDate), p=PC[d.priority];
                    return (
                      <tr key={d.id} style={{borderBottom:`1px solid ${BG3}`}}>
                        <td style={{padding:"7px 6px",fontWeight:700}}>{d.creditor}</td>
                        <td style={{padding:"7px 6px"}}><Bdg text={p.label} color={p.color}/></td>
                        <td style={{padding:"7px 6px",color:p.color,fontWeight:700}}>{fmt(d.value)}</td>
                        <td style={{padding:"7px 6px",color:ORG}}>{d.dailyInterest}%</td>
                        <td style={{padding:"7px 6px",color:ORG}}>{fmt(d.dailyCost)}</td>
                        <td style={{padding:"7px 6px",color:due<0?RED:due<=3?ORG:TX2}}>{fmtD(d.dueDate)}{due<0?` (${Math.abs(due)}d atraso)`:due===0?" (HOJE)":""}</td>
                        <td style={{padding:"7px 6px"}}><Bdg text="ATIVA" color={RED}/></td>
                      </tr>
                    );
                  })}
                  {debs.filter(d=>d.status==="paid").map(d=>(
                    <tr key={d.id} style={{borderBottom:`1px solid ${BG3}`,opacity:0.5}}>
                      <td style={{padding:"7px 6px",textDecoration:"line-through"}}>{d.creditor}</td>
                      <td colSpan={5} style={{padding:"7px 6px",color:MUT}}>—</td>
                      <td style={{padding:"7px 6px"}}><Bdg text="QUITADA" color={GRN}/></td>
                    </tr>
                  ))}
                  <tr style={{borderTop:`2px solid ${BG3}`,background:`${BG3}44`}}>
                    <td colSpan={2} style={{padding:"8px 6px",fontWeight:900,color:TX}}>TOTAL DÍVIDAS ATIVAS</td>
                    <td style={{padding:"8px 6px",fontWeight:900,color:RED,fontSize:14}}>{fmt(totalDebt)}</td>
                    <td style={{padding:"8px 6px",color:MUT}}>—</td>
                    <td style={{padding:"8px 6px",fontWeight:700,color:ORG}}>{fmt(dailyBurn)}/dia</td>
                    <td colSpan={2} style={{padding:"8px 6px",color:MUT,fontSize:11}}>Queima total em juros</td>
                  </tr>
                </tbody>
              </table>
            </Card>

            {/* Transactions imported in period */}
            {txs.filter(t=>t.date>=dateRange.s&&t.date<=dateRange.e).length>0 && (
              <Card title="Transações Bancárias Importadas — Período">
                {txs.filter(t=>t.date>=dateRange.s&&t.date<=dateRange.e).slice(0,20).map(t=>(
                  <Row key={t.id}>
                    <div style={{fontSize:11,display:"flex",gap:8}}><span style={{color:MUT}}>{t.date}</span><Bdg text={t.type==="credit"?"ENTRADA":"SAÍDA"} color={t.type==="credit"?GRN:RED}/><span style={{color:TX2}}>{t.description?.slice(0,35)}</span></div>
                    <span style={{fontWeight:700,color:t.type==="credit"?GRN:RED,fontSize:12}}>{fmt(t.amount)}</span>
                  </Row>
                ))}
              </Card>
            )}

            {/* Footer */}
            <div style={{background:BG2,border:`1px solid ${BG3}`,borderRadius:8,padding:"14px 18px",fontSize:11,color:MUT,lineHeight:1.9}}>
              <strong style={{color:TX}}>Oliver's Supermercado — Relatório gerado em {new Date().toLocaleString("pt-BR")}</strong><br/>
              Período: {dateRange.s} → {dateRange.e} · CMV configurado: {cmv}% · Dívidas ativas: {enrichDebs.length}<br/>
              Este documento é de uso interno e contém informações financeiras confidenciais.
            </div>

          </div>{/* end print-report */}
        </>)}

      </div>
    </div>
  );
}

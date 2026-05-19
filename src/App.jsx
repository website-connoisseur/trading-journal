import React, { useState, useEffect, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, BarChart, Bar, Cell } from 'recharts';
import { Plus, TrendingUp, TrendingDown, Trash2, Edit3, X, DollarSign, Target, Activity, Award, Filter, FolderInput, FolderOutput } from 'lucide-react';
import * as XLSX from 'xlsx';

const STORAGE_KEY = 'trading_journal_v1';
const SETTINGS_KEY = 'trading_journal_settings_v1';

const STRATEGIES = ['Breakout', 'Reversal', 'Trend Follow', 'Range', 'Scalp', 'Swing', 'News', 'Other'];
const GRADES = ['A+', 'A', 'B', 'C', 'D'];
const CUT_REASONS = ['Stop Loss Hit', 'Take Profit Hit', 'Trailing Stop', 'Discretionary Exit', 'Invalidation', 'Time-based'];
const CUT_RESULTS = ['Good Cut', 'Bad Cut', 'Neutral'];

const emptyTrade = {
  id: '',
  entryDate: '',
  market: '',
  strategy: '',
  grade: '',
  direction: 'Long',
  positionSize: '',
  entryPrice: '',
  exitPrice: '',
  screenshot: '',
  cutReason: '',
  cutResult: '',
  notes: '',
};

function calcPL(t) {
  const size = parseFloat(t.positionSize) || 0;
  const entry = parseFloat(t.entryPrice) || 0;
  const exit = parseFloat(t.exitPrice) || 0;
  if (!size || !entry || !exit) return 0;
  const units = size / entry;
  return t.direction === 'Long' ? (exit - entry) * units : (entry - exit) * units;
}

function fmtMoney(n) {
  const sign = n < 0 ? '-' : '';
  return sign + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(d) {
  if (!d) return '—';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

export default function TradingJournal() {
  const [trades, setTrades] = useState([]);
  const [accountSize, setAccountSize] = useState(10000);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyTrade);
  const [filterStrategy, setFilterStrategy] = useState('All');
  const [filterDirection, setFilterDirection] = useState('All');
  const [loaded, setLoaded] = useState(false);

  // Load on mount
  useEffect(() => {
    try {
      const t = localStorage.getItem(STORAGE_KEY);
      if (t) setTrades(JSON.parse(t));
    } catch (e) {}
    try {
      const s = localStorage.getItem(SETTINGS_KEY);
      if (s) {
        const settings = JSON.parse(s);
        if (settings.accountSize) setAccountSize(settings.accountSize);
      }
    } catch (e) {}
    setLoaded(true);
  }, []);

  // Persist trades
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(trades)); } catch (e) {}
  }, [trades, loaded]);

  // Persist settings
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ accountSize })); } catch (e) {}
  }, [accountSize, loaded]);

  const filteredTrades = useMemo(() => {
    return trades.filter(t => {
      if (filterStrategy !== 'All' && t.strategy !== filterStrategy) return false;
      if (filterDirection !== 'All' && t.direction !== filterDirection) return false;
      return true;
    }).sort((a, b) => (a.entryDate || '').localeCompare(b.entryDate || ''));
  }, [trades, filterStrategy, filterDirection]);

  const stats = useMemo(() => {
    const closed = filteredTrades.filter(t => t.exitPrice);
    const pls = closed.map(t => calcPL(t));
    const wins = pls.filter(p => p > 0);
    const losses = pls.filter(p => p < 0);
    const total = pls.reduce((a, b) => a + b, 0);
    const winRate = closed.length ? (wins.length / closed.length) * 100 : 0;
    const avgWin = wins.length ? wins.reduce((a, b) => a + b, 0) / wins.length : 0;
    const avgLoss = losses.length ? Math.abs(losses.reduce((a, b) => a + b, 0) / losses.length) : 0;
    const profitFactor = avgLoss ? (wins.reduce((a, b) => a + b, 0)) / Math.abs(losses.reduce((a, b) => a + b, 0) || 1) : wins.length ? Infinity : 0;
    const expectancy = closed.length ? total / closed.length : 0;
    const best = pls.length ? Math.max(...pls) : 0;
    const worst = pls.length ? Math.min(...pls) : 0;
    return { total, winRate, avgWin, avgLoss, profitFactor, expectancy, best, worst, count: closed.length, totalTrades: filteredTrades.length };
  }, [filteredTrades]);

  const equityCurve = useMemo(() => {
    let cum = accountSize;
    const points = [{ idx: 0, equity: cum, label: 'Start' }];
    filteredTrades.filter(t => t.exitPrice).forEach((t, i) => {
      cum += calcPL(t);
      points.push({ idx: i + 1, equity: cum, label: t.market || `T${i + 1}` });
    });
    return points;
  }, [filteredTrades, accountSize]);

  const strategyBreakdown = useMemo(() => {
    const map = {};
    filteredTrades.filter(t => t.exitPrice).forEach(t => {
      if (!map[t.strategy]) map[t.strategy] = { strategy: t.strategy || 'Unset', pl: 0, count: 0 };
      map[t.strategy].pl += calcPL(t);
      map[t.strategy].count += 1;
    });
    return Object.values(map);
  }, [filteredTrades]);

  const openForm = (trade = null) => {
    if (trade) {
      setForm(trade);
      setEditingId(trade.id);
    } else {
      setForm({ ...emptyTrade, entryDate: new Date().toISOString().slice(0, 10) });
      setEditingId(null);
    }
    setShowForm(true);
  };

  const saveTrade = () => {
    if (!form.market || !form.entryPrice || !form.positionSize) {
      alert('Market, Entry Price, and Position Size are required.');
      return;
    }
    if (editingId) {
      setTrades(trades.map(t => t.id === editingId ? { ...form, id: editingId } : t));
    } else {
      setTrades([...trades, { ...form, id: Date.now().toString() }]);
    }
    setShowForm(false);
    setForm(emptyTrade);
    setEditingId(null);
  };

  const deleteTrade = (id) => {
    if (confirm('Delete this trade?')) setTrades(trades.filter(t => t.id !== id));
  };

  const exportXLSX = () => {
    const rows = trades.map(t => ({
      Date: t.entryDate,
      Market: t.market,
      Strategy: t.strategy,
      Grade: t.grade,
      Direction: t.direction,
      'Position Size ($)': t.positionSize !== '' ? parseFloat(t.positionSize) : '',
      'Entry Price': t.entryPrice !== '' ? parseFloat(t.entryPrice) : '',
      'Exit Price': t.exitPrice !== '' ? parseFloat(t.exitPrice) : '',
      'P/L ($)': t.exitPrice ? calcPL(t) : '',
      'Cut Reason': t.cutReason,
      'Cut Result': t.cutResult,
      Notes: t.notes,
      Screenshot: t.screenshot,
    }));
    const tradesWs = XLSX.utils.json_to_sheet(rows);
    const settingsWs = XLSX.utils.json_to_sheet([{ 'Account Size ($)': accountSize }]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, tradesWs, 'Trades');
    XLSX.utils.book_append_sheet(wb, settingsWs, 'Settings');
    XLSX.writeFile(wb, `trading-journal-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const importXLSX = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
        const tradesSheet = wb.Sheets['Trades'];
        if (tradesSheet) {
          const rows = XLSX.utils.sheet_to_json(tradesSheet, { defval: '' });
          const imported = rows.map((row, i) => ({
            id: Date.now().toString() + i,
            entryDate: row['Date'] ? String(row['Date']) : '',
            market: String(row['Market'] || ''),
            strategy: String(row['Strategy'] || ''),
            grade: String(row['Grade'] || ''),
            direction: row['Direction'] === 'Short' ? 'Short' : 'Long',
            positionSize: row['Position Size ($)'] !== '' ? String(row['Position Size ($)']) : '',
            entryPrice: row['Entry Price'] !== '' ? String(row['Entry Price']) : '',
            exitPrice: row['Exit Price'] !== '' ? String(row['Exit Price']) : '',
            cutReason: String(row['Cut Reason'] || ''),
            cutResult: String(row['Cut Result'] || ''),
            notes: String(row['Notes'] || ''),
            screenshot: String(row['Screenshot'] || ''),
          }));
          setTrades(imported);
        }
        const settingsSheet = wb.Sheets['Settings'];
        if (settingsSheet) {
          const settingsRows = XLSX.utils.sheet_to_json(settingsSheet);
          if (settingsRows[0]?.['Account Size ($)']) setAccountSize(settingsRows[0]['Account Size ($)']);
        }
      } catch {
        alert('Invalid Excel file.');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const totalPLPct = ((stats.total / accountSize) * 100);
  const currentEquity = accountSize + stats.total;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100" style={{ fontFamily: "'JetBrains Mono', 'Fira Code', monospace" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500;600;700&family=Space+Grotesk:wght@300;400;500;600;700&display=swap');
        body { font-family: 'JetBrains Mono', monospace; }
        .display-font { font-family: 'Space Grotesk', sans-serif; }
        .grid-bg {
          background-image:
            linear-gradient(rgba(63, 63, 70, 0.15) 1px, transparent 1px),
            linear-gradient(90deg, rgba(63, 63, 70, 0.15) 1px, transparent 1px);
          background-size: 32px 32px;
        }
        .glow-green { box-shadow: 0 0 20px rgba(34, 197, 94, 0.15); }
        .glow-red { box-shadow: 0 0 20px rgba(239, 68, 68, 0.15); }
        .scrollbar::-webkit-scrollbar { width: 8px; height: 8px; }
        .scrollbar::-webkit-scrollbar-track { background: #18181b; }
        .scrollbar::-webkit-scrollbar-thumb { background: #3f3f46; border-radius: 4px; }
        .scrollbar::-webkit-scrollbar-thumb:hover { background: #52525b; }
      `}</style>

      {/* Header */}
      <header className="border-b border-zinc-800 grid-bg">
        <div className="max-w-[1600px] mx-auto px-8 py-6 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                <Activity className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h1 className="display-font text-2xl font-bold tracking-tight">TRADING<span className="text-emerald-400">/</span>JOURNAL</h1>
                <p className="text-xs text-zinc-500 tracking-widest">PERFORMANCE TRACKING SYSTEM</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <label className="px-3 py-2 border border-zinc-800 hover:border-zinc-700 cursor-pointer text-xs flex items-center gap-2 transition-colors">
              <FolderInput className="w-3.5 h-3.5" /> IMPORT
              <input type="file" accept=".xlsx,.xls" onChange={importXLSX} className="hidden" />
            </label>
            <button onClick={exportXLSX} className="px-3 py-2 border border-zinc-800 hover:border-zinc-700 text-xs flex items-center gap-2 transition-colors">
              <FolderOutput className="w-3.5 h-3.5" /> EXPORT
            </button>
            <button onClick={() => openForm()} className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs flex items-center gap-2 transition-colors">
              <Plus className="w-4 h-4" /> NEW TRADE
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-8 py-8 space-y-8">
        {/* Account Summary */}
        <section className="grid grid-cols-12 gap-4">
          <div className="col-span-3 border border-zinc-800 bg-zinc-900/30 p-5">
            <p className="text-xs text-zinc-500 tracking-widest mb-2">ACCOUNT SIZE</p>
            <div className="flex items-center gap-2">
              <span className="text-zinc-600">$</span>
              <input
                type="number"
                value={accountSize}
                onChange={(e) => setAccountSize(parseFloat(e.target.value) || 0)}
                className="bg-transparent text-2xl font-bold display-font w-full focus:outline-none"
              />
            </div>
          </div>
          <div className="col-span-3 border border-zinc-800 bg-zinc-900/30 p-5">
            <p className="text-xs text-zinc-500 tracking-widest mb-2">CURRENT EQUITY</p>
            <p className="text-2xl font-bold display-font">{fmtMoney(currentEquity)}</p>
          </div>
          <div className={`col-span-3 border p-5 ${stats.total >= 0 ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'}`}>
            <p className="text-xs text-zinc-500 tracking-widest mb-2">NET P/L</p>
            <p className={`text-2xl font-bold display-font ${stats.total >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {stats.total >= 0 ? '+' : ''}{fmtMoney(stats.total)}
            </p>
            <p className={`text-xs mt-1 ${stats.total >= 0 ? 'text-emerald-400/70' : 'text-red-400/70'}`}>
              {totalPLPct >= 0 ? '+' : ''}{totalPLPct.toFixed(2)}%
            </p>
          </div>
          <div className="col-span-3 border border-zinc-800 bg-zinc-900/30 p-5">
            <p className="text-xs text-zinc-500 tracking-widest mb-2">TRADES CLOSED</p>
            <p className="text-2xl font-bold display-font">{stats.count}<span className="text-zinc-600 text-base"> / {stats.totalTrades}</span></p>
          </div>
        </section>

        {/* Stats Row */}
        <section className="grid grid-cols-6 gap-4">
          <StatCard label="WIN RATE" value={`${stats.winRate.toFixed(1)}%`} icon={Target} accent={stats.winRate >= 50 ? 'emerald' : 'amber'} />
          <StatCard label="AVG WIN" value={fmtMoney(stats.avgWin)} icon={TrendingUp} accent="emerald" />
          <StatCard label="AVG LOSS" value={fmtMoney(stats.avgLoss)} icon={TrendingDown} accent="red" />
          <StatCard label="PROFIT FACTOR" value={isFinite(stats.profitFactor) ? stats.profitFactor.toFixed(2) : '∞'} icon={Award} accent={stats.profitFactor >= 1 ? 'emerald' : 'red'} />
          <StatCard label="EXPECTANCY" value={fmtMoney(stats.expectancy)} icon={DollarSign} accent={stats.expectancy >= 0 ? 'emerald' : 'red'} />
          <StatCard label="BEST / WORST" value={`${fmtMoney(stats.best)} / ${fmtMoney(stats.worst)}`} icon={Activity} accent="zinc" small />
        </section>

        {/* Charts */}
        <section className="grid grid-cols-3 gap-4">
          <div className="col-span-2 border border-zinc-800 bg-zinc-900/30 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="display-font font-bold tracking-wide">EQUITY CURVE</h2>
              <span className="text-xs text-zinc-500">{equityCurve.length - 1} CLOSED TRADES</span>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={equityCurve}>
                <XAxis dataKey="idx" stroke="#52525b" tick={{ fontSize: 10 }} />
                <YAxis stroke="#52525b" tick={{ fontSize: 10 }} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181b', border: '1px solid #3f3f46', fontSize: '12px' }}
                  labelStyle={{ color: '#a1a1aa' }}
                  formatter={(v) => fmtMoney(v)}
                />
                <ReferenceLine y={accountSize} stroke="#52525b" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="equity" stroke="#10b981" strokeWidth={2} dot={{ fill: '#10b981', r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="border border-zinc-800 bg-zinc-900/30 p-6">
            <h2 className="display-font font-bold tracking-wide mb-4">P/L BY STRATEGY</h2>
            {strategyBreakdown.length === 0 ? (
              <div className="h-[280px] flex items-center justify-center text-zinc-600 text-sm">No closed trades yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={strategyBreakdown}>
                  <XAxis dataKey="strategy" stroke="#52525b" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#52525b" tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#18181b', border: '1px solid #3f3f46', fontSize: '12px' }}
                    formatter={(v) => fmtMoney(v)}
                  />
                  <Bar dataKey="pl">
                    {strategyBreakdown.map((entry, i) => (
                      <Cell key={i} fill={entry.pl >= 0 ? '#10b981' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Trades Table */}
        <section className="border border-zinc-800 bg-zinc-900/30">
          <div className="flex items-center justify-between p-5 border-b border-zinc-800">
            <h2 className="display-font font-bold tracking-wide">TRADE LOG</h2>
            <div className="flex items-center gap-3">
              <Filter className="w-4 h-4 text-zinc-500" />
              <select value={filterStrategy} onChange={(e) => setFilterStrategy(e.target.value)} className="bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-xs focus:outline-none focus:border-zinc-600">
                <option value="All">All Strategies</option>
                {STRATEGIES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={filterDirection} onChange={(e) => setFilterDirection(e.target.value)} className="bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-xs focus:outline-none focus:border-zinc-600">
                <option value="All">All Directions</option>
                <option value="Long">Long</option>
                <option value="Short">Short</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto scrollbar">
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-800 text-xs text-zinc-500 tracking-widest">
                <tr>
                  <th className="text-left p-4 font-normal">DATE</th>
                  <th className="text-left p-4 font-normal">MARKET</th>
                  <th className="text-left p-4 font-normal">STRATEGY</th>
                  <th className="text-center p-4 font-normal">GRADE</th>
                  <th className="text-center p-4 font-normal">SIDE</th>
                  <th className="text-right p-4 font-normal">SIZE</th>
                  <th className="text-right p-4 font-normal">ENTRY</th>
                  <th className="text-right p-4 font-normal">EXIT</th>
                  <th className="text-right p-4 font-normal">P/L</th>
                  <th className="text-center p-4 font-normal">RESULT</th>
                  <th className="text-right p-4 font-normal w-24">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredTrades.length === 0 ? (
                  <tr><td colSpan={11} className="text-center py-16 text-zinc-600">
                    <p className="mb-2">No trades logged yet</p>
                    <button onClick={() => openForm()} className="text-emerald-400 hover:text-emerald-300 text-xs underline">+ Add your first trade</button>
                  </td></tr>
                ) : filteredTrades.map(t => {
                  const pl = calcPL(t);
                  const isClosed = !!t.exitPrice;
                  const isWin = pl > 0;
                  return (
                    <tr key={t.id} className="border-b border-zinc-900 hover:bg-zinc-900/50 transition-colors">
                      <td className="p-4 text-zinc-400">{fmtDate(t.entryDate)}</td>
                      <td className="p-4 font-bold">{t.market || '—'}</td>
                      <td className="p-4 text-zinc-400">{t.strategy || '—'}</td>
                      <td className="p-4 text-center">
                        {t.grade && <span className={`px-2 py-0.5 text-xs ${
                          t.grade === 'A+' || t.grade === 'A' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                          t.grade === 'B' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' :
                          'bg-red-500/10 text-red-400 border border-red-500/30'
                        }`}>{t.grade}</span>}
                      </td>
                      <td className="p-4 text-center">
                        <span className={`text-xs font-bold ${t.direction === 'Long' ? 'text-emerald-400' : 'text-red-400'}`}>
                          {t.direction === 'Long' ? '↑ LONG' : '↓ SHORT'}
                        </span>
                      </td>
                      <td className="p-4 text-right text-zinc-400">${parseFloat(t.positionSize || 0).toLocaleString()}</td>
                      <td className="p-4 text-right">${t.entryPrice}</td>
                      <td className="p-4 text-right">{t.exitPrice ? `$${t.exitPrice}` : <span className="text-zinc-600">open</span>}</td>
                      <td className={`p-4 text-right font-bold ${!isClosed ? 'text-zinc-600' : isWin ? 'text-emerald-400' : pl < 0 ? 'text-red-400' : 'text-zinc-400'}`}>
                        {isClosed ? `${pl >= 0 ? '+' : ''}${fmtMoney(pl)}` : '—'}
                      </td>
                      <td className="p-4 text-center">
                        {isClosed && (
                          <span className={`px-2 py-0.5 text-xs font-bold ${isWin ? 'bg-emerald-500/10 text-emerald-400' : pl < 0 ? 'bg-red-500/10 text-red-400' : 'bg-zinc-800 text-zinc-400'}`}>
                            {isWin ? 'W' : pl < 0 ? 'L' : 'BE'}
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => openForm(t)} className="text-zinc-500 hover:text-zinc-200"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => deleteTrade(t.id)} className="text-zinc-500 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Trade Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="bg-zinc-950 border border-zinc-800 max-w-3xl w-full max-h-[90vh] overflow-y-auto scrollbar" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-zinc-800 p-5 flex items-center justify-between sticky top-0 bg-zinc-950 z-10">
              <h2 className="display-font text-xl font-bold tracking-wide">{editingId ? 'EDIT TRADE' : 'NEW TRADE'}</h2>
              <button onClick={() => setShowForm(false)} className="text-zinc-500 hover:text-zinc-200"><X className="w-5 h-5" /></button>
            </div>

            <div className="p-6 space-y-6">
              {/* Trade Entry */}
              <div>
                <h3 className="text-xs text-emerald-400 tracking-widest mb-3">▸ TRADE ENTRY</h3>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Entry Date" required>
                    <input type="date" value={form.entryDate} onChange={(e) => setForm({ ...form, entryDate: e.target.value })} className="input" />
                  </Field>
                  <Field label="Market / Coin" required>
                    <input type="text" value={form.market} onChange={(e) => setForm({ ...form, market: e.target.value.toUpperCase() })} placeholder="BTC, ETH, SOL..." className="input" />
                  </Field>
                  <Field label="Strategy">
                    <select value={form.strategy} onChange={(e) => setForm({ ...form, strategy: e.target.value })} className="input">
                      <option value="">Select...</option>
                      {STRATEGIES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </Field>
                  <Field label="Set Up Grade">
                    <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} className="input">
                      <option value="">Select...</option>
                      {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </Field>
                  <Field label="Direction">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setForm({ ...form, direction: 'Long' })} className={`flex-1 py-2 border text-sm font-bold transition-colors ${form.direction === 'Long' ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400' : 'border-zinc-800 text-zinc-500'}`}>↑ LONG</button>
                      <button type="button" onClick={() => setForm({ ...form, direction: 'Short' })} className={`flex-1 py-2 border text-sm font-bold transition-colors ${form.direction === 'Short' ? 'border-red-500 bg-red-500/10 text-red-400' : 'border-zinc-800 text-zinc-500'}`}>↓ SHORT</button>
                    </div>
                  </Field>
                  <Field label="Position Size ($)" required>
                    <input type="number" step="any" value={form.positionSize} onChange={(e) => setForm({ ...form, positionSize: e.target.value })} placeholder="1000" className="input" />
                  </Field>
                  <Field label="Entry Price ($)" required>
                    <input type="number" step="any" value={form.entryPrice} onChange={(e) => setForm({ ...form, entryPrice: e.target.value })} className="input" />
                  </Field>
                </div>
              </div>

              {/* Trade Exit */}
              <div>
                <h3 className="text-xs text-emerald-400 tracking-widest mb-3">▸ TRADE EXIT</h3>
                <Field label="Exit Price ($) — leave blank if open">
                  <input type="number" step="any" value={form.exitPrice} onChange={(e) => setForm({ ...form, exitPrice: e.target.value })} className="input" />
                </Field>
              </div>

              {/* Trade Management */}
              <div>
                <h3 className="text-xs text-emerald-400 tracking-widest mb-3">▸ TRADE MANAGEMENT</h3>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Reason for Cutting">
                    <select value={form.cutReason} onChange={(e) => setForm({ ...form, cutReason: e.target.value })} className="input">
                      <option value="">Select...</option>
                      {CUT_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </Field>
                  <Field label="Cut Result">
                    <select value={form.cutResult} onChange={(e) => setForm({ ...form, cutResult: e.target.value })} className="input">
                      <option value="">Select...</option>
                      {CUT_RESULTS.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </Field>
                  <Field label="Trade Screenshot URL" full>
                    <input type="url" value={form.screenshot} onChange={(e) => setForm({ ...form, screenshot: e.target.value })} placeholder="https://..." className="input" />
                  </Field>
                  <Field label="Notes" full>
                    <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} className="input resize-none" placeholder="What was your thesis? What did you learn?" />
                  </Field>
                </div>
              </div>

              {/* P/L Preview */}
              {form.exitPrice && form.entryPrice && form.positionSize && (
                <div className="border border-zinc-800 bg-zinc-900/50 p-4">
                  <p className="text-xs text-zinc-500 tracking-widest mb-1">PREVIEW P/L</p>
                  <p className={`text-xl font-bold display-font ${calcPL(form) >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {calcPL(form) >= 0 ? '+' : ''}{fmtMoney(calcPL(form))}
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-zinc-800 p-5 flex justify-end gap-3 sticky bottom-0 bg-zinc-950">
              <button onClick={() => setShowForm(false)} className="px-5 py-2 border border-zinc-800 hover:border-zinc-700 text-sm">CANCEL</button>
              <button onClick={saveTrade} className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm">{editingId ? 'UPDATE TRADE' : 'SAVE TRADE'}</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .input {
          width: 100%;
          background-color: #09090b;
          border: 1px solid #27272a;
          padding: 0.5rem 0.75rem;
          font-size: 0.875rem;
          font-family: 'JetBrains Mono', monospace;
          color: #f4f4f5;
        }
        .input:focus {
          outline: none;
          border-color: #10b981;
        }
      `}</style>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, accent, small }) {
  const colors = {
    emerald: 'text-emerald-400',
    red: 'text-red-400',
    amber: 'text-amber-400',
    zinc: 'text-zinc-300',
  };
  return (
    <div className="border border-zinc-800 bg-zinc-900/30 p-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] text-zinc-500 tracking-widest">{label}</p>
        <Icon className="w-3.5 h-3.5 text-zinc-600" />
      </div>
      <p className={`${small ? 'text-sm' : 'text-xl'} font-bold display-font ${colors[accent]}`}>{value}</p>
    </div>
  );
}

function Field({ label, required, full, children }) {
  return (
    <label className={`block ${full ? 'col-span-2' : ''}`}>
      <span className="text-xs text-zinc-500 tracking-wider mb-1.5 block">
        {label} {required && <span className="text-emerald-400">*</span>}
      </span>
      {children}
    </label>
  );
}

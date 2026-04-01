import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore, isInQuarter, EXPENSE_CATEGORIES } from '../store/useStore';
import { parseExpenseFile } from '../utils/api';

const fmt = (n) => '€' + Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const pct = (n) => (Number(n || 0) * 100).toFixed(0) + '%';

export default function ExpenseTable() {
  const { t } = useTranslation();
  const {
    expenses, quarter, year, homeOfficePct,
    addExpense, updateExpense, removeExpense,
    setParsing, setParseStatus, setParseErrors,
  } = useStore();

  const [manualExp, setManualExp] = useState({ category: 'cuota', description: '', gross: '', datePaid: '', isFixed: false });

  // ── Quarter filter (BUG FIX): only count expenses paid in this quarter ─────
  const qExpenses         = expenses.filter((e) => isInQuarter(e.datePaid, quarter, year));
  const totalExpenseGross  = qExpenses.reduce((s, e) => s + e.gross, 0);
  const totalDeductible    = qExpenses.reduce((s, e) => s + e.gross * e.deductPct, 0);
  // BUG FIX: ivaPaid × deductPct for [29] (partial deductions)
  const totalIvaPaid       = qExpenses.reduce((s, e) => s + (e.ivaPaid > 0 ? e.ivaPaid * e.deductPct : 0), 0);

  // ── Effective deductPct helper ─────────────────────────────────────────────
  function effectivePct(key) {
    if (['rent', 'electricity', 'water'].includes(key)) return homeOfficePct / 100;
    return EXPENSE_CATEGORIES.find((c) => c.key === key)?.deductPct ?? 1;
  }

  // ── Upload ─────────────────────────────────────────────────────────────────
  async function handleUpload(e) {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setParsing(true);
    setParseErrors([]);
    let addedCount = 0;
    for (let i = 0; i < files.length; i++) {
      setParseStatus(`Scanning expense ${i + 1} of ${files.length}: ${files[i].name}…`);
      try {
        const parsed   = await parseExpenseFile(files[i], (s) => setParseStatus(s));
        const cat      = EXPENSE_CATEGORIES.find((c) => c.key === parsed.category) || EXPENSE_CATEGORIES[8];
        const ep       = effectivePct(cat.key);
        const g        = parseFloat(parsed.gross) || 0;
        if (g === 0) setParseErrors((prev) => [...prev, `${files[i].name}: Parsed but gross was 0 — check the receipt`]);
        addExpense({
          id:          Date.now() + Math.random(),
          filename:    files[i].name,
          description: parsed.description || files[i].name,
          category:    cat.key,
          gross:       g,
          datePaid:    '',
          ivaPaid:     parseFloat(parsed.ivaAmount) || 0,
          deductPct:   ep,
          isFixed:     false,
        });
        addedCount++;
        setParseStatus(`Added ${addedCount} of ${files.length} expenses…`);
      } catch (err) {
        setParseErrors((prev) => [...prev, `${files[i].name}: ${err.message}`]);
      }
    }
    setParsing(false);
    setParseStatus('');
    e.target.value = '';
  }

  // ── Manual add ─────────────────────────────────────────────────────────────
  function addManualExpense() {
    if (!manualExp.gross) return;
    const cat = EXPENSE_CATEGORIES.find((c) => c.key === manualExp.category) || EXPENSE_CATEGORIES[8];
    const ep  = effectivePct(cat.key);
    const g   = parseFloat(manualExp.gross) || 0;
    addExpense({
      id:          Date.now(),
      filename:    'manual',
      description: manualExp.description || cat.label,
      category:    cat.key,
      gross:       g,
      datePaid:    manualExp.datePaid || '',
      ivaPaid:     g * cat.ivaRate / (1 + cat.ivaRate),
      deductPct:   ep,
      isFixed:     manualExp.isFixed || false,
    });
    setManualExp({ category: 'cuota', description: '', gross: '', datePaid: '', isFixed: false });
  }

  return (
    <div>
      <label style={uploadBtnStyle}>
        {t('expenses.upload')}
        <input type="file" accept=".pdf,image/*" multiple onChange={handleUpload} style={{ display: 'none' }} />
      </label>

      {/* Manual entry */}
      <div style={{ ...card, marginTop: 16 }}>
        <div style={cardTitle}>{t('expenses.manualEntry')}</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={lbl}>{t('expenses.category')}</label>
            <select value={manualExp.category}
              onChange={(e) => setManualExp((p) => ({ ...p, category: e.target.value }))}
              style={{ padding: '5px 8px', border: '1px solid #C4B8AC', borderRadius: 4, fontSize: 13, background: 'white' }}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>{c.label} — {pct(effectivePct(c.key))}</option>
              ))}
            </select>
          </div>
          <F label={t('expenses.description')} v={manualExp.description} s={(v) => setManualExp((p) => ({ ...p, description: v }))} ph="Vodafone Q1" w={170} />
          <F label={t('expenses.grossEur')}    v={manualExp.gross}      s={(v) => setManualExp((p) => ({ ...p, gross: v }))}      t="number" ph="0.00" w={100} />
          <F label={t('expenses.datePaid')}    v={manualExp.datePaid}    s={(v) => setManualExp((p) => ({ ...p, datePaid: v }))}  t="date"   w={130} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" id="fixedCb" checked={manualExp.isFixed}
              onChange={(e) => setManualExp((p) => ({ ...p, isFixed: e.target.checked }))} />
            <label htmlFor="fixedCb" style={{ fontSize: 12, color: '#6B5E52' }}>{t('expenses.fixedMonthly')}</label>
          </div>
          <button onClick={addManualExpense} style={btnPri}>{t('expenses.add')}</button>
        </div>
      </div>

      {expenses.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px', color: '#9B8B7A', fontSize: 13 }}>
          {t('expenses.noExpenses')}
        </div>
      )}

      {expenses.length > 0 && (
        <div style={card}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#1A1A2E', color: '#F7F4EF' }}>
                {['Description', 'Category', 'Date Paid', 'Gross (€)', 'Deduct %', 'Deductible (€)', 'IVA Paid (€)', ''].map((h) => (
                  <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontWeight: 'normal', letterSpacing: 0.5, fontSize: 11 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {expenses.map((exp, i) => {
                const cat     = EXPENSE_CATEGORIES.find((c) => c.key === exp.category);
                const realized= isInQuarter(exp.datePaid, quarter, year);
                const noPaid  = !exp.datePaid;
                return (
                  <tr key={exp.id} style={{ background: noPaid ? '#FFF8E1' : realized ? (i % 2 === 0 ? 'white' : '#F7F4EF') : '#F5F0FF', borderBottom: '1px solid #E8E0D8', opacity: (!noPaid && !realized) ? 0.6 : 1 }}>
                    <td style={td}>{exp.description}
                      {exp.isFixed && <span style={{ marginLeft: 6, fontSize: 10, background: '#E8E0D8', padding: '1px 5px', borderRadius: 3 }}>{t('expenses.fixed')}</span>}
                    </td>
                    <td style={{ ...td, color: '#6B5E52', fontStyle: 'italic' }}>{cat?.labelES}</td>
                    <td style={td}>
                      <input type="date" value={exp.datePaid || ''}
                        onChange={(e) => updateExpense(exp.id, { datePaid: e.target.value })}
                        style={{ padding: '2px 4px', border: `1px solid ${noPaid ? '#FFD54F' : realized ? '#81C784' : '#CE93D8'}`, borderRadius: 3, fontSize: 11, fontFamily: 'monospace', background: noPaid ? '#FFF8E1' : realized ? '#E8F5E9' : '#F3E5F5' }} />
                    </td>
                    <td style={{ ...td, fontFamily: 'monospace' }}>{fmt(exp.gross)}</td>
                    <td style={{ ...td, fontFamily: 'monospace' }}>{pct(exp.deductPct)}</td>
                    <td style={{ ...td, fontFamily: 'monospace', fontWeight: 'bold', color: '#2E7D32' }}>{fmt(exp.gross * exp.deductPct)}</td>
                    {/* BUG FIX: show ivaPaid × deductPct so user can see partial deduction */}
                    <td style={{ ...td, fontFamily: 'monospace', color: '#1565C0' }}>{fmt(exp.ivaPaid > 0 ? exp.ivaPaid * exp.deductPct : 0)}</td>
                    <td style={td}><button onClick={() => removeExpense(exp.id)} style={btnDel}>×</button></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ background: '#1A1A2E', color: '#F7F4EF', fontWeight: 'bold' }}>
                <td colSpan={2} style={{ padding: '10px', fontSize: 12 }}>
                  TOTALS — only expenses paid in {['1T','2T','3T','4T'][quarter]} shown
                  {' '}({qExpenses.length} of {expenses.length})
                </td>
                <td></td>
                <td style={{ padding: '10px', fontFamily: 'monospace' }}>{fmt(totalExpenseGross)}</td>
                <td style={{ padding: '10px' }}>—</td>
                <td style={{ padding: '10px', fontFamily: 'monospace', color: '#81C784' }}>{fmt(totalDeductible)}</td>
                <td style={{ padding: '10px', fontFamily: 'monospace', color: '#90CAF9' }}>{fmt(totalIvaPaid)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

const uploadBtnStyle = { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: '#1A1A2E', color: '#F7F4EF', borderRadius: 5, fontSize: 13, cursor: 'pointer', fontFamily: 'Georgia, serif' };
const card           = { background: 'white', border: '1px solid #D4CBC0', borderRadius: 6, padding: '16px 20px', marginBottom: 16 };
const cardTitle      = { fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: '#9B8B7A', marginBottom: 12 };
const td             = { padding: '8px 9px' };
const lbl            = { fontSize: 11, color: '#6B5E52', letterSpacing: 0.5 };
const btnPri          = { padding: '6px 16px', background: '#1A1A2E', color: '#F7F4EF', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 13, fontFamily: 'Georgia, serif' };
const btnDel          = { background: 'transparent', border: 'none', color: '#C9392B', cursor: 'pointer', fontSize: 16, padding: '2px 6px' };

function F({ label, v, s, t = 'text', ph = '', w = 120 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={lbl}>{label}</label>
      <input type={t} value={v} onChange={(e) => s(e.target.value)} placeholder={ph}
        style={{ width: w, padding: '5px 8px', border: '1px solid #C4B8AC', borderRadius: 4, fontSize: 13, background: 'white', fontFamily: 'Georgia, serif' }} />
    </div>
  );
}

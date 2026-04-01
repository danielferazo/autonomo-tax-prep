import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore, isInQuarter } from '../store/useStore';
import { parseInvoiceFile, fetchUSDtoEUR } from '../utils/api';
import F from './F';

const fmt    = (n) => '€' + Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const fmtUSD = (n) => '$' + Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export default function InvoiceTable() {
  const { t } = useTranslation();
  const {
    invoices, quarter, year,
    addInvoice, updateInvoice, removeInvoice,
    setParsing, setParseStatus, setParseErrors,
  } = useStore();

  const [manualInv, setManualInv] = useState({
    number: '', date: '', datePaid: '', client: '',
    gross: '', currency: 'USD', exchangeRate: '', ivaRate: 0, irpfPct: 15,
  });

  const realizedInvoices   = invoices.filter((i) => isInQuarter(i.datePaid, quarter, year));
  const unrealizedInvoices= invoices.filter((i) => !isInQuarter(i.datePaid, quarter, year));
  const totalGross        = realizedInvoices.reduce((s, i) => s + i.gross, 0);
  const totalIvaCollected  = realizedInvoices.reduce((s, i) => s + i.ivaCollected, 0);
  const totalIrpfRetained  = realizedInvoices.reduce((s, i) => s + i.irpfRetained, 0);
  const totalNetReceived   = totalGross - totalIvaCollected - totalIrpfRetained;

  // ── Upload handler ──────────────────────────────────────────────────────────
  async function handleUpload(e) {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setParsing(true);
    setParseErrors([]);
    let addedCount = 0;
    for (let i = 0; i < files.length; i++) {
      setParseStatus(`Scanning invoice ${i + 1} of ${files.length}: ${files[i].name}…`);
      try {
        const parsed = await parseInvoiceFile(files[i], (s) => setParseStatus(s));
        const currency   = (parsed.currency || 'USD').toUpperCase();
        const grossOrig  = parseFloat(parsed.grossAmount) || 0;
        let grossEUR = grossOrig, fxRate = null, fxDate = null;
        if (currency === 'USD') {
          setParseErrors((prev) => [...prev, `${files[i].name}: USD invoice — enter ECB rate for ${parsed.date || 'this invoice'} in the rate column`]);
        }
        const ivaC   = currency === 'EUR' ? grossEUR * (parseFloat(parsed.ivaAmount)  / 100) : 0;
        const irpfR  = grossEUR * (parseFloat(parsed.irpfAmount) || 0) / 100;
        addInvoice({
          id:            Date.now() + Math.random(),
          filename:      files[i].name,
          number:        parsed.invoiceNumber || `INV-${files[i].name.replace(/\.[^.]+$/, '')}`,
          date:          parsed.date || '',
          datePaid:      '',
          client:        parsed.clientName || 'Unknown',
          currency,
          grossOrig,
          fxRate,
          fxDate,
          gross:         grossEUR,
          ivaCollected:  ivaC,
          irpfRetained:  irpfR,
        });
        addedCount++;
        setParseStatus(`Added ${addedCount} of ${files.length} invoices…`);
      } catch (err) {
        setParseErrors((prev) => [...prev, `${files[i].name}: ${err.message}`]);
      }
    }
    setParsing(false);
    setParseStatus('');
    e.target.value = '';
  }

  // ── Manual add ─────────────────────────────────────────────────────────────
  async function addManualInvoice() {
    if (!manualInv.gross) return;
    const currency  = manualInv.currency;
    const grossOrig = parseFloat(manualInv.gross) || 0;
    let grossEUR = grossOrig, fxRate = parseFloat(manualInv.exchangeRate) || null, fxDate = null;
    if (currency === 'USD') {
      if (!fxRate && manualInv.date) {
        setParsing(true); setParseStatus('Fetching ECB rate…');
        const fx = await fetchUSDtoEUR(manualInv.date);
        if (fx) { fxRate = fx.rate; fxDate = fx.date; }
        setParsing(false); setParseStatus('');
      }
      if (fxRate) grossEUR = grossOrig * fxRate;
    }
    const ivaC  = grossEUR * (parseFloat(manualInv.ivaRate)  / 100);
    const irpfR = grossEUR * (parseFloat(manualInv.irpfPct)  / 100);
    addInvoice({
      id:           Date.now(),
      filename:     'manual',
      number:       manualInv.number || `INV-${invoices.length + 1}`,
      date:         manualInv.date || '',
      datePaid:     manualInv.datePaid || '',
      client:       manualInv.client || 'Client',
      currency,
      grossOrig,
      fxRate,
      fxDate,
      gross:        grossEUR,
      ivaCollected: ivaC,
      irpfRetained: irpfR,
    });
    setManualInv({ number: '', date: '', datePaid: '', client: '', gross: '', currency: 'USD', exchangeRate: '', ivaRate: 0, irpfPct: 15 });
  }

  // ── FX rate update ─────────────────────────────────────────────────────────
  function updateFxRate(id, newRate) {
    updateInvoice(id, (inv) => {
      const rate    = parseFloat(newRate) || inv.fxRate;
      const grossEUR= inv.grossOrig * rate;
      const ratio   = grossEUR / (inv.gross || 1);
      return { ...inv, fxRate: rate, gross: grossEUR, ivaCollected: inv.ivaCollected * ratio, irpfRetained: inv.irpfRetained * ratio };
    });
  }

  return (
    <div>
      {/* Upload */}
      <label style={uploadBtnStyle}>
        {t('invoices.upload')}
        <input type="file" accept=".pdf,image/*" multiple onChange={handleUpload} style={{ display: 'none' }} />
      </label>

      <div style={{ margin: '12px 0', padding: '10px 14px', background: '#E8F4FD', border: '1px solid #90CAF9', borderRadius: 5, fontSize: 12, color: '#1565C0', lineHeight: 1.5 }}>
        {t('invoices.fxHint')}
      </div>
      <div style={{ margin: '0 0 12px', padding: '10px 14px', background: '#FFF8E1', border: '1px solid #FFD54F', borderRadius: 5, fontSize: 12, color: '#5D4037', lineHeight: 1.5 }}>
        {t('invoices.datePaidHint')}
      </div>

      {/* Manual entry */}
      <div style={card}>
        <div style={cardTitle}>{t('invoices.manualEntry')}</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <F label={t('invoices.number')}   v={manualInv.number}    s={(v) => setManualInv((p) => ({ ...p, number: v }))}    ph="2025-001"    w={95} />
          <F label={t('invoices.invoiced')} v={manualInv.date}      s={(v) => setManualInv((p) => ({ ...p, date: v }))}      t="date"         w={135} />
          <F label={t('invoices.datePaid')}v={manualInv.datePaid}  s={(v) => setManualInv((p) => ({ ...p, datePaid: v }))}  t="date"         w={135} />
          <F label={t('invoices.client')}   v={manualInv.client}    s={(v) => setManualInv((p) => ({ ...p, client: v }))}      ph="Client"      w={150} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={lbl}>{t('invoices.currency')}</label>
            <select value={manualInv.currency}
              onChange={(e) => setManualInv((p) => ({ ...p, currency: e.target.value }))}
              style={{ padding: '5px 8px', border: '1px solid #C4B8AC', borderRadius: 4, fontSize: 13, background: 'white' }}>
              <option value="USD">USD $</option>
              <option value="EUR">EUR €</option>
            </select>
          </div>
          <F label={manualInv.currency === 'USD' ? t('invoices.amount') + ' (USD)' : t('invoices.amount') + ' (EUR)'}
             v={manualInv.gross} s={(v) => setManualInv((p) => ({ ...p, gross: v }))} t="number" ph="0.00" w={110} />
          {manualInv.currency === 'USD' && (
            <F label={t('invoices.rateOverride')} v={manualInv.exchangeRate} s={(v) => setManualInv((p) => ({ ...p, exchangeRate: v }))} t="number" ph="auto" w={110} />
          )}
          <F label={t('invoices.ivaPct')}  v={manualInv.ivaRate}  s={(v) => setManualInv((p) => ({ ...p, ivaRate: v }))}  t="number" w={60} />
          <F label={t('invoices.irpfPct')} v={manualInv.irpfPct} s={(v) => setManualInv((p) => ({ ...p, irpfPct: v }))} t="number" w={60} />
          <button onClick={addManualInvoice} style={btnPri}>{t('invoices.add')}</button>
        </div>
      </div>

      {invoices.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px', color: '#9B8B7A', fontSize: 13 }}>
          {t('invoices.noInvoices')}
        </div>
      )}

      {invoices.length > 0 && (
        <div style={card}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: '#1A1A2E', color: '#F7F4EF' }}>
                  {['#', 'Invoice No.', 'Invoiced', 'Date Paid', 'Client', 'Original', 'ECB Rate', 'Rate Date', 'EUR Gross', 'IVA', 'IRPF', 'Net EUR', ''].map((h) => (
                    <th key={h} style={{ padding: '8px 9px', textAlign: 'left', fontWeight: 'normal', letterSpacing: 0.5, fontSize: 11, whiteSpace: 'nowrap', ...(h === 'Date Paid' ? { background: '#2E4057', color: '#FFD54F' } : {}) }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv, i) => {
                  const realized = isInQuarter(inv.datePaid, quarter, year);
                  const noPaid   = !inv.datePaid;
                  return (
                    <tr key={inv.id} style={{ background: noPaid ? '#FFF8E1' : realized ? (i % 2 === 0 ? 'white' : '#F7F4EF') : '#F5F0FF', borderBottom: '1px solid #E8E0D8', opacity: (!noPaid && !realized) ? 0.6 : 1 }}>
                      <td style={td}>{i + 1}</td>
                      <td style={{ ...td, fontFamily: 'monospace', fontWeight: 'bold' }}>{inv.number}</td>
                      <td style={{ ...td, whiteSpace: 'nowrap' }}>{inv.date}</td>
                      <td style={td}>
                        <input type="date" value={inv.datePaid || ''}
                          onChange={(e) => updateInvoice(inv.id, { datePaid: e.target.value })}
                          style={{ width: 120, padding: '2px 4px', border: `1px solid ${noPaid ? '#FFD54F' : realized ? '#81C784' : '#CE93D8'}`, borderRadius: 3, fontSize: 11, fontFamily: 'monospace', background: noPaid ? '#FFF8E1' : realized ? '#E8F5E9' : '#F3E5F5' }} />
                        {noPaid && <div style={{ fontSize: 9, color: '#F57F17', marginTop: 2 }}>{t('invoices.pending')}</div>}
                        {!noPaid && !realized && <div style={{ fontSize: 9, color: '#7B1FA2', marginTop: 2 }}>{t('invoices.otherQ')}</div>}
                      </td>
                      <td style={td}>{inv.client}</td>
                      <td style={{ ...td, fontFamily: 'monospace', color: inv.currency === 'USD' ? '#1565C0' : '#4A3F35' }}>
                        {inv.currency === 'USD' ? fmtUSD(inv.grossOrig) : fmt(inv.grossOrig)}
                      </td>
                      <td style={td}>
                        {inv.currency === 'USD' ? (
                          <input type="number" step="0.0001" value={inv.fxRate ? inv.fxRate.toFixed(4) : ''}
                            onChange={(e) => updateFxRate(inv.id, e.target.value)}
                            placeholder="—"
                            style={{ width: 72, padding: '2px 5px', border: '1px solid #C4B8AC', borderRadius: 3, fontSize: 11, fontFamily: 'monospace', background: inv.fxRate ? '#EBF5FB' : '#FFF8E1' }} />
                        ) : <span style={{ color: '#9B8B7A' }}>—</span>}
                      </td>
                      <td style={{ ...td, fontSize: 10, color: '#9B8B7A' }}>{inv.fxDate || '—'}</td>
                      <td style={{ ...td, fontFamily: 'monospace', fontWeight: 'bold' }}>{fmt(inv.gross)}</td>
                      <td style={{ ...td, fontFamily: 'monospace', color: '#2E7D32' }}>{fmt(inv.ivaCollected)}</td>
                      <td style={{ ...td, fontFamily: 'monospace', color: '#C9392B' }}>{fmt(inv.irpfRetained)}</td>
                      <td style={{ ...td, fontFamily: 'monospace', fontWeight: 'bold' }}>{fmt(inv.gross - inv.ivaCollected - inv.irpfRetained)}</td>
                      <td style={td}><button onClick={() => removeInvoice(inv.id)} style={btnDel}>×</button></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ background: '#1A1A2E', color: '#F7F4EF', fontWeight: 'bold' }}>
                  <td colSpan={5} style={{ padding: '10px', fontSize: 12 }}>
                    {t('invoices.realized')} {['1T', '2T', '3T', '4T'][quarter]} — {realizedInvoices.length} of {invoices.length} invoice{invoices.length !== 1 ? 's' : ''}
                    {unrealizedInvoices.length > 0 && <span style={{ color: '#FFD54F', marginLeft: 8 }}>({unrealizedInvoices.length} {t('invoices.excluded')})</span>}
                  </td>
                  <td colSpan={3} style={{ padding: '10px', color: '#9B8B7A', fontSize: 11 }}>realized only →</td>
                  <td style={{ padding: '10px', fontFamily: 'monospace' }}>{fmt(totalGross)}</td>
                  <td style={{ padding: '10px', fontFamily: 'monospace', color: '#81C784' }}>{fmt(totalIvaCollected)}</td>
                  <td style={{ padding: '10px', fontFamily: 'monospace', color: '#EF9A9A' }}>{fmt(totalIrpfRetained)}</td>
                  <td style={{ padding: '10px', fontFamily: 'monospace' }}>{fmt(totalNetReceived)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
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

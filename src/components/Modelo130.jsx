import { useTranslation } from 'react-i18next';
import { useStore, isInQuarter } from '../store/useStore';
import { fmtNum } from '../utils/fmt';
import SectionHeader from './SectionHeader';
import FormHeader from './FormHeader';
import F from './F';

const fmt = (n) => '€' + fmtNum(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export default function Modelo130() {
  const { t }   = useTranslation();
  const {
    invoices, expenses, quarter, year, nif,
    priorIngresos, priorGastos, priorPagos, priorRetenciones,
    setPriorIngresos, setPriorGastos, setPriorPagos, setPriorRetenciones,
  } = useStore();

  // ── Filter: only realized invoices (datePaid in quarter) ───────────────────
  const realizedInvoices = invoices.filter((i) => isInQuarter(i.datePaid, quarter, year));
  const qExpenses        = expenses.filter((e) => isInQuarter(e.datePaid, quarter, year));

  // ── This quarter ────────────────────────────────────────────────────────────
  const totalGross       = realizedInvoices.reduce((s, i) => s + i.gross, 0);
  const totalIvaCollected= realizedInvoices.reduce((s, i) => s + i.ivaCollected, 0);
  const totalIrpfRetained= realizedInvoices.reduce((s, i) => s + i.irpfRetained, 0);
  const qIngresos        = totalGross - totalIvaCollected; // net revenue (base)
  const qGastos          = qExpenses.reduce((s, e) => s + e.gross * e.deductPct, 0);

  // ── Cumulative YTD ──────────────────────────────────────────────────────────
  const ytdIngresos     = parseFloat(priorIngresos) + qIngresos;
  const ytdGastos       = parseFloat(priorGastos)   + qGastos;
  const ytdRendimiento  = ytdIngresos - ytdGastos;
  const ytd20Pct        = ytdRendimiento * 0.20;
  const ytdPriorPagos   = parseFloat(priorPagos)     || 0;
  const ytdRetenciones  = parseFloat(priorRetenciones) + totalIrpfRetained;
  const resultado130    = ytd20Pct - ytdPriorPagos - ytdRetenciones;

  const periodo  = ['1T', '2T', '3T', '4T'][quarter];
  const deadline = ['April 20', 'July 20', 'October 20', 'January 20'][quarter];

  return (
    <div>
      {/* Prior quarters input */}
      {quarter > 0 && (
        <div style={{ ...card, borderTop: '4px solid #FFD54F', marginBottom: 20 }}>
          <div style={cardTitle}>{t('m130.priorQuarters')}</div>
          <div style={{ fontSize: 12, color: '#6B5E52', marginBottom: 12, lineHeight: 1.5 }}>
            {t('m130.priorHint')}
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <F label={t('m130.priorIngresos')}     v={priorIngresos}    s={(v) => setPriorIngresos(parseFloat(v) || 0)}    t="number" ph="0" w={130} />
            <F label={t('m130.priorGastos')}         v={priorGastos}      s={(v) => setPriorGastos(parseFloat(v) || 0)}      t="number" ph="0" w={130} />
            <F label={t('m130.priorPagos')}         v={priorPagos}       s={(v) => setPriorPagos(parseFloat(v) || 0)}      t="number" ph="0" w={170} />
            <F label={t('m130.priorRetenciones')}   v={priorRetenciones}  s={(v) => setPriorRetenciones(parseFloat(v) || 0)} t="number" ph="0" w={150} />
          </div>
        </div>
      )}

      <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
        <FormHeader modelo="130" periodo={periodo} year={year} ejercicio={year} nif={nif} />

        <div style={{ padding: '12px 20px', background: '#F7F4EF', borderBottom: '1px solid #D4CBC0', fontSize: 12 }}>
          <span style={{ color: '#6B5E52' }}>{t('m130.contribuyente')}: </span>
          <strong>{nif || '—'}</strong>
          <span style={{ marginLeft: 20, color: '#6B5E52' }}>{t('m130.actividad')}: </span>
          <strong>{t('m130.estimacion')}</strong>
        </div>

        <SectionHeader title="I. Actividades económicas en estimación directa" />

        <Cas num="01" label="Ingresos computables del período" sublabel={`Revenue (net of IVA) — this quarter: ${fmt(qIngresos)} + prior: ${fmt(parseFloat(priorIngresos))}`} value={ytdIngresos} />
        <Cas num="02" label="Gastos fiscalmente deducibles"  sublabel={`Deductible expenses — this quarter: ${fmt(qGastos)} + prior: ${fmt(parseFloat(priorGastos))}`} value={ytdGastos} />
        <Cas num="03" label="Rendimiento neto ([01] − [02])" sublabel="Net taxable income year-to-date" value={ytdRendimiento} highlight />
        <Cas num="04" label="20% de [03]"                    sublabel="Standard pago fraccionado rate" value={ytd20Pct} highlight />
        <Cas num="05" label="Deducciones — pagos fraccionados anteriores" sublabel="Total Modelo 130 payments made in prior quarters this year" value={ytdPriorPagos} />
        <Cas num="06" label="Retenciones e ingresos a cuenta" sublabel={`IRPF retained — this quarter: ${fmt(totalIrpfRetained)} + prior: ${fmt(parseFloat(priorRetenciones))}`} value={ytdRetenciones} />
        <Cas num="07" label="Pago fraccionado previo a deducir ([05] + [06])" sublabel="Total deductions from quarterly result" value={ytdPriorPagos + ytdRetenciones} />

        <SectionHeader title={t('m130.resultado')} color="#1A1A2E" />
        <Cas
          num="12" label="Resultado de la autoliquidación ([04] − [07])"
          sublabel="FINAL RESULT — amount to pay (positive) or zero (negative means nothing owed)"
          value={Math.max(0, resultado130)} highlight
          color={resultado130 > 0 ? '#C9392B' : '#2E7D32'}
        />

        {/* Outcome */}
        <div style={{
          padding:     '16px 20px',
          background:  resultado130 > 0 ? '#FFF3F0' : '#F0FFF4',
          borderTop:   `3px solid ${resultado130 > 0 ? '#C9392B' : '#2E7D32'}`,
          display:     'flex',
          justifyContent: 'space-between',
          alignItems:  'center',
        }}>
          <div>
            <div style={{ fontSize: 11, color: '#6B5E52', letterSpacing: 1, textTransform: 'uppercase' }}>
              {resultado130 > 0 ? t('m130.toPay') : t('m130.negative')}
            </div>
            <div style={{ fontSize: 28, fontWeight: 'bold', fontFamily: "'JetBrains Mono', monospace", color: resultado130 > 0 ? '#C9392B' : '#2E7D32', marginTop: 4 }}>
              {fmt(Math.max(0, resultado130))}
            </div>
            {resultado130 < 0 && (
              <div style={{ fontSize: 12, color: '#6B5E52', marginTop: 4 }}>
                {t('m130.carryForward', { amount: fmt(Math.abs(resultado130)) })}
              </div>
            )}
          </div>
          <div style={{ textAlign: 'right', fontSize: 12, color: '#6B5E52' }}>
            <div>{t('quarter.deadline')}: <strong>{deadline}</strong></div>
            <div>{t('quarter.fileOnline')}</div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 16, padding: '14px 18px', background: '#E8F4FD', border: '1px solid #90CAF9', borderRadius: 6, fontSize: 12, color: '#1565C0', lineHeight: 1.5 }}>
        <strong>{t('m130.howTo')}:</strong> {t('m130.howToText', { periodo })}
        {quarter === 0 && <> {t('m130.q1Note')}</>}
      </div>

      {/* YTD Breakdown */}
      <div style={{ marginTop: 16, ...card, borderTop: '4px solid #9B8B7A' }}>
        <div style={cardTitle}>{t('m130.ytdBreakdown')}</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #D4CBC0' }}>
              {['Component', t('m130.priorQs'), t('m130.thisQ'), t('m130.ytdTotal')].map((h) => (
                <th key={h} style={{ padding: '6px 10px', textAlign: 'right', color: '#6B5E52', fontWeight: 'normal', fontSize: 11 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              [t('m130.revenue'),       priorIngresos,    qIngresos,        ytdIngresos],
              [t('m130.deductExpenses'),priorGastos,      qGastos,          ytdGastos],
              [t('m130.netYield'),       parseFloat(priorIngresos) - parseFloat(priorGastos), qIngresos - qGastos, ytdRendimiento],
              [t('m130.irpfRetained'),   priorRetenciones, totalIrpfRetained,ytdRetenciones],
              [t('m130.fraccionado'),    priorPagos,       0,                ytdPriorPagos],
            ].map(([label, prior, current, total], i) => (
              <tr key={label} style={{ borderBottom: '1px solid #EDE8E0', background: i % 2 === 0 ? 'white' : '#F7F4EF' }}>
                <td style={{ padding: '8px 10px', fontSize: 12 }}>{label}</td>
                <td style={{ padding: '8px 10px', textAlign: 'right', fontFamily: 'monospace', color: '#9B8B7A' }}>{fmt(prior)}</td>
                <td style={{ padding: '8px 10px', textAlign: 'right', fontFamily: 'monospace' }}>{fmt(current)}</td>
                <td style={{ padding: '8px 10px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 'bold' }}>{fmt(total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Cas({ num, label, sublabel, value, highlight, color }) {
  const isNeg = parseFloat(value) < 0;
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', borderBottom: '1px solid #C4B8AC', background: highlight ? '#FFF9E8' : 'transparent', minHeight: 42 }}>
      <div style={{ width: 52, minWidth: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1A1A2E', color: '#F7F4EF', fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 'bold', letterSpacing: 0.5 }}>[{num}]</div>
      <div style={{ flex: 1, padding: '8px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ fontSize: 12, color: '#4A3F35', lineHeight: 1.3 }}>{label}</div>
        {sublabel && <div style={{ fontSize: 10, color: '#9B8B7A', marginTop: 2 }}>{sublabel}</div>}
      </div>
      <div style={{ width: 140, minWidth: 140, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '4px 12px', fontFamily: "'JetBrains Mono', monospace", fontSize: 14, fontWeight: highlight ? 'bold' : 'normal', color: color || (isNeg ? '#2E7D32' : highlight ? '#C9392B' : '#1A1A1A'), borderLeft: '1px solid #D4CBC0' }}>
        {fmtNum(value)}
      </div>
    </div>
  );
}

const card     = { background: 'white', border: '1px solid #D4CBC0', borderRadius: 6, padding: '16px 20px', marginBottom: 16 };
const cardTitle = { fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: '#9B8B7A', marginBottom: 12 };

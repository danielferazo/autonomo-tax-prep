import { useTranslation } from 'react-i18next';
import { useStore, isInQuarter } from '../store/useStore';
import SR from './SR';
import BN from './BN';

const fmt = (n) => '€' + Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export default function TaxSummary() {
  const { t } = useTranslation();
  const {
    invoices, expenses, quarter, year,
    priorIngresos, priorGastos, priorPagos, priorRetenciones, prior303,
  } = useStore();

  const realizedInvoices  = invoices.filter((i) => isInQuarter(i.datePaid, quarter, year));
  const qExpenses         = expenses.filter((e) => isInQuarter(e.datePaid, quarter, year));

  const totalGross        = realizedInvoices.reduce((s, i) => s + i.gross, 0);
  const totalIvaCollected = realizedInvoices.reduce((s, i) => s + i.ivaCollected, 0);
  const totalIrpfRetained = realizedInvoices.reduce((s, i) => s + i.irpfRetained, 0);
  const qIngresos         = totalGross - totalIvaCollected;
  const qGastos           = qExpenses.reduce((s, e) => s + e.gross * e.deductPct, 0);

  // Modelo 303
  const ivaRepercutido    = totalIvaCollected;
  // cas28: base imponible for expenses with IVA — used only for display in Modelo 303
  void qExpenses.reduce((s, e) => s + (e.ivaPaid > 0 ? e.gross * e.deductPct : 0), 0); // referenced for documentation
  const ivaSoportado       = qExpenses.reduce((s, e) => s + (e.ivaPaid > 0 ? e.ivaPaid * e.deductPct : 0), 0); // BUG FIX
  const net303             = ivaRepercutido - ivaSoportado - prior303;

  // Modelo 130
  const ytdIngresos       = parseFloat(priorIngresos) + qIngresos;
  const ytdGastos         = parseFloat(priorGastos)   + qGastos;
  const ytdRendimiento    = ytdIngresos - ytdGastos;
  const ytd20Pct          = ytdRendimiento * 0.20;
  const ytdPriorPagos     = parseFloat(priorPagos)     || 0;
  const ytdRetenciones    = parseFloat(priorRetenciones) + totalIrpfRetained;
  const resultado130       = ytd20Pct - ytdPriorPagos - ytdRetenciones;

  const quarterLabel = `${['Q1','Q2','Q3','Q4'][quarter]} ${year}`;
  const deadline     = ['April 20', 'July 20', 'October 20', 'January 20'][quarter];

  return (
    <div>
      {/* FX conversion table */}
      {invoices.some((i) => i.currency === 'USD') && (
        <div style={{ ...card, borderTop: '4px solid #1565C0', marginBottom: 20 }}>
          <div style={cardTitle}>{t('summary.currencyConversion')}</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #D4CBC0' }}>
                {['Invoice', 'Date', 'USD Amount', 'Rate Used', 'Rate Date', 'EUR Equivalent'].map((h) => (
                  <th key={h} style={{ padding: '6px 10px', textAlign: 'left', fontSize: 11, color: '#6B5E52', fontWeight: 'normal', letterSpacing: 0.5 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoices.filter((i) => i.currency === 'USD').map((inv, i) => (
                <tr key={inv.id} style={{ borderBottom: '1px solid #EDE8E0', background: i % 2 === 0 ? 'white' : '#F7F4EF' }}>
                  <td style={{ padding: '8px 10px', fontFamily: 'monospace', fontWeight: 'bold' }}>{inv.number}</td>
                  <td style={{ padding: '8px 10px' }}>{inv.date}</td>
                  <td style={{ padding: '8px 10px', fontFamily: 'monospace', color: '#1565C0' }}>${inv.grossOrig.toFixed(2)}</td>
                  <td style={{ padding: '8px 10px', fontFamily: 'monospace' }}>{inv.fxRate ? `1 USD = ${inv.fxRate.toFixed(4)} EUR` : '—'}</td>
                  <td style={{ padding: '8px 10px', fontSize: 11, color: '#9B8B7A' }}>{inv.fxDate || '—'}</td>
                  <td style={{ padding: '8px 10px', fontFamily: 'monospace', fontWeight: 'bold', color: '#2E7D32' }}>{fmt(inv.gross)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Side-by-side summary cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20, '@media (max-width: 768px)': { gridTemplateColumns: '1fr' } }}>
        <div style={{ ...card, borderTop: '4px solid #1565C0' }}>
          <div style={cardTitle}>{t('summary.m303IVA')}</div>
          <SR label={t('summary.ivaCollected')} value={fmt(ivaRepercutido)} color="#1565C0" />
          <SR label={t('summary.ivaPaid')}     value={fmt(ivaSoportado)}      color="#6B5E52" />
          <div style={{ borderTop: '2px solid #1A1A2E', marginTop: 10, paddingTop: 10 }}>
            <SR label={t('summary.netIva')} value={fmt(net303)} bold color={net303 > 0 ? '#C9392B' : '#2E7D32'} />
          </div>
        </div>

        <div style={{ ...card, borderTop: '4px solid #C9392B' }}>
          <div style={cardTitle}>{t('summary.m130IRPF')}</div>
          <SR label={t('summary.ytdIngresos')}    value={fmt(ytdIngresos)} />
          <SR label={t('summary.ytdGastos')}      value={`− ${fmt(ytdGastos)}`}   color="#6B5E52" />
          <SR label={t('summary.rendimiento')}    value={fmt(ytdRendimiento)} />
          <SR label={t('summary.pago20')}          value={fmt(ytd20Pct)}           color="#C9392B" />
          <SR label={t('summary.priorDeds')}       value={`− ${fmt(ytdPriorPagos + ytdRetenciones)}`} color="#2E7D32" />
          <div style={{ borderTop: '2px solid #1A1A2E', marginTop: 10, paddingTop: 10 }}>
            <SR label={t('summary.irpfToPay')} value={fmt(Math.max(0, resultado130))} bold color={resultado130 > 0 ? '#C9392B' : '#2E7D32'} />
          </div>
        </div>
      </div>

      {/* Total liability */}
      <div style={{ ...card, background: '#1A1A2E', color: '#F7F4EF', borderTop: 'none' }}>
        <div style={{ fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: '#9B8B7A', marginBottom: 12 }}>
          {quarterLabel} — {t('summary.totalLiability')}
        </div>
        <div style={{ display: 'flex', gap: 40, flexWrap: 'wrap' }}>
          <BN label="Modelo 303 (IVA)"   value={fmt(net303)}                                   color="#64B5F6" />
          <BN label="Modelo 130 (IRPF)" value={fmt(Math.max(0, resultado130))}                color="#EF9A9A" />
          <BN label={t('summary.totalSetAside')} value={fmt(net303 + Math.max(0, resultado130))} color="#FFD54F" />
        </div>
        <div style={{ marginTop: 16, fontSize: 12, color: '#9B8B7A' }}>
          {t('quarter.deadline')}: <strong style={{ color: '#F7F4EF' }}>{deadline}</strong>
          {' · '}
          Quarter: <strong style={{ color: '#F7F4EF' }}>{quarterLabel}</strong>
        </div>
      </div>

      <div style={{ marginTop: 12, padding: '12px 16px', background: '#FFF8E1', border: '1px solid #FFD54F', borderRadius: 6, fontSize: 12, color: '#5D4037', lineHeight: 1.5 }}>
        {t('summary.disclaimer')}
      </div>
    </div>
  );
}

const card     = { background: 'white', border: '1px solid #D4CBC0', borderRadius: 6, padding: '16px 20px', marginBottom: 16 };
const cardTitle = { fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: '#9B8B7A', marginBottom: 12 };

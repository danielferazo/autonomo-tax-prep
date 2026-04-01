import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// ─── Expense Categories ───────────────────────────────────────────────────────
export const EXPENSE_CATEGORIES = [
  { key: 'rent',        label: 'Rent / Alquiler',      labelES: 'Alquiler',      deductPct: 0.20, ivaRate: 0    },
  { key: 'electricity', label: 'Electricity / Luz',     labelES: 'Electricidad',  deductPct: 0.20, ivaRate: 0.21 },
  { key: 'water',       label: 'Water / Agua',          labelES: 'Agua',          deductPct: 0.20, ivaRate: 0    },
  { key: 'internet',    label: 'Internet',               labelES: 'Internet',      deductPct: 0.50, ivaRate: 0.21 },
  { key: 'phone',       label: 'Phone / Móvil',          labelES: 'Teléfono',      deductPct: 0.50, ivaRate: 0.21 },
  { key: 'cuota',       label: 'Cuota Autónomos',        labelES: 'Cuota SS',      deductPct: 1.00, ivaRate: 0    },
  { key: 'software',    label: 'Software / Subscriptions', labelES: 'Software',    deductPct: 1.00, ivaRate: 0.21 },
  { key: 'hardware',    label: 'Hardware / Equipment',   labelES: 'Equipamiento',  deductPct: 1.00, ivaRate: 0.21 },
  { key: 'other',       label: 'Other Professional',     labelES: 'Otros',         deductPct: 1.00, ivaRate: 0.21 },
];

export const QUARTERS     = ['Q1 (Jan–Mar)', 'Q2 (Apr–Jun)', 'Q3 (Jul–Sep)', 'Q4 (Oct–Dec)'];
export const DEADLINES    = ['April 20',      'July 20',       'October 20',   'January 20'  ];
export const PERIODO_MAP  = ['1T', '2T', '3T', '4T'];

// ─── Quarter Helpers ─────────────────────────────────────────────────────────
export function getQuarterBounds(quarter, year) {
  const starts = [0, 3, 6, 9];
  const start = new Date(year, starts[quarter], 1);
  const end   = new Date(year, starts[quarter] + 3, 0);
  return { start, end };
}

export function isInQuarter(dateStr, quarter, year) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d)) return false;
  return d.getFullYear() === year
    && d.getMonth() >= [0, 3, 6, 9][quarter]
    && d.getMonth() <= [2, 5, 8, 11][quarter];
}

// ─── Store ────────────────────────────────────────────────────────────────────
export const useStore = create(
  persist(
    (set, get) => ({
      // ── Profile ──────────────────────────────────────────────────────────────
      nif:            '',
      homeOfficePct:  20,
      savedProfile:   null,

      // ── Tax period ──────────────────────────────────────────────────────────
      quarter: 0,
      year:    new Date().getFullYear(),

      // ── Data ────────────────────────────────────────────────────────────────
      invoices: [],   // { id, number, date, datePaid, client, currency, grossOrig, fxRate, fxDate, gross, ivaCollected, irpfRetained, filename }
      expenses: [],    // { id, category, description, gross, datePaid, ivaPaid, deductPct, isFixed, filename }

      // ── Prior quarter data (Modelo 130 cumulative) ───────────────────────────
      priorIngresos:    0,
      priorGastos:      0,
      priorPagos:       0,
      priorRetenciones: 0,
      prior303:         0,

      // ── UI state (NOT persisted) ───────────────────────────────────────────
      tab:          'invoices',
      parsing:      false,
      parseStatus:  '',
      parseErrors:  [],

      // ── Profile actions ─────────────────────────────────────────────────────
      setNif:           (v) => set({ nif: v }),
      setHomeOfficePct: (v) => set({ homeOfficePct: v }),
      setQuarter:       (v) => set({ quarter: v }),
      setYear:          (v) => set({ year: v }),
      setTab:           (v) => set({ tab: v }),
      setParsing:       (v) => set({ parsing: v }),
      setParseStatus:   (v) => set({ parseStatus: v }),
      setParseErrors:   (v) => set({ parseErrors: v }),

      // ── Invoice actions ─────────────────────────────────────────────────────
      addInvoice: (inv) => set((s) => ({
        invoices: sortInvoices([...s.invoices, inv]),
      })),

      updateInvoice: (id, patch) => set((s) => ({
        invoices: s.invoices.map((inv) => inv.id === id ? { ...inv, ...patch } : inv),
      })),

      removeInvoice: (id) => set((s) => ({
        invoices: s.invoices.filter((i) => i.id !== id),
      })),

      setInvoices: (v) => set({ invoices: v }),

      // ── Expense actions ─────────────────────────────────────────────────────
      addExpense: (exp) => set((s) => ({
        expenses: [...s.expenses, exp],
      })),

      updateExpense: (id, patch) => set((s) => ({
        expenses: s.expenses.map((e) => e.id === id ? { ...e, ...patch } : e),
      })),

      removeExpense: (id) => set((s) => ({
        expenses: s.expenses.filter((e) => e.id !== id),
      })),

      setExpenses: (v) => set({ expenses: v }),

      // ── Prior quarter actions ───────────────────────────────────────────────
      setPriorIngresos:    (v) => set({ priorIngresos:    v }),
      setPriorGastos:      (v) => set({ priorGastos:      v }),
      setPriorPagos:       (v) => set({ priorPagos:       v }),
      setPriorRetenciones: (v) => set({ priorRetenciones: v }),
      setPrior303:         (v) => set({ prior303:         v }),

      // ── Save / Load profile ─────────────────────────────────────────────────
      saveProfile: () => {
        const { homeOfficePct, nif, expenses, priorIngresos, priorGastos, priorPagos, priorRetenciones } = get();
        const fixedExpenses = expenses.filter((e) => e.isFixed);
        const profile = { homeOfficePct, nif, fixedExpenses, priorIngresos, priorGastos, priorPagos, priorRetenciones };
        set({ savedProfile: profile });
      },

      loadProfile: () => {
        const { savedProfile } = get();
        if (!savedProfile) return;
        const currentExpenses = get().expenses.filter((e) => !e.isFixed);
        set({
          homeOfficePct:    savedProfile.homeOfficePct    ?? 20,
          nif:              savedProfile.nif              ?? '',
          priorIngresos:    savedProfile.priorIngresos    ?? 0,
          priorGastos:      savedProfile.priorGastos      ?? 0,
          priorPagos:       savedProfile.priorPagos       ?? 0,
          priorRetenciones: savedProfile.priorRetenciones ?? 0,
          expenses: [
            ...currentExpenses,
            ...(savedProfile.fixedExpenses ?? []).map((e) => ({ ...e, id: Date.now() + Math.random() })),
          ],
        });
      },

      // ── Bulk data operations ─────────────────────────────────────────────────
      clearAll: () => set({ invoices: [], expenses: [] }),
    }),
    {
      name: 'autonomo-tax-v1',
      // Only persist these keys
      partialize: (s) => ({
        nif:             s.nif,
        homeOfficePct:   s.homeOfficePct,
        quarter:         s.quarter,
        year:            s.year,
        invoices:        s.invoices,
        expenses:        s.expenses,
        priorIngresos:   s.priorIngresos,
        priorGastos:     s.priorGastos,
        priorPagos:      s.priorPagos,
        priorRetenciones:s.priorRetenciones,
        prior303:        s.prior303,
      }),
    }
  )
);

// ─── Sort helper ─────────────────────────────────────────────────────────────
function sortInvoices(arr) {
  return [...arr].sort((a, b) => {
    const na = parseInt(a.number?.replace(/\D/g, '') || '0');
    const nb = parseInt(b.number?.replace(/\D/g, '') || '0');
    return na - nb;
  });
}

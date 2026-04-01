// ─── Spanish NIF / NIE validation ───────────────────────────────────────────
// NIF:  8 digits + 1 letter (TRWAGMYFPDXBNJZSQVHLCKE)
// NIE:  X/Y/Z + 7 digits + 1 letter  (foreigners with X/Y/Z prefix)

const LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

export function validateNif(nif) {
  if (!nif || typeof nif !== 'string') return { valid: false, type: null };

  const clean = nif.trim().toUpperCase();
  if (!/^[A-Z0-9]$/.test(clean.slice(-1))) {
    return { valid: false, type: null }; // must end in letter
  }

  // NIE: X / Y / Z prefix
  const nieMatch = clean.match(/^([XYZ])(\d{7})([A-Z])$/);
  if (nieMatch) {
    const [, prefix, numStr, lastLetter] = nieMatch;
    const num = parseInt(prefix === 'Y' ? '1' + numStr : prefix === 'Z' ? '2' + numStr : numStr, 10);
    const expected = LETTERS[num % 23];
    return { valid: expected === lastLetter, type: 'NIE' };
  }

  // NIF: 8 digits + letter
  const nifMatch = clean.match(/^(\d{8})([A-Z])$/);
  if (nifMatch) {
    const [, numStr, lastLetter] = nifMatch;
    const num = parseInt(numStr, 10);
    const expected = LETTERS[num % 23];
    return { valid: expected === lastLetter, type: 'NIF' };
  }

  return { valid: false, type: null };
}

export function formatNif(nif) {
  if (!nif) return '';
  return nif.trim().toUpperCase().replace(/\s+/g, '');
}

export function nifStyle(valid, touched) {
  if (!touched) return {};
  return {
    borderColor: valid ? '#2E7D32' : '#C9392B',
    background:  valid ? '#F1F8E9' : '#FFF3F0',
  };
}

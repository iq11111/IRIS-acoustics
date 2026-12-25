</script><script>// One impedance sweep. REW format and sample:
// https://www.roomeqwizard.com/help/help_en-GB/html/dataimport.html
// A headerless ZMA table has no unit information. Interpret it as Hz, Ω, °.
function parseZ9(text) {
  function fail(message, line) {
    throw new Error((line ? 'Строка ' + line + '. ' : '') + message);
  }
  if (typeof text !== 'string' || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))
    fail('Нужен текстовый файл импеданса TXT, CSV или ZMA.');
  if (text.length > 32 * 1024 * 1024) fail('Слишком большой файл. Выберите один замер импеданса.');

  const expected = 'Нужны частота в Гц, модуль импеданса в Омах и, по возможности, фаза в градусах.';
  const wrongUnits = 'Это данные в дБ. Экспортируйте замер импеданса в Омах.';
  const marker = /^(?:[*#!%;']+|\/\/)\s*/;
  const numeric = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i;
  const rows = new Map();
  let line = 0, header = false, hasPhase = false, dc = false;

  function number(cell) {
    const token = cell.trim().replace(/^"([^"]*)"$/, '$1').trim()
      .replace(/(\d)[ \u00a0\u202f](?=\d{3}(?:[.,]|$))/g, '$1');
    if (!numeric.test(token)) fail('Проверьте число и разделители столбцов.', line);
    const n = Number(token.replace(',', '.'));
    if (!Number.isFinite(n)) fail('Слишком большое число.', line);
    return n;
  }
  function columns(row) {
    // Decimal commas are unambiguous with tabs, spaces and semicolons.
    // Quoted CSV numbers may themselves contain a decimal comma.
    if (row.includes(';')) return row.split(';');
    if (/,\s/.test(row)) {
      const spaced = row.split(/,\s+/);
      // Commas followed by whitespace can delimit decimal-comma values.
      // Also allow CSV with spaces after only some of the delimiters.
      if (spaced.length >= 3 || row.includes('"') ||
          (!hasPhase && spaced.every(s => numeric.test(s.trim())))) return spaced;
    }
    if (row.includes('\t')) return row.split('\t');
    if (/\s/.test(row) && !/"\s*,|,\s*"|,\s/.test(row)) {
      const spaced = row.split(/\s+/);
      if (!/\s,/.test(row) || spaced.every(s => numeric.test(s))) return spaced;
    }
    if (!row.includes('"')) return row.split(',');
    let start = 0, quoted = false;
    const cells = [];
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '"') quoted = !quoted;
      if (row[i] === ',' && !quoted) {
        cells.push(row.slice(start,i));
        start = i + 1;
      }
    }
    cells.push(row.slice(start));
    return cells;
  }

  function readHeading(row) {
    const h = row.replace(marker, '').replace(/["']/g, '').trim().toLowerCase();
    // Reject level data by the actual column units. Measurement settings
    // such as "sweep at -12 dBFS" are also present in impedance exports.
    const frequency = /^(?:freq(?:uency)?|f|k?hz)(?![a-z])|^(?:частота|част\.?|к?гц)(?![а-яё])/.test(h);
    if (/^spl\b|^замер ачх|^ачх(?![а-я])/.test(h) ||
        (frequency && /(?:spl|db|дб)/.test(h))) fail(wrongUnits, line);
    if (/^(?:impulse response|time\s*[(\[]|rt60\b|distortion data|ts parameters file)/.test(h))
      fail(expected, line);
    if (!frequency || /^freq(?:uency)?\s+(?:step|range|resolution|spacing)\b/.test(h)) return false;
    if (header || rows.size) fail('Выберите один замер импеданса на файл.', line);
    const z = h.search(/(?:\bz(?:mag)?\b|ohms?|ω|(?:^|[^а-я])ом(?:ы|ах)?(?![а-я])|impedance|импеданс|сопротивлен)/);
    const phase = h.search(/(?:phase|angle|фаз|град|deg|°)/);
    if (z < 0 || (phase >= 0 && phase < z) ||
        /[kmμ]hz|[км]гц|[kmμ]\s*(?:ohm|ω)|[км]\s*ом|radian|\brad\b|радиан|imaginary|\bimag\b/.test(h))
      fail(expected, line);
    header = true;
    hasPhase = phase >= 0;
    return true;
  }

  // Iterate without allocating one string per line for the entire sweep.
  for (const match of text.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
    if (!match[0]) break;
    if (++line > 250000) fail('В файле больше 250 000 строк. Сократите диапазон или разрешение экспорта.');
    let row = match[0].trim();
    if (!row) continue;
    if (row.length > 16384) fail('Слишком длинная строка. Нужна одна точка на строку.', line);
    row = row.replace(/\u2212/g, '-');
    if (!/^"?[+\-.,\d]/.test(row)) {
      if (readHeading(row) || marker.test(row)) continue;
      if (header || rows.size || /^(?:nan|inf(?:inity)?|null|n\/a)\b/i.test(row))
        fail('Повреждённая строка данных. ' + expected, line);
      continue; // Unmarked metadata at the start of some TXT files.
    }
    row = row.replace(/\s(?:[#*!%]|\/\/|;\s+[a-zа-яё]).*$/i, '').trimEnd()
      .replace(/(\d)[\u00a0\u202f](?=\d{3}[.,]\d)/g, '$1');
    const fields = columns(row);
    if (fields.length !== 2 && fields.length !== 3)
      fail('Нужно два или три столбца. При десятичной запятой разделите их табуляцией, пробелом или точкой с запятой.', line);
    const f = number(fields[0]), z = number(fields[1]);
    const phase = fields.length === 2 || /^(?:"")?$/.test(fields[2].trim()) ? null : number(fields[2]);
    // A leading DC bin cannot be drawn on a logarithmic frequency axis.
    if (f === 0 && z >= 0 && !rows.size && !dc) { dc = true; continue; }
    if (f <= 0 || z <= 0) fail('Частота и модуль импеданса должны быть больше нуля.', line);
    const old = rows.get(f);
    if (old && (old[1] !== z || (old[2] !== null && phase !== null && old[2] !== phase)))
      fail('На частоте ' + f + ' Гц разные значения. Проверьте, что в файле один замер.', line);
    if (!old || old[2] === null) rows.set(f, [f, z, phase]);
  }
  if (rows.size < 5) fail('Нужно не менее пяти разных положительных частот. ' + expected);
  return Array.from(rows.values()).sort((a,b) => a[0] - b[0]);
}

if (typeof module !== 'undefined' && module.exports) module.exports = parseZ9;

;
/* Free-air driver fit. f in Hz, Z in ohms, phase in degrees, L in mH.
 * REW simplified topology: https://www.roomeqwizard.com/help/help_en-GB/html/thielesmall.html
 * A single sweep cannot determine Vas or distinguish every sealed-box
 * response from a different driver in free air. The user must verify setup.
 */

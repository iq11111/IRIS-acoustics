// The project stores the driver's effective Qes/Qms. Keep the wizard inputs
// separately so an inferred third factor does not become an entered value on load.
const WizardQualityR8 = (() => {
 const keys = ['qts', 'qes', 'qms'];
 function candidate(key, values) {
  const {qts, qes, qms} = values;
  for (const field of keys)
   if (field !== key && !Number.isFinite(values[field])) return undefined;
  let result;
  if (key === 'qts' && qes > 0 && qms > 0) result = qes * qms / (qes + qms);
  if (key === 'qes' && qts > 0 && qms > qts) result = qts * qms / (qms - qts);
  if (key === 'qms' && qts > 0 && qes > qts) result = qts * qes / (qes - qts);
  return Number.isFinite(result) && result > 0 ? result : undefined;
 }
 // Keep readable estimated text separate from the accepted binary64 input.
 function display(value, english) {
  const text = String(Number(value.toPrecision(15)));
  return english ? text : text.replace('.', ',');
 }
 function record(get, calculated) {
  const inputs = {};
  for (const key of keys) {
   const value = get(key);
   if (value !== undefined) inputs[key] = {value, origin: calculated?.[key] ? 'calculated' : 'entered'};
  }
  return {version: 1, inputs};
 }
 function read(record, driver, within) {
  if (!record || record.version !== 1 || !record.inputs || Array.isArray(record.inputs))
   throw Error('Некорректные данные добротностей мастера / Invalid wizard Q inputs');
  const values = {}, calculated = {};
  for (const [key, field] of Object.entries(record.inputs)) {
   if (!keys.includes(key) || !field || !within(key, field.value) ||
       !['entered', 'calculated'].includes(field.origin))
    throw Error('Некорректное значение добротности мастера / Invalid wizard Q value');
   values[key] = field.value;
   if (field.origin === 'calculated') calculated[key] = true;
  }
  if (Object.keys(values).length < 2)
   throw Error('Требуются две добротности / Two Q inputs required');
  // Edits elsewhere in an older editor may have changed the driver since the
  // wizard ran. Effective values in the project always take precedence.
  for (const key of ['qes','qms'])
   if ((values[key] ?? candidate(key, values)) !== driver[key]) return null;
  return {values, calculated};
 }
 return {keys, candidate, display, record, read};
})();
if (typeof module === 'object' && module.exports) module.exports = WizardQualityR8;

// SPDX-License-Identifier: AGPL-3.0-only
// Compile-time boundary probes. Never executed by the browser or by node --test.
'use strict';
const bridge = require('./webster-contract.cjs');

/** @param {import('./webster-contract.cjs').Engine} engine
 *  @param {unknown} untrusted */
function probe(engine, untrusted) {
  /** @satisfies {import('./webster-contract.cjs').Input} */
  const d = {profile:'cone', inlet_m2:0.02, outlet_m2:0.08, length_m:0.78,
    rhoC_Pa_s_m:411.6, k_rad_m:1, alpha_Np_m:0};
  const ok = bridge.evaluate(engine,d);
  bridge.fromUnknown(engine,untrusted);
  bridge.evaluate(engine, {...d, profile:'exponential'});
  // @ts-expect-error External JSON must pass through the unknown-data boundary.
  bridge.evaluate(engine,untrusted);
  // @ts-expect-error Area in cm² cannot be silently appended.
  bridge.evaluate(engine,{...d, inlet_cm2:200});
  // @ts-expect-error Millimetres are not part of this schema.
  bridge.evaluate(engine,{...d, length_mm:780});
  // @ts-expect-error String units and decimal text are not SI scalars.
  bridge.evaluate(engine,{...d, outlet_m2:'800 cm2'});
  // @ts-expect-error No new flare type by implication.
  bridge.evaluate(engine,{...d, profile:'linear-area'});
  // @ts-expect-error Attenuation is explicit even when equal to zero.
  bridge.evaluate(engine,{profile:'cone', inlet_m2:.02, outlet_m2:.08, length_m:.78, rhoC_Pa_s_m:411.6, k_rad_m:1});
  // @ts-expect-error The caller must handle the diagnostic arm.
  ok.value.A;
  if (ok.ok) {
    const [re, im] = ok.value.B;
    Math.hypot(re, im);
    // @ts-expect-error [re, im] has no third component.
    ok.value.H[2];
    // @ts-expect-error Coordinates are read-only at the checked API.
    ok.value.A[0] = 1;
    // @ts-expect-error A phasor is not a scalar.
    Math.abs(ok.value.dD);
    // @ts-expect-error No diagnostic on the success arm.
    ok.error.code;
  } else {
    const reason = ok.error;
    if (reason.code === 'AREA_CONTRAST') {
      /** @type {'geometry'} */
      const path = reason.path;
      String(path);
      // @ts-expect-error A domain diagnostic has a specific path.
      reason.path = 'loss';
    }
    // @ts-expect-error An invalid sample has no transfer matrix.
    ok.value;
  }
}
module.exports = probe;

// SPDX-License-Identifier: AGPL-3.0-only
// Q1 | Checked consumer of one existing entry point, WebsterSI.matrix.
// No application imports this file. The engine used below is the real module,
// injected by the caller. Types don't grant trust to JSON or to a returned matrix.
'use strict';

/**
 * @typedef {'cone'|'exponential'} Profile
 * @typedef {Readonly<{
 *   profile:Profile, inlet_m2:number, outlet_m2:number, length_m:number,
 *   rhoC_Pa_s_m:number, k_rad_m:number, alpha_Np_m:number
 * }>} Input
 * @typedef {readonly [re:number, im:number]} Complex
 * @typedef {Readonly<{A:Complex, B:Complex, H:Complex, D:Complex, dD:Complex, dB:Complex}>} Matrix
 * @typedef {[profile:Profile, S0_m2:number, S1_m2:number, L_m:number,
 *            rhoC_Pa_s_m:number, k_rad_m:number, alpha_Np_m:number]} Args
 * @typedef {{matrix:(...args:Args)=>unknown}} Engine
 * @typedef {'S0'|'S1'|'length_m'|'rhoC'|'k'|'alpha'} NumericPath
 * @typedef {{code:'INVALID_NUMBER',path:NumericPath} |
 *           {code:'UNSUPPORTED_PROFILE',path:'profile'} |
 *           {code:'AREA_CONTRAST',path:'geometry'} |
 *           {code:'EXCESS_ATTENUATION',path:'loss'}} SolverError
 * @typedef {{code:'INPUT_SHAPE',path:'input'} | {code:'OUTPUT_SHAPE',path:'matrix'}} ContractError
 * @typedef {{ok:true,value:Matrix} | {ok:false,error:SolverError|ContractError}} Result
 */

// Data-only, no access through the prototype, no silent field dropping.
/** @param {unknown} x @param {readonly string[]} keys @returns {x is Record<string,unknown>} */
function record(x, keys) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
  const proto = Object.getPrototypeOf(x);
  if (proto !== null && proto !== Object.prototype) return false;
  return Reflect.ownKeys(x).length === keys.length && keys.every(k => {
    const desc = Object.getOwnPropertyDescriptor(x, k);
    return !!desc?.enumerable && Object.hasOwn(desc, 'value');
  });
}

/** @param {unknown} x @returns {x is number} */
function finite(x) { return typeof x === 'number' && Number.isFinite(x); }

/** @param {unknown} x @returns {x is Input} */
function input(x) {
  return record(x, ['profile','inlet_m2','outlet_m2','length_m','rhoC_Pa_s_m','k_rad_m','alpha_Np_m']) &&
    (x.profile === 'cone' || x.profile === 'exponential') &&
    finite(x.inlet_m2) && finite(x.outlet_m2) && finite(x.length_m) &&
    finite(x.rhoC_Pa_s_m) && finite(x.k_rad_m) && finite(x.alpha_Np_m);
}

/** @param {unknown} x @returns {x is Complex} */
function complex(x) {
  if (!Array.isArray(x) || x.length !== 2 || Reflect.ownKeys(x).length !== 3) return false;
  return ['0','1'].every(k => {
    const desc = Object.getOwnPropertyDescriptor(x, k);
    return !!desc?.enumerable && Object.hasOwn(desc,'value') && finite(desc.value);
  });
}

/** @param {unknown} x @returns {x is Matrix} */
function output(x) {
  return record(x, ['A','B','H','D','dD','dB']) && complex(x.A) && complex(x.B) &&
    complex(x.H) && complex(x.D) && complex(x.dD) && complex(x.dB);
}

/** @param {unknown} x @returns {SolverError} */
function diagnostic(x) {
  if (!(x instanceof RangeError) || !('code' in x) || !('path' in x)) throw x;
  switch (x.code) {
    case 'AREA_CONTRAST':
      if (x.path === 'geometry') return {code:x.code, path:x.path};
      break;
    case 'EXCESS_ATTENUATION':
      if (x.path === 'loss') return {code:x.code, path:x.path};
      break;
    case 'UNSUPPORTED_PROFILE':
      if (x.path === 'profile') return {code:x.code, path:x.path};
      break;
    case 'INVALID_NUMBER':
      switch (x.path) {
        case 'S0': case 'S1': case 'length_m': case 'rhoC': case 'k': case 'alpha':
          return {code:x.code, path:x.path};
      }
  }
  throw x;
}

/**
 * Strict named SI arguments for the existing positional API. Validate on
 * every entry (including JS callers). All physical bounds stay in the core.
 * @param {Engine} engine @param {Input} x @returns {Result}
 */
function evaluate(engine, x) {
  return fromUnknown(engine, x);
}

/** @param {Engine} engine @param {unknown} x @returns {Result} */
function fromUnknown(engine, x) {
  if (!input(x)) return {ok:false, error:{code:'INPUT_SHAPE',path:'input'}};
  let value;
  try {
    value = engine.matrix(x.profile, x.inlet_m2, x.outlet_m2, x.length_m,
                          x.rhoC_Pa_s_m, x.k_rad_m, x.alpha_Np_m);
  } catch (e) {
    return {ok:false, error:diagnostic(e)};
  }
  return output(value) ? {ok:true, value} : {ok:false, error:{code:'OUTPUT_SHAPE',path:'matrix'}};
}

module.exports = Object.freeze({evaluate, fromUnknown});

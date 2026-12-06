/* Structural validator for the JSON Schema keywords in the FORMANT patch contract. */
(function (root) {
  'use strict';
  const schema = root.FORMANT_PATCH_SCHEMA;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const own = Object.hasOwn;

  function matchesType(value, type) {
    if (type === 'null') return value === null;
    if (type === 'array') return Array.isArray(value);
    if (type === 'object') return object(value);
    if (type === 'integer') return Number.isInteger(value);
    if (type === 'number') return Number.isFinite(value);
    return typeof value === type;
  }

  function propertyPath(path, key) {
    if (/^[\w-]{1,80}$/.test(key)) return path + '.' + key;
    const label = key.length > 80 ? key.slice(0, 80) + '…' : key;
    return path + '[' + JSON.stringify(label) + ']';
  }

  function validate(value, spec, path, errors, limit) {
    if (errors.length >= limit || spec === true) return;
    const bad = message => {
      if (errors.length < limit) errors.push(path + ': ' + message);
    };
    if (spec === false) return bad('허용되지 않는 값입니다.');
    if (spec.type !== undefined) {
      const types = [].concat(spec.type);
      if (!types.some(type => matchesType(value, type))) {
        return bad('형식은 ' + types.join(' 또는 ') + '이어야 합니다.');
      }
    }
    if (own(spec, 'const') && value !== spec.const) bad('허용 값은 ' + JSON.stringify(spec.const) + '입니다.');
    if (spec.enum && !spec.enum.includes(value)) bad('허용된 값 중 하나를 사용하세요. (' + spec.enum.join(', ') + ')');

    if (typeof value === 'number') {
      if (!Number.isFinite(value)) bad('유한한 숫자가 필요합니다.');
      if (value < spec.minimum) bad(spec.minimum + ' 이상이어야 합니다.');
      if (value > spec.maximum) bad(spec.maximum + ' 이하여야 합니다.');
    }
    if (typeof value === 'string') {
      if (spec.minLength !== undefined || spec.maxLength !== undefined) {
        const length = [...value].length;
        if (length < spec.minLength) bad(spec.minLength + '자 이상이어야 합니다.');
        if (length > spec.maxLength) bad(spec.maxLength + '자 이하여야 합니다.');
      }
      if (spec.pattern && !new RegExp(spec.pattern, 'u').test(value)) bad('올바른 식별자를 입력하세요.');
    }
    if (Array.isArray(value)) {
      if (value.length > spec.maxItems) return bad('최대 ' + spec.maxItems + '개까지 허용됩니다.');
      if (spec.items !== undefined) {
        for (let i = 0; i < value.length && errors.length < limit; i++) {
          validate(value[i], spec.items, path + '[' + i + ']', errors, limit);
        }
      }
    } else if (object(value)) {
      for (const key of spec.required || []) {
        if (!own(value, key) && errors.length < limit) {
          errors.push(propertyPath(path, key) + ': 필수 항목입니다.');
        }
      }
      const properties = spec.properties || {};
      for (const key of Object.keys(value)) {
        if (errors.length >= limit) break;
        const child = own(properties, key) ? properties[key] : spec.additionalProperties;
        if (child !== undefined) validate(value[key], child, propertyPath(path, key), errors, limit);
      }
    }
    for (const child of spec.allOf || []) validate(value, child, path, errors, limit);
    if (spec.if !== undefined && errors.length < limit) {
      const mismatch = [];
      validate(value, spec.if, path, mismatch, 1);
      const branch = mismatch.length ? spec.else : spec.then;
      if (branch !== undefined) validate(value, branch, path, errors, limit);
    }
  }

  function errors(patch) {
    if (!schema) return ['패치 스키마 파일을 불러오지 못했습니다.'];
    const result = [];
    validate(patch, schema, '$', result, 20);
    return result;
  }

  root.FormantPatchSchema = Object.freeze({ errors });
})(typeof window !== 'undefined' ? window : globalThis);

(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  function _getStore() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      return localStorage;
    } catch (_err) {
      return null;
    }
  }

  function getItem(key) {
    const store = _getStore();
    if (!store) return null;
    try {
      const value = store.getItem(key);
      return value === undefined ? null : value;
    } catch (_err) {
      return null;
    }
  }

  function setItem(key, value) {
    const store = _getStore();
    if (!store) return false;
    try {
      store.setItem(key, String(value));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function removeItem(key) {
    const store = _getStore();
    if (!store) return false;
    try {
      store.removeItem(key);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function getJSON(key, fallback) {
    const raw = getItem(key);
    if (raw === null || raw === '') return fallback;
    try {
      return JSON.parse(raw);
    } catch (_err) {
      return fallback;
    }
  }

  function setJSON(key, value) {
    try {
      const serialized = JSON.stringify(value);
      if (serialized === undefined) return false;
      return setItem(key, serialized);
    } catch (_err) {
      return false;
    }
  }

  function once(key, fn) {
    if (getItem(key)) return false;
    setItem(key, '1');
    if (typeof fn === 'function') fn();
    return true;
  }

  HB.Storage = {
    getItem,
    setItem,
    removeItem,
    getJSON,
    setJSON,
    once
  };
})(typeof window !== 'undefined' ? window : globalThis);

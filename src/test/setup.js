const { TextDecoder, TextEncoder } = require('node:util');
require('@testing-library/jest-dom');

Object.defineProperty(globalThis, 'TextEncoder', { value: TextEncoder, configurable: true });
Object.defineProperty(globalThis, 'TextDecoder', { value: TextDecoder, configurable: true });

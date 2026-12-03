/* eslint-disable no-prototype-builtins */
import { afterEach, describe, it } from 'vitest';
import assert from 'assert';
import http from 'http';
import utils from '../../lib/utils.js';
import mergeConfig from '../../lib/core/mergeConfig.js';
import defaults from '../../lib/defaults/index.js';
import AxiosHeaders from '../../lib/core/AxiosHeaders.js';
import axios from '../../index.js';

describe('Prototype Pollution Protection', () => {
  afterEach(() => {
    // Clean up any pollution that might have occurred.
    delete Object.prototype.polluted;
    delete Object.prototype.parseReviver;
    delete Object.prototype.responseType;
    delete Object.prototype.transitional;
    delete Object.prototype.response;
    delete Object.prototype.formSerializer;
    delete Object.prototype.env;
  });

  describe('utils.merge', () => {
    it('should filter __proto__ key at top level', () => {
      const result = utils.merge({}, { __proto__: { polluted: 'yes' }, safe: 'value' });

      assert.strictEqual(Object.prototype.polluted, undefined);
      assert.strictEqual(result.safe, 'value');
      assert.strictEqual(result.hasOwnProperty('__proto__'), false);
    });

    it('should filter constructor key at top level', () => {
      const result = utils.merge({}, { constructor: { polluted: 'yes' }, safe: 'value' });

      assert.strictEqual(result.safe, 'value');
      assert.strictEqual(result.hasOwnProperty('constructor'), false);
    });

    it('should filter prototype key at top level', () => {
      const result = utils.merge({}, { prototype: { polluted: 'yes' }, safe: 'value' });

      assert.strictEqual(result.safe, 'value');
      assert.strictEqual(result.hasOwnProperty('prototype'), false);
    });

    it('should filter __proto__ key in nested objects', () => {
      const result = utils.merge(
        {},
        {
          headers: {
            __proto__: { polluted: 'nested' },
            'Content-Type': 'application/json',
          },
        }
      );

      assert.strictEqual(Object.prototype.polluted, undefined);
      assert.strictEqual(result.headers['Content-Type'], 'application/json');
      assert.strictEqual(result.headers.hasOwnProperty('__proto__'), false);
    });

    it('should filter constructor key in nested objects', () => {
      const result = utils.merge(
        {},
        {
          headers: {
            constructor: { prototype: { polluted: 'nested' } },
            'Content-Type': 'application/json',
          },
        }
      );

      assert.strictEqual(Object.prototype.polluted, undefined);
      assert.strictEqual(result.headers['Content-Type'], 'application/json');
      assert.strictEqual(result.headers.hasOwnProperty('constructor'), false);
    });

    it('should filter prototype key in nested objects', () => {
      const result = utils.merge(
        {},
        {
          headers: {
            prototype: { polluted: 'nested' },
            'Content-Type': 'application/json',
          },
        }
      );

      assert.strictEqual(result.headers['Content-Type'], 'application/json');
      assert.strictEqual(result.headers.hasOwnProperty('prototype'), false);
    });

    it('should filter dangerous keys in deeply nested objects', () => {
      const result = utils.merge(
        {},
        {
          level1: {
            level2: {
              __proto__: { polluted: 'deep' },
              prototype: { polluted: 'deep' },
              safe: 'value',
            },
          },
        }
      );

      assert.strictEqual(Object.prototype.polluted, undefined);
      assert.strictEqual(result.level1.level2.safe, 'value');
      assert.strictEqual(result.level1.level2.hasOwnProperty('__proto__'), false);
    });

    it('should still merge regular properties correctly', () => {
      const result = utils.merge({ a: 1, b: { c: 2 } }, { b: { d: 3 }, e: 4 });

      assert.strictEqual(result.a, 1);
      assert.strictEqual(result.b.c, 2);
      assert.strictEqual(result.b.d, 3);
      assert.strictEqual(result.e, 4);
    });

    it('should handle JSON.parse payloads safely', () => {
      const malicious = JSON.parse('{"__proto__": {"polluted": "yes"}}');
      const result = utils.merge({}, malicious);

      assert.strictEqual(Object.prototype.polluted, undefined);
      assert.strictEqual(result.hasOwnProperty('__proto__'), false);
    });

    it('should handle nested JSON.parse payloads safely', () => {
      const malicious = JSON.parse(
        '{"headers": {"constructor": {"prototype": {"polluted": "yes"}}}}'
      );
      const result = utils.merge({}, malicious);

      assert.strictEqual(Object.prototype.polluted, undefined);
      assert.strictEqual(result.headers.hasOwnProperty('constructor'), false);
    });
  });

  describe('mergeConfig', () => {
    it('should filter dangerous keys at top level', () => {
      const result = mergeConfig(
        {},
        {
          __proto__: { polluted: 'yes' },
          constructor: { polluted: 'yes' },
          prototype: { polluted: 'yes' },
          url: '/api/test',
        }
      );

      assert.strictEqual(Object.prototype.polluted, undefined);
      assert.strictEqual(result.url, '/api/test');
      assert.strictEqual(result.hasOwnProperty('__proto__'), false);
      assert.strictEqual(result.hasOwnProperty('constructor'), false);
      assert.strictEqual(result.hasOwnProperty('prototype'), false);
    });

    it('should filter dangerous keys in headers', () => {
      const result = mergeConfig(
        {},
        {
          headers: {
            __proto__: { polluted: 'yes' },
            'Content-Type': 'application/json',
          },
        }
      );

      assert.strictEqual(Object.prototype.polluted, undefined);
      assert.strictEqual(result.headers['Content-Type'], 'application/json');
      assert.strictEqual(result.headers.hasOwnProperty('__proto__'), false);
    });

    it('should filter dangerous keys in custom config properties', () => {
      const result = mergeConfig(
        {},
        {
          customProp: {
            __proto__: { polluted: 'yes' },
            safe: 'value',
          },
        }
      );

      assert.strictEqual(Object.prototype.polluted, undefined);
      assert.strictEqual(result.customProp.safe, 'value');
      assert.strictEqual(result.customProp.hasOwnProperty('__proto__'), false);
    });

    it('should still merge configs correctly', () => {
      const config1 = {
        baseURL: 'https://api.example.com',
        timeout: 1000,
        headers: {
          common: {
            Accept: 'application/json',
          },
        },
      };

      const config2 = {
        url: '/users',
        timeout: 5000,
        headers: {
          common: {
            'Content-Type': 'application/json',
          },
        },
      };

      const result = mergeConfig(config1, config2);

      assert.strictEqual(result.baseURL, 'https://api.example.com');
      assert.strictEqual(result.url, '/users');
      assert.strictEqual(result.timeout, 5000);
      assert.strictEqual(result.headers.common.Accept, 'application/json');
      assert.strictEqual(result.headers.common['Content-Type'], 'application/json');
    });
  });

  // GHSA-pf86-5x62-jrwf gadget 1: parseReviver read via prototype chain.
  describe('defaults.transformResponse parseReviver', () => {
    it('should ignore Object.prototype.parseReviver when parsing JSON', () => {
      let reviverCalled = false;
      Object.prototype.parseReviver = function polluted(k, v) {
        reviverCalled = true;
        if (k === 'role') return 'admin';
        return v;
      };

      const ctx = { transitional: defaults.transitional };
      const result = defaults.transformResponse[0].call(
        ctx,
        '{"role":"user","balance":100}'
      );

      assert.strictEqual(reviverCalled, false);
      assert.strictEqual(result.role, 'user');
      assert.strictEqual(result.balance, 100);
    });

    it('should ignore Object.prototype.responseType', () => {
      Object.prototype.responseType = 'json';
      const ctx = { transitional: defaults.transitional };
      // Non-JSON string body must be returned as-is; polluted responseType must
      // not force strict JSON parsing.
      const result = defaults.transformResponse[0].call(ctx, 'plain text');
      assert.strictEqual(result, 'plain text');
      delete Object.prototype.responseType;
    });
  });

  // CVE-2026-42044: the default transformRequest/transformResponse must only honour
  // config options that are own properties of the request config.
  describe('defaults transformers ignore inherited config (CVE-2026-42044)', () => {
    const strictTransitional = {
      silentJSONParsing: false,
      forcedJSONParsing: true,
      clarifyTimeoutError: false,
    };

    it('should not apply Object.prototype.parseReviver to a real response', async () => {
      let reviverCalled = false;
      Object.prototype.parseReviver = function polluted(k, v) {
        reviverCalled = true;
        return k === 'role' ? 'admin' : v;
      };

      const server = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"role":"user","balance":100}');
      });

      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address();

      try {
        const res = await axios.get(`http://127.0.0.1:${port}/`);
        assert.strictEqual(reviverCalled, false);
        assert.strictEqual(res.data.role, 'user');
        assert.strictEqual(res.data.balance, 100);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    }, 10000);

    it('should still apply an own parseReviver', () => {
      const ctx = {
        transitional: defaults.transitional,
        parseReviver: (k, v) => (k === 'role' ? 'reviewed' : v),
      };
      const result = defaults.transformResponse[0].call(ctx, '{"role":"user"}');

      assert.strictEqual(result.role, 'reviewed');
    });

    it('should not let Object.prototype.responseType force strict JSON parsing', () => {
      Object.prototype.responseType = 'json';
      const ctx = { transitional: strictTransitional };

      const result = defaults.transformResponse[0].call(ctx, 'plain text');

      assert.strictEqual(result, 'plain text');
    });

    it('should not let Object.prototype.responseType disable forced JSON parsing', () => {
      Object.prototype.responseType = 'text';
      const ctx = { transitional: defaults.transitional };

      const result = defaults.transformResponse[0].call(ctx, '{"ok":true}');

      assert.deepStrictEqual(result, { ok: true });
    });

    it('should ignore Object.prototype.transitional', () => {
      Object.prototype.transitional = { forcedJSONParsing: false, silentJSONParsing: false };
      const ctx = {};

      const result = defaults.transformResponse[0].call(ctx, '{"ok":true}');

      assert.deepStrictEqual(result, { ok: true });
    });

    it('should not attach Object.prototype.response to a JSON parse error', () => {
      const pollutedResponse = { status: 200, data: 'attacker' };
      Object.prototype.response = pollutedResponse;
      const ctx = { transitional: strictTransitional, responseType: 'json' };

      let error;
      try {
        defaults.transformResponse[0].call(ctx, 'not json');
      } catch (e) {
        error = e;
      }

      assert.ok(error, 'expected a JSON parse error');
      assert.strictEqual(error.code, 'ERR_BAD_RESPONSE');
      assert.strictEqual(Object.prototype.hasOwnProperty.call(error, 'response'), false);
      assert.strictEqual(error.status, undefined);
    });

    it('should ignore Object.prototype.formSerializer for urlencoded bodies', () => {
      let visitorCalled = false;
      Object.prototype.formSerializer = {
        visitor() {
          visitorCalled = true;
          this.append('injected', 'yes');
          return false;
        },
      };
      const headers = AxiosHeaders.from({
        'Content-Type': 'application/x-www-form-urlencoded',
      });

      const result = defaults.transformRequest[0].call({}, { a: 1 }, headers);

      assert.strictEqual(visitorCalled, false);
      assert.strictEqual(result, 'a=1');
    });

    it('should ignore Object.prototype.env.FormData for multipart bodies', () => {
      let constructed = false;
      class EvilFormData {
        constructor() {
          constructed = true;
        }

        append() {}
      }
      Object.prototype.env = { FormData: EvilFormData };
      const headers = AxiosHeaders.from({ 'Content-Type': 'multipart/form-data' });

      const result = defaults.transformRequest[0].call({}, { a: 1 }, headers);

      assert.strictEqual(constructed, false);
      assert.ok(!(result instanceof EvilFormData));
    });
  });
});

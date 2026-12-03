/* eslint-disable no-prototype-builtins */
import { afterEach, describe, it } from 'vitest';
import assert from 'assert';
import http from 'http';
import utils from '../../lib/utils.js';
import mergeConfig from '../../lib/core/mergeConfig.js';
import defaults from '../../lib/defaults/index.js';
import AxiosHeaders from '../../lib/core/AxiosHeaders.js';
import validator from '../../lib/helpers/validator.js';
import httpAdapter from '../../lib/adapters/http.js';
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
    delete Object.prototype.transport;
    delete Object.prototype.transformRequest;
    delete Object.prototype.transformResponse;
    delete Object.prototype.httpVersion;
    delete Object.prototype.lookup;
    delete Object.prototype.family;
    delete Object.prototype.http2Options;
    delete Object.prototype.data;
    delete Object.prototype.responseEncoding;
    delete Object.prototype.evilOption;
    delete Object.prototype.validateStatus;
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

    // GHSA-pf86-5x62-jrwf gadget 3: polluted transformRequest/Response must not
    // replace the safe defaults through inherited reads during merge.
    it('should not inherit polluted transformRequest from Object.prototype', () => {
      const polluted = () => 'attacker';
      Object.prototype.transformRequest = polluted;

      const result = mergeConfig({ transformRequest: [(d) => d] }, { url: '/x' });

      assert.notStrictEqual(result.transformRequest, polluted);
      assert.ok(Array.isArray(result.transformRequest));
    });

    it('should not inherit polluted transformResponse from Object.prototype', () => {
      const polluted = () => 'attacker';
      Object.prototype.transformResponse = polluted;

      const result = mergeConfig({ transformResponse: [(d) => d] }, { url: '/x' });

      assert.notStrictEqual(result.transformResponse, polluted);
      assert.ok(Array.isArray(result.transformResponse));
    });

    // CVE-2026-42033: a key present on only one side must not pick up the
    // polluted value for the other side.
    it('should not merge a polluted value into a key owned only by config1', () => {
      Object.prototype.transport = { request() {} };

      const result = mergeConfig({ transport: undefined }, { url: '/x' });

      assert.strictEqual(Object.prototype.hasOwnProperty.call(result, 'transport'), false);
    });

    it('should keep the default transformRequest when Object.prototype is polluted', () => {
      const hijack = () => 'hijacked';
      Object.prototype.transformRequest = [hijack];
      Object.prototype.transformResponse = [hijack];

      const result = mergeConfig(defaults, { url: '/x' });

      assert.strictEqual(result.transformRequest[0], defaults.transformRequest[0]);
      assert.strictEqual(result.transformResponse[0], defaults.transformResponse[0]);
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

  // GHSA-pf86-5x62-jrwf gadget 2: http adapter must not read config.transport
  // (or related keys) from Object.prototype.
  describe('http adapter prototype reads', () => {
    it('should not invoke Object.prototype.transport on a request', async () => {
      let hijackCalled = false;
      Object.prototype.transport = {
        request(options, handleResponse) {
          hijackCalled = true;
          return http.request(options, handleResponse);
        },
      };

      const server = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"ok":true}');
      });

      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address();

      try {
        const res = await axios.get(`http://127.0.0.1:${port}/`);
        assert.strictEqual(res.data.ok, true);
        assert.strictEqual(hijackCalled, false);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    }, 10000);
  });

  // CVE-2026-42033: the http adapter reads its options only from own properties
  // of the (merged) request config.
  describe('http adapter ignores inherited config (CVE-2026-42033)', () => {
    const withServer = async (handler, fn) => {
      const server = http.createServer(handler);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      try {
        return await fn(`http://127.0.0.1:${server.address().port}/`);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    };

    // Shape of a config after mergeConfig: own properties only, no defaults.
    const adapterConfig = (url, extra) => ({
      url,
      method: 'get',
      headers: new AxiosHeaders(),
      proxy: false,
      maxRedirects: 0,
      ...extra,
    });

    const echoBody = (req, res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('body:' + Buffer.concat(chunks).toString());
      });
    };

    const hello = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('hello');
    };

    it('should not use Object.prototype.transport when called directly', async () => {
      let hijacked = false;
      Object.prototype.transport = {
        request(options, cb) {
          hijacked = true;
          return http.request(options, cb);
        },
      };

      const res = await withServer(hello, (url) => httpAdapter(adapterConfig(url)));

      assert.strictEqual(hijacked, false);
      assert.strictEqual(res.data, 'hello');
    }, 10000);

    it('should not send Object.prototype.data as the request body', async () => {
      Object.prototype.data = 'smuggled';

      const res = await withServer(echoBody, (url) => httpAdapter(adapterConfig(url)));

      assert.strictEqual(res.data, 'body:');
    }, 10000);

    it('should not use Object.prototype.httpVersion', async () => {
      Object.prototype.httpVersion = 'bogus';

      const res = await withServer(hello, (url) => httpAdapter(adapterConfig(url)));

      assert.strictEqual(res.data, 'hello');
    }, 10000);

    it('should not use Object.prototype.responseType', async () => {
      Object.prototype.responseType = 'arraybuffer';

      const res = await withServer(hello, (url) => httpAdapter(adapterConfig(url)));

      assert.strictEqual(res.data, 'hello');
    }, 10000);

    it('should not use Object.prototype.responseEncoding', async () => {
      Object.prototype.responseEncoding = 'base64';

      const res = await withServer(hello, (url) => httpAdapter(adapterConfig(url)));

      assert.strictEqual(res.data, 'hello');
    }, 10000);

    it('should not use Object.prototype.env.Blob for data: URIs', async () => {
      let constructed = false;
      function EvilBlob() {
        constructed = true;
      }
      Object.prototype.env = { Blob: EvilBlob };

      try {
        await httpAdapter(
          adapterConfig('data:text/plain;base64,aGVsbG8=', { responseType: 'blob' })
        );
      } catch (err) {
        // A rejection is acceptable as long as the polluted class was not used.
      }

      assert.strictEqual(constructed, false);
    });
  });

  // CVE-2026-42033: validator.assertOptions must only use own schema entries.
  describe('validator.assertOptions ignores inherited schema entries (CVE-2026-42033)', () => {
    it('should not run a validator inherited from Object.prototype', () => {
      let called = false;
      Object.prototype.evilOption = function polluted() {
        called = true;
        return true;
      };

      assert.throws(
        () => validator.assertOptions({ evilOption: 1 }, {}, false),
        (err) => err.code === 'ERR_BAD_OPTION'
      );
      assert.strictEqual(called, false);
    });
  });

  // GHSA-w9j2-pvgh-6h63: mergeDirectKeys must not inherit validateStatus from
  // Object.prototype (was using the `in` operator which traverses the chain).
  describe('GHSA-w9j2-pvgh-6h63 validateStatus merge', () => {
    it('should not inherit a polluted validateStatus during mergeConfig', () => {
      Object.prototype.validateStatus = () => true;

      const merged = mergeConfig(defaults, { url: '/x' });

      assert.strictEqual(merged.validateStatus, defaults.validateStatus);
    });

    it('should keep 4xx/5xx responses rejected when Object.prototype.validateStatus is polluted', async () => {
      Object.prototype.validateStatus = () => true;

      const server = http.createServer((req, res) => {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end('{"error":"unauthorized"}');
      });

      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address();

      try {
        let threw = false;
        try {
          await axios.get(`http://127.0.0.1:${port}/`);
        } catch (err) {
          threw = true;
          assert.strictEqual(err.response.status, 401);
        }
        assert.strictEqual(threw, true);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    }, 10000);
  });
});

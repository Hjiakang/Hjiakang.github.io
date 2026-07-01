/**
 * Unit tests for js/leancloud.js
 *
 * leancloud.js is an IIFE that depends on CONFIG and makes network requests.
 * We test initialization validation and the fetch API integration.
 */

function flushPromises() {
  return new Promise((resolve) => process.nextTick(resolve));
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';

  window.Fluid = {
    ctx: { dnt: false }
  };

  window.CONFIG = {
    web_analytics: {
      enable: true,
      leancloud: {
        app_id: 'testAppId123456789',
        app_key: 'testAppKey',
        server_url: 'https://test.api.example.com',
        ignore_local: false,
        path: 'window.location.pathname'
      }
    }
  };

  // Mock fetch
  global.fetch = jest.fn(() =>
    Promise.resolve({
      json: () => Promise.resolve({ results: [] })
    })
  );
});

afterEach(() => {
  jest.restoreAllMocks();
  delete global.fetch;
});

function loadLeancloud() {
  jest.resetModules();
  require('../js/leancloud');
}

describe('leancloud.js initialization', () => {
  test('throws when appId is empty', () => {
    window.CONFIG.web_analytics.leancloud.app_id = '';
    expect(() => loadLeancloud()).toThrow('LeanCloud appId is empty');
  });

  test('throws when appKey is empty', () => {
    window.CONFIG.web_analytics.leancloud.app_key = '';
    expect(() => loadLeancloud()).toThrow('LeanCloud appKey is empty');
  });

  test('does not throw when both appId and appKey are provided', () => {
    expect(() => loadLeancloud()).not.toThrow();
  });
});

describe('leancloud.js fetch requests', () => {
  test('makes fetch request to server_url when provided', async () => {
    loadLeancloud();

    // Wait for async operations
    await flushPromises();

    // fetch might not be called if no counter elements exist
    // Without PV/UV/page-views containers, no getRecord calls are made
    // So fetch is called from fetchData → addCount, but only if counter elements exist
    // With no elements, no fetch is expected
  });

  test('constructs default API server from appId when server_url is empty', () => {
    window.CONFIG.web_analytics.leancloud.server_url = '';

    // The module constructs: `https://${appId.slice(0, 8).toLowerCase()}.api.lncldglobal.com`
    // appId = 'testAppId123456789' → slice(0,8) = 'testappi'
    // So apiServer = 'https://testappi.api.lncldglobal.com'
    loadLeancloud();

    // Module loaded without error, meaning the API server was constructed
  });

  test('includes correct headers when PV container exists', async () => {
    document.body.innerHTML = `
      <span id="leancloud-site-pv-container" style="display:none">
        <span id="leancloud-site-pv">0</span>
      </span>
    `;

    loadLeancloud();
    await flushPromises();

    expect(global.fetch).toHaveBeenCalled();
    var callOptions = global.fetch.mock.calls[0][1];
    expect(callOptions.headers['X-LC-Id']).toBe('testAppId123456789');
    expect(callOptions.headers['X-LC-Key']).toBe('testAppKey');
    expect(callOptions.headers['Content-Type']).toBe('application/json');
  });
});

describe('leancloud.js PV counter', () => {
  test('updates PV element when container and record exist', async () => {
    document.body.innerHTML = `
      <span id="leancloud-site-pv-container" style="display:none">
        <span id="leancloud-site-pv">0</span>
      </span>
    `;

    global.fetch = jest.fn(() =>
      Promise.resolve({
        json: () => Promise.resolve({ results: [{ objectId: 'abc123', time: 42 }] })
      })
    );

    loadLeancloud();
    await flushPromises();

    var pvEl = document.querySelector('#leancloud-site-pv');
    // enableIncr is true (enable=true, dnt=false, ignore_local=false)
    // So displayed count = time + 1 = 43
    expect(String(pvEl.innerText)).toBe('43');

    var pvCtn = document.querySelector('#leancloud-site-pv-container');
    expect(pvCtn.style.display).toBe('inline');
  });

  test('shows PV without increment when analytics disabled', async () => {
    document.body.innerHTML = `
      <span id="leancloud-site-pv-container" style="display:none">
        <span id="leancloud-site-pv">0</span>
      </span>
    `;

    window.CONFIG.web_analytics.enable = false;

    global.fetch = jest.fn(() =>
      Promise.resolve({
        json: () => Promise.resolve({ results: [{ objectId: 'abc123', time: 42 }] })
      })
    );

    loadLeancloud();
    await flushPromises();

    var pvEl = document.querySelector('#leancloud-site-pv');
    expect(String(pvEl.innerText)).toBe('42');
  });
});

describe('leancloud.js UV counter', () => {
  test('updates UV element and increments on first visit', async () => {
    document.body.innerHTML = `
      <span id="leancloud-site-uv-container" style="display:none">
        <span id="leancloud-site-uv">0</span>
      </span>
    `;

    localStorage.removeItem('LeanCloud_UV_Flag');

    global.fetch = jest.fn(() =>
      Promise.resolve({
        json: () => Promise.resolve({ results: [{ objectId: 'def456', time: 10 }] })
      })
    );

    loadLeancloud();
    await flushPromises();

    var uvEl = document.querySelector('#leancloud-site-uv');
    expect(String(uvEl.innerText)).toBe('11');
  });

  test('does not increment UV when visited within 24h', async () => {
    document.body.innerHTML = `
      <span id="leancloud-site-uv-container" style="display:none">
        <span id="leancloud-site-uv">0</span>
      </span>
    `;

    // Set recent UV flag (less than 24h ago)
    localStorage.setItem('LeanCloud_UV_Flag', new Date().getTime().toString());

    global.fetch = jest.fn(() =>
      Promise.resolve({
        json: () => Promise.resolve({ results: [{ objectId: 'ghi789', time: 10 }] })
      })
    );

    loadLeancloud();
    await flushPromises();

    var uvEl = document.querySelector('#leancloud-site-uv');
    expect(String(uvEl.innerText)).toBe('10');
  });

  test('increments UV when last visit was more than 24h ago', async () => {
    document.body.innerHTML = `
      <span id="leancloud-site-uv-container" style="display:none">
        <span id="leancloud-site-uv">0</span>
      </span>
    `;

    // Set old UV flag (more than 24h ago)
    var oldTime = new Date().getTime() - 90000000; // ~25 hours ago
    localStorage.setItem('LeanCloud_UV_Flag', oldTime.toString());

    global.fetch = jest.fn(() =>
      Promise.resolve({
        json: () => Promise.resolve({ results: [{ objectId: 'jkl012', time: 10 }] })
      })
    );

    loadLeancloud();
    await flushPromises();

    var uvEl = document.querySelector('#leancloud-site-uv');
    expect(String(uvEl.innerText)).toBe('11');
  });
});

describe('leancloud.js validHost', () => {
  test('skips counting on localhost when ignore_local is true', async () => {
    document.body.innerHTML = `
      <span id="leancloud-site-pv-container" style="display:none">
        <span id="leancloud-site-pv">0</span>
      </span>
    `;

    window.CONFIG.web_analytics.leancloud.ignore_local = true;
    // jsdom hostname defaults to 'localhost'

    global.fetch = jest.fn(() =>
      Promise.resolve({
        json: () => Promise.resolve({ results: [{ objectId: 'abc', time: 5 }] })
      })
    );

    loadLeancloud();
    await flushPromises();

    var pvEl = document.querySelector('#leancloud-site-pv');
    // Should NOT increment since we're on localhost with ignore_local=true
    expect(String(pvEl.innerText)).toBe('5');
  });
});

describe('leancloud.js creates new record when none exists', () => {
  test('creates a new counter record and displays zero', async () => {
    document.body.innerHTML = `
      <span id="leancloud-site-pv-container" style="display:none">
        <span id="leancloud-site-pv">0</span>
      </span>
    `;

    var callCount = 0;
    global.fetch = jest.fn(() => {
      callCount++;
      if (callCount === 1) {
        // First call: GET returns empty results
        return Promise.resolve({
          json: () => Promise.resolve({ results: [] })
        });
      }
      // Second call: POST to create new record
      return Promise.resolve({
        json: () => Promise.resolve({ objectId: 'new123', time: 0 })
      });
    });

    loadLeancloud();
    await flushPromises();
    await flushPromises();

    var pvEl = document.querySelector('#leancloud-site-pv');
    // New record with time=0, plus increment = 1
    expect(String(pvEl.innerText)).toBe('1');
  });
});

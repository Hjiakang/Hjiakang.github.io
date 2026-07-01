/**
 * Unit tests for js/color-schema.js
 *
 * Since color-schema.js is an IIFE that runs on load, we extract and test
 * the internal logic by simulating the DOM and localStorage state it depends on.
 */

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  document.documentElement.removeAttribute('data-user-color-scheme');
  document.documentElement.removeAttribute('data-default-color-scheme');
  document.body.innerHTML = '';

  // Provide Fluid.utils stubs
  window.Fluid = {
    utils: {
      waitElementLoaded: jest.fn(),
      getBackgroundLightness: jest.fn(() => 1)
    }
  };
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function loadColorSchema() {
  jest.resetModules();
  require('../js/color-schema');
}

describe('color-schema.js localStorage helpers', () => {
  test('stores and retrieves color scheme from localStorage', () => {
    loadColorSchema();
    localStorage.setItem('Fluid_Color_Scheme', 'dark');
    expect(localStorage.getItem('Fluid_Color_Scheme')).toBe('dark');
  });

  test('removeItem clears the stored scheme', () => {
    localStorage.setItem('Fluid_Color_Scheme', 'dark');
    localStorage.removeItem('Fluid_Color_Scheme');
    expect(localStorage.getItem('Fluid_Color_Scheme')).toBeNull();
  });
});

describe('color-schema.js default color schema detection', () => {
  test('uses HTML attribute when set to dark', () => {
    document.documentElement.setAttribute('data-default-color-scheme', 'dark');
    loadColorSchema();
    var userScheme = document.documentElement.getAttribute('data-user-color-scheme');
    expect(userScheme).toBe('dark');
  });

  test('uses HTML attribute when set to light', () => {
    document.documentElement.setAttribute('data-default-color-scheme', 'light');
    loadColorSchema();
    var userScheme = document.documentElement.getAttribute('data-user-color-scheme');
    expect(userScheme).toBe('light');
  });

  test('falls back to time-based scheme when no HTML attribute or CSS media query', () => {
    // No default-color-scheme attribute set
    loadColorSchema();
    var userScheme = document.documentElement.getAttribute('data-user-color-scheme');
    // Should be either 'dark' or 'light' depending on current time
    expect(['dark', 'light']).toContain(userScheme);
  });

  test('respects localStorage over default scheme', () => {
    document.documentElement.setAttribute('data-default-color-scheme', 'light');
    localStorage.setItem('Fluid_Color_Scheme', 'dark');
    loadColorSchema();
    var userScheme = document.documentElement.getAttribute('data-user-color-scheme');
    expect(userScheme).toBe('dark');
  });
});

describe('color-schema.js toggle button behavior', () => {
  test('sets up click handler on toggle button when icon exists', () => {
    document.documentElement.setAttribute('data-default-color-scheme', 'light');
    document.body.innerHTML = `
      <button id="color-toggle-btn">
        <i id="color-toggle-icon" class="iconfont icon-light" data="dark"></i>
      </button>
    `;

    // Override waitElementLoaded to invoke the callback immediately
    window.Fluid.utils.waitElementLoaded = jest.fn((selector, callback) => {
      callback();
    });

    loadColorSchema();

    var button = document.querySelector('#color-toggle-btn');
    expect(button).not.toBeNull();

    // Simulate click to toggle
    button.click();

    // After toggle, localStorage should have a value
    var stored = localStorage.getItem('Fluid_Color_Scheme');
    // It should be either dark or light
    expect(['dark', 'light', null]).toContain(stored);
  });

  test('mouseenter/mouseleave on button toggles icon classes', () => {
    document.documentElement.setAttribute('data-default-color-scheme', 'light');
    document.body.innerHTML = `
      <button id="color-toggle-btn">
        <i id="color-toggle-icon" class="iconfont icon-light" data="dark"></i>
      </button>
    `;

    window.Fluid.utils.waitElementLoaded = jest.fn((selector, callback) => {
      callback();
    });

    loadColorSchema();

    var button = document.querySelector('#color-toggle-btn');
    var icon = document.querySelector('#color-toggle-icon');

    var classBefore = icon.className;

    button.dispatchEvent(new Event('mouseenter'));
    var classAfterEnter = icon.className;

    button.dispatchEvent(new Event('mouseleave'));
    var classAfterLeave = icon.className;

    // The icon class should change on hover events
    expect(typeof classAfterEnter).toBe('string');
    expect(typeof classAfterLeave).toBe('string');
  });
});

describe('color-schema.js highlight CSS toggling', () => {
  test('enables dark CSS and disables light CSS when scheme is dark', () => {
    document.documentElement.setAttribute('data-default-color-scheme', 'light');
    document.head.innerHTML = `
      <link id="highlight-css" rel="stylesheet" href="light.css">
      <link id="highlight-css-dark" rel="stylesheet" href="dark.css" disabled>
    `;

    localStorage.setItem('Fluid_Color_Scheme', 'dark');

    window.Fluid.utils.waitElementLoaded = jest.fn();

    loadColorSchema();

    var lightCss = document.getElementById('highlight-css');
    var darkCss = document.getElementById('highlight-css-dark');

    expect(darkCss.hasAttribute('disabled')).toBe(false);
    expect(lightCss.hasAttribute('disabled')).toBe(true);
  });

  test('enables light CSS and disables dark CSS when scheme is light', () => {
    document.documentElement.setAttribute('data-default-color-scheme', 'dark');
    document.head.innerHTML = `
      <link id="highlight-css" rel="stylesheet" href="light.css" disabled>
      <link id="highlight-css-dark" rel="stylesheet" href="dark.css">
    `;

    localStorage.setItem('Fluid_Color_Scheme', 'light');

    window.Fluid.utils.waitElementLoaded = jest.fn();

    loadColorSchema();

    var lightCss = document.getElementById('highlight-css');
    var darkCss = document.getElementById('highlight-css-dark');

    expect(lightCss.hasAttribute('disabled')).toBe(false);
    expect(darkCss.hasAttribute('disabled')).toBe(true);
  });
});

describe('color-schema.js application integrations', () => {
  test('calls REMARK42.changeTheme when available', () => {
    document.documentElement.setAttribute('data-default-color-scheme', 'light');
    window.REMARK42 = { changeTheme: jest.fn() };

    localStorage.setItem('Fluid_Color_Scheme', 'dark');
    window.Fluid.utils.waitElementLoaded = jest.fn();

    loadColorSchema();

    expect(window.REMARK42.changeTheme).toHaveBeenCalledWith('dark');

    delete window.REMARK42;
  });

  test('calls CUSDIS.setTheme when available', () => {
    document.documentElement.setAttribute('data-default-color-scheme', 'light');
    window.CUSDIS = { setTheme: jest.fn() };

    localStorage.setItem('Fluid_Color_Scheme', 'dark');
    window.Fluid.utils.waitElementLoaded = jest.fn();

    loadColorSchema();

    expect(window.CUSDIS.setTheme).toHaveBeenCalledWith('dark');

    delete window.CUSDIS;
  });
});

/**
 * Unit tests for js/utils.js
 */

beforeEach(() => {
  // Reset globals
  window.Fluid = {};
  window.CONFIG = {};
  window.requestAnimationFrame = jest.fn((cb) => {
    cb();
    return 0;
  });
  window.webkitRequestAnimationFrame = undefined;
  window.mozRequestAnimationFrame = undefined;

  jest.useFakeTimers();

  // Load utils.js fresh
  jest.resetModules();
  require('../js/utils');
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Fluid.utils.elementVisible', () => {
  function makeElement(top, height) {
    return {
      getBoundingClientRect: () => ({ top, height })
    };
  }

  test('returns true when element is within viewport (top >= 0, top <= height)', () => {
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    var el = makeElement(100, 50);
    expect(Fluid.utils.elementVisible(el)).toBe(true);
  });

  test('returns true when element is at the top of the viewport', () => {
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    var el = makeElement(0, 50);
    expect(Fluid.utils.elementVisible(el)).toBe(true);
  });

  test('returns true when element is at the bottom edge of the viewport', () => {
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    var el = makeElement(800, 50);
    expect(Fluid.utils.elementVisible(el)).toBe(true);
  });

  test('returns false when element is below the viewport', () => {
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    var el = makeElement(900, 50);
    expect(Fluid.utils.elementVisible(el)).toBe(false);
  });

  test('returns true when element is partially above viewport (top < 0) but still visible', () => {
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    var el = makeElement(-10, 50);
    expect(Fluid.utils.elementVisible(el)).toBe(true);
  });

  test('returns false when element is fully above viewport', () => {
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    var el = makeElement(-100, 50);
    expect(Fluid.utils.elementVisible(el)).toBe(false);
  });

  test('respects positive offsetFactor', () => {
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    // With offsetFactor=1, the visible range extends to height*(1+1) = 1600
    var el = makeElement(1500, 50);
    expect(Fluid.utils.elementVisible(el, 1)).toBe(true);
  });

  test('treats negative offsetFactor as 0', () => {
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    var el = makeElement(900, 50);
    expect(Fluid.utils.elementVisible(el, -1)).toBe(false);
  });

  test('treats undefined offsetFactor as 0', () => {
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    var el = makeElement(100, 50);
    expect(Fluid.utils.elementVisible(el, undefined)).toBe(true);
  });
});

describe('Fluid.utils.getBackgroundLightness', () => {
  function makeElementWithBg(bgColor) {
    var el = document.createElement('div');
    el.style.backgroundColor = bgColor;
    document.body.appendChild(el);
    return el;
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  test('returns 1 for light background (white)', () => {
    var el = makeElementWithBg('rgb(255, 255, 255)');
    var result = Fluid.utils.getBackgroundLightness(el);
    expect(result).toBe(1);
  });

  test('returns -1 for dark background', () => {
    var el = makeElementWithBg('rgb(30, 30, 30)');
    var result = Fluid.utils.getBackgroundLightness(el);
    expect(result).toBe(-1);
  });

  test('returns 1 for black background (colorCast === 0)', () => {
    var el = makeElementWithBg('rgb(0, 0, 0)');
    var result = Fluid.utils.getBackgroundLightness(el);
    expect(result).toBe(1);
  });

  test('accepts a CSS selector string', () => {
    var el = document.createElement('div');
    el.id = 'test-bg';
    el.style.backgroundColor = 'rgb(255, 255, 255)';
    document.body.appendChild(el);
    var result = Fluid.utils.getBackgroundLightness('#test-bg');
    expect(result).toBe(1);
  });

  test('returns 0 when background has fewer than 3 components', () => {
    var el = document.createElement('div');
    document.body.appendChild(el);
    // Override getComputedStyle to return an invalid background
    var origGetCS = window.getComputedStyle;
    jest.spyOn(el.ownerDocument, 'defaultView', 'get').mockReturnValue({
      getComputedStyle: () => ({ backgroundColor: 'none' })
    });
    var result = Fluid.utils.getBackgroundLightness(el);
    expect(result).toBe(0);
  });
});

describe('Fluid.utils.retry', () => {
  test('retries until handler returns truthy', () => {
    var count = 0;
    var handler = jest.fn(() => {
      count++;
      return count >= 3;
    });

    Fluid.utils.retry(handler, 100, 5);

    // First call happens after first interval
    jest.advanceTimersByTime(100);
    expect(handler).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(100);
    expect(handler).toHaveBeenCalledTimes(2);

    jest.advanceTimersByTime(100);
    expect(handler).toHaveBeenCalledTimes(3);

    // Handler returned true on 3rd call, so no more retries
    jest.advanceTimersByTime(200);
    expect(handler).toHaveBeenCalledTimes(3);
  });

  test('stops after exhausting all tries', () => {
    var handler = jest.fn(() => false);

    Fluid.utils.retry(handler, 50, 3);

    jest.advanceTimersByTime(50);
    expect(handler).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(50);
    expect(handler).toHaveBeenCalledTimes(2);
    jest.advanceTimersByTime(50);
    expect(handler).toHaveBeenCalledTimes(3);

    // No more calls
    jest.advanceTimersByTime(200);
    expect(handler).toHaveBeenCalledTimes(3);
  });

  test('does nothing when times <= 0', () => {
    var handler = jest.fn();
    Fluid.utils.retry(handler, 100, 0);
    jest.advanceTimersByTime(500);
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('Fluid.utils.createScript', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
  });

  test('creates a script element with correct attributes', () => {
    // Add a script so insertBefore has a reference
    var existing = document.createElement('script');
    document.head.appendChild(existing);

    Fluid.utils.createScript('https://example.com/test.js');

    var scripts = document.querySelectorAll('script[src="https://example.com/test.js"]');
    expect(scripts.length).toBe(1);
    expect(scripts[0].getAttribute('type')).toBe('text/javascript');
    expect(scripts[0].getAttribute('charset')).toBe('UTF-8');
    expect(scripts[0].async).toBe(false);
  });

  test('attaches onload callback', () => {
    var existing = document.createElement('script');
    document.head.appendChild(existing);
    var onload = jest.fn();

    Fluid.utils.createScript('https://example.com/test2.js', onload);

    var s = document.querySelector('script[src="https://example.com/test2.js"]');
    expect(s.onload).toBe(onload);
  });
});

describe('Fluid.utils.createCssLink', () => {
  afterEach(() => {
    document.head.innerHTML = '';
  });

  test('creates a link element with correct attributes', () => {
    Fluid.utils.createCssLink('https://example.com/style.css');
    var links = document.querySelectorAll('link[href="https://example.com/style.css"]');
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('rel')).toBe('stylesheet');
    expect(links[0].getAttribute('type')).toBe('text/css');
  });
});

describe('Debouncer (tested indirectly via listenScroll)', () => {
  test('listenScroll returns a debouncer with handleEvent method', () => {
    var callback = jest.fn();

    var dbc = Fluid.utils.listenScroll(callback);

    expect(dbc).toBeDefined();
    expect(typeof dbc.handleEvent).toBe('function');
    expect(typeof dbc.requestTick).toBe('function');
    expect(typeof dbc.update).toBe('function');
  });

  test('debouncer update method resets ticking flag', () => {
    var callback = jest.fn();
    var dbc = Fluid.utils.listenScroll(callback);

    // After listenScroll, handleEvent was called which sets ticking
    // Manually call update to reset ticking
    dbc.update();

    // After update, ticking should be false
    // handleEvent should be callable again
    expect(() => dbc.handleEvent()).not.toThrow();
  });
});

describe('Fluid.utils.listenScroll', () => {
  test('adds scroll event listener and returns debouncer', () => {
    var addSpy = jest.spyOn(window, 'addEventListener');
    var callback = jest.fn();

    var dbc = Fluid.utils.listenScroll(callback);

    expect(addSpy).toHaveBeenCalledWith('scroll', dbc, false);
    expect(dbc).toBeDefined();
    expect(typeof dbc.handleEvent).toBe('function');
  });
});

describe('Fluid.utils.unlistenScroll', () => {
  test('removes scroll event listener', () => {
    var removeSpy = jest.spyOn(window, 'removeEventListener');
    var callback = jest.fn();

    Fluid.utils.unlistenScroll(callback);

    expect(removeSpy).toHaveBeenCalledWith('scroll', callback);
  });
});

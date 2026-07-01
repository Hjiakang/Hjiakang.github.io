/**
 * Unit tests for js/events.js
 */

beforeEach(() => {
  document.body.innerHTML = '';
  window.Fluid = {
    utils: {
      listenScroll: jest.fn(),
      scrollToElement: jest.fn()
    }
  };

  // Provide a minimal jQuery mock
  window.jQuery = jest.fn((selector) => {
    if (typeof selector === 'function') {
      selector();
      return;
    }
    var elements = [];
    if (typeof selector === 'string') {
      elements = Array.from(document.querySelectorAll(selector));
    }
    var jqObj = {
      length: elements.length,
      offset: jest.fn(() => elements.length ? { top: 0 } : null),
      addClass: jest.fn(function() { return jqObj; }),
      removeClass: jest.fn(function() { return jqObj; }),
      toggleClass: jest.fn(function() { return jqObj; }),
      on: jest.fn(function(event, handler) {
        elements.forEach(el => el.addEventListener(event, handler));
        return jqObj;
      }),
      css: jest.fn(function() { return jqObj; }),
      0: elements[0]
    };
    return jqObj;
  });

  // Reset modules and load events.js
  jest.resetModules();
  require('../js/events');
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Fluid.events.registerRefreshCallback', () => {
  test('registers a callback to the internal array', () => {
    var cb = jest.fn();
    Fluid.events.registerRefreshCallback(cb);
    expect(Fluid.events._refreshCallbacks).toContain(cb);
  });

  test('initializes _refreshCallbacks array on first call', () => {
    // The array might already exist from module load; delete it
    Fluid.events._refreshCallbacks = undefined;
    var cb = jest.fn();
    Fluid.events.registerRefreshCallback(cb);
    expect(Array.isArray(Fluid.events._refreshCallbacks)).toBe(true);
    expect(Fluid.events._refreshCallbacks).toHaveLength(1);
  });

  test('appends multiple callbacks', () => {
    Fluid.events._refreshCallbacks = undefined;
    var cb1 = jest.fn();
    var cb2 = jest.fn();
    Fluid.events.registerRefreshCallback(cb1);
    Fluid.events.registerRefreshCallback(cb2);
    expect(Fluid.events._refreshCallbacks).toHaveLength(2);
  });
});

describe('Fluid.events.refresh', () => {
  // jsdom uses a separate realm from Node, so jest.fn() fails instanceof Function.
  // Use window.Function to create callbacks in the jsdom realm.
  function makeTrackedCallback() {
    var tracker = { callCount: 0 };
    // Use eval to create a function in the jsdom realm
    var fn = window.eval('(function() {})');
    var origFn = fn;
    fn = function() { tracker.callCount++; };
    // Ensure fn is instanceof jsdom's Function by wrapping with eval
    var wrappedFn = window.eval('(function(tracker) { return function() { tracker.callCount++; }; })')(tracker);
    return { fn: wrappedFn, tracker: tracker };
  }

  test('calls all registered callbacks', () => {
    Fluid.events._refreshCallbacks = undefined;

    var t1 = makeTrackedCallback();
    var t2 = makeTrackedCallback();
    Fluid.events.registerRefreshCallback(t1.fn);
    Fluid.events.registerRefreshCallback(t2.fn);

    Fluid.events.refresh();

    expect(t1.tracker.callCount).toBe(1);
    expect(t2.tracker.callCount).toBe(1);
  });

  test('does nothing when _refreshCallbacks is undefined', () => {
    Fluid.events._refreshCallbacks = undefined;
    expect(() => Fluid.events.refresh()).not.toThrow();
  });

  test('does nothing when _refreshCallbacks is not an array', () => {
    Fluid.events._refreshCallbacks = 'not an array';
    expect(() => Fluid.events.refresh()).not.toThrow();
  });

  test('skips non-function items in callbacks array', () => {
    Fluid.events._refreshCallbacks = [null, 'string', 42];
    expect(() => Fluid.events.refresh()).not.toThrow();
  });

  test('calls only Function instances in mixed array', () => {
    var t = makeTrackedCallback();
    Fluid.events._refreshCallbacks = [null, t.fn, 'string'];
    Fluid.events.refresh();
    expect(t.tracker.callCount).toBe(1);
  });
});

describe('Fluid.events.billboard', () => {
  test('logs the Fluid banner to console', () => {
    var consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    Fluid.events.billboard();

    expect(consoleSpy).toHaveBeenCalledTimes(1);
    var loggedText = consoleSpy.mock.calls[0][0];
    expect(loggedText).toContain('Fluid');
    expect(loggedText).toContain('Powered by Hexo');

    consoleSpy.mockRestore();
  });
});

describe('Fluid.events.registerNavbarEvent', () => {
  test('returns early when navbar element does not exist', () => {
    document.body.innerHTML = '';
    Fluid.events.registerNavbarEvent();
    // listenScroll should not have been called since no navbar
    expect(Fluid.utils.listenScroll).not.toHaveBeenCalled();
  });
});

describe('Fluid.events.registerScrollDownArrowEvent', () => {
  test('returns early when scroll-down-bar does not exist', () => {
    document.body.innerHTML = '';
    Fluid.events.registerScrollDownArrowEvent();
    // No errors should occur
  });
});

describe('Fluid.events.registerScrollTopArrowEvent', () => {
  test('returns early when scroll-top-button does not exist', () => {
    document.body.innerHTML = '';
    Fluid.events.registerScrollTopArrowEvent();
    // No errors should occur
  });

  test('returns early when board does not exist but button does', () => {
    document.body.innerHTML = '<a id="scroll-top-button"></a>';
    Fluid.events.registerScrollTopArrowEvent();
    expect(Fluid.utils.listenScroll).not.toHaveBeenCalled();
  });
});

describe('Fluid.events.registerImageLoadedEvent', () => {
  test('returns early when NProgress is not available', () => {
    delete window.NProgress;
    expect(() => Fluid.events.registerImageLoadedEvent()).not.toThrow();
  });
});

describe('Fluid.events.registerParallaxEvent', () => {
  test('returns early when banner with parallax does not exist', () => {
    document.body.innerHTML = '';
    Fluid.events.registerParallaxEvent();
    expect(Fluid.utils.listenScroll).not.toHaveBeenCalled();
  });

  test('returns early when board does not exist', () => {
    document.body.innerHTML = '<div id="banner" parallax="true"></div>';
    Fluid.events.registerParallaxEvent();
    expect(Fluid.utils.listenScroll).not.toHaveBeenCalled();
  });
});

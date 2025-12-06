// CLS Detector & Visualizer Content Script
(function() {
  'use strict';

  let clsScore = 0;
  let shiftEntries = [];
  let isVisualizing = false;
  let visualizationOverlays = new Map();
  let reactDetected = false;
  
  // Core Web Vitals tracking
  let lcpValue = 0;
  let lcpElement = null;
  let fidValue = 0;
  let fidEventType = null;
  let fidTimestamp = 0;
  
  // API Call tracking
  let apiCalls = [];
  const SLOW_REQUEST_THRESHOLD = 1000; // 1 second
  
  // Memory Leak Detection
  let memoryLeakData = {
    memoryHistory: [],
    domNodeHistory: [],
    eventListenerCount: 0,
    timerCount: 0,
    intervalCount: 0,
    detachedNodes: [],
    warnings: [],
    startTime: Date.now(),
    lastCheckTime: Date.now()
  };
  
  const MEMORY_CHECK_INTERVAL = 5000; // Check every 5 seconds
  const MEMORY_LEAK_THRESHOLD = 0.1; // 10% growth per check
  const DOM_LEAK_THRESHOLD = 0.15; // 15% growth per check
  
  // Advanced API analysis
  function analyzeAPIPatterns() {
    const analysis = {
      duplicates: [],
      similarEndpoints: {},
      largePayloads: [],
      blockingRequests: [],
      sequentialCalls: [],
      suggestions: []
    };
    
    // Group by endpoint (remove query params for grouping)
    const endpointGroups = {};
    apiCalls.forEach(call => {
      try {
        const url = new URL(call.url);
        const endpoint = url.pathname;
        if (!endpointGroups[endpoint]) {
          endpointGroups[endpoint] = [];
        }
        endpointGroups[endpoint].push(call);
      } catch (e) {
        // Invalid URL, skip
      }
    });
    
    // Find duplicate requests (same endpoint, similar timing)
    Object.keys(endpointGroups).forEach(endpoint => {
      const calls = endpointGroups[endpoint];
      if (calls.length > 1) {
        // Check for rapid duplicates (within 2 seconds)
        for (let i = 0; i < calls.length - 1; i++) {
          for (let j = i + 1; j < calls.length; j++) {
            const timeDiff = Math.abs(calls[j].startTime - calls[i].startTime);
            if (timeDiff < 2000) {
              analysis.duplicates.push({
                endpoint: endpoint,
                calls: [calls[i], calls[j]],
                timeDiff: timeDiff,
                suggestion: `Duplicate API call to ${endpoint} within ${timeDiff.toFixed(0)}ms - consider caching or request deduplication`
              });
            }
          }
        }
      }
    });
    
    // Find large payloads (>100KB)
    apiCalls.forEach(call => {
      const totalSize = (call.requestSize || 0) + (call.responseSize || 0);
      if (totalSize > 100 * 1024) {
        analysis.largePayloads.push({
          url: call.url,
          size: totalSize,
          requestSize: call.requestSize,
          responseSize: call.responseSize,
          suggestion: `Large payload (${(totalSize / 1024).toFixed(1)}KB) - consider pagination or compression`
        });
      }
    });
    
    // Find blocking requests (slow requests that might block rendering)
    apiCalls.forEach(call => {
      if (call.isSlow && call.duration > 2000) {
        analysis.blockingRequests.push({
          url: call.url,
          duration: call.duration,
          suggestion: `Slow request (${call.duration.toFixed(0)}ms) may block page rendering - consider lazy loading or async loading`
        });
      }
    });
    
    // Find sequential calls to same domain (could be batched)
    const domainGroups = {};
    apiCalls.forEach(call => {
      try {
        const url = new URL(call.url);
        const domain = url.origin;
        if (!domainGroups[domain]) {
          domainGroups[domain] = [];
        }
        domainGroups[domain].push(call);
      } catch (e) {}
    });
    
    Object.keys(domainGroups).forEach(domain => {
      const calls = domainGroups[domain];
      if (calls.length >= 3) {
        // Check if calls are sequential (one after another)
        const sorted = calls.sort((a, b) => a.startTime - b.startTime);
        let isSequential = true;
        for (let i = 0; i < sorted.length - 1; i++) {
          const gap = sorted[i + 1].startTime - (sorted[i].startTime + sorted[i].duration);
          if (gap > 500) {
            isSequential = false;
            break;
          }
        }
        if (isSequential) {
          analysis.sequentialCalls.push({
            domain: domain,
            count: calls.length,
            suggestion: `${calls.length} sequential API calls to ${domain} - consider batching into a single request`
          });
        }
      }
    });
    
    // Generate suggestions
    if (analysis.duplicates.length > 0) {
      analysis.suggestions.push({
        type: 'duplicate',
        priority: 'high',
        message: `${analysis.duplicates.length} duplicate API calls detected - implement request deduplication`,
        count: analysis.duplicates.length
      });
    }
    
    if (analysis.largePayloads.length > 0) {
      analysis.suggestions.push({
        type: 'large-payload',
        priority: 'medium',
        message: `${analysis.largePayloads.length} large payloads detected - consider pagination or compression`,
        count: analysis.largePayloads.length
      });
    }
    
    if (analysis.blockingRequests.length > 0) {
      analysis.suggestions.push({
        type: 'blocking',
        priority: 'high',
        message: `${analysis.blockingRequests.length} slow blocking requests - optimize or lazy load`,
        count: analysis.blockingRequests.length
      });
    }
    
    if (analysis.sequentialCalls.length > 0) {
      analysis.suggestions.push({
        type: 'sequential',
        priority: 'medium',
        message: `${analysis.sequentialCalls.length} sequential call patterns - consider batching`,
        count: analysis.sequentialCalls.length
      });
    }
    
    return analysis;
  }

  // Detect React
  function detectReact() {
    if (window.React || window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
      reactDetected = true;
      return true;
    }
    // Check for React in script tags
    const scripts = Array.from(document.querySelectorAll('script'));
    for (const script of scripts) {
      if (script.src && script.src.includes('react')) {
        reactDetected = true;
        return true;
      }
    }
    return false;
  }

  // Initialize LCP (Largest Contentful Paint) detection
  function initLCPDetection() {
    if (!window.PerformanceObserver) {
      console.warn('PerformanceObserver not supported');
      return;
    }

    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1];
        
        // LCP is the render time of the largest content element
        lcpValue = lastEntry.renderTime || lastEntry.loadTime;
        lcpElement = lastEntry.element;
        
        updateBadge();
      });

      observer.observe({ type: 'largest-contentful-paint', buffered: true });
      
      window.__LCP_OBSERVER__ = observer;
    } catch (error) {
      console.error('Error initializing LCP detection:', error);
    }
  }

  // Initialize FID (First Input Delay) detection
  function initFIDDetection() {
    // Try PerformanceObserver first (preferred method)
    if (window.PerformanceObserver) {
      try {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            // Only capture the first input
            if (fidValue === 0) {
              // Calculate FID: delay between when user interacts and when browser processes it
              if (entry.processingStart && entry.startTime) {
                fidValue = entry.processingStart - entry.startTime;
              } else if (entry.duration) {
                fidValue = entry.duration;
              }
              fidEventType = entry.name || 'interaction'; // 'click', 'keydown', 'pointerdown', etc.
              fidTimestamp = entry.startTime || performance.now();
              updateBadge();
              // Remove fallback listeners once we have FID
              removeFIDFallbackListeners();
            }
          }
        });

        observer.observe({ type: 'first-input', buffered: true });
        window.__FID_OBSERVER__ = observer;
        
        // Also set up fallback in case PerformanceObserver doesn't fire
        setupFIDFallback();
      } catch (error) {
        console.warn('PerformanceObserver for first-input not supported, using fallback:', error);
        setupFIDFallback();
      }
    } else {
      setupFIDFallback();
    }
  }

  // Fallback FID detection using event listeners
  let fidFallbackListeners = [];
  function setupFIDFallback() {
    if (fidValue > 0) return; // Already captured
    
    const events = ['mousedown', 'keydown', 'pointerdown', 'touchstart', 'click'];
    const pageLoadTime = performance.timing ? 
      (performance.timing.domContentLoadedEventEnd || performance.timing.loadEventEnd || performance.timing.navigationStart) : 
      performance.now();
    
    const captureFirstInput = (event) => {
      if (fidValue > 0) return; // Already captured
      
      const now = performance.now();
      // Estimate FID - this is approximate but better than nothing
      // Real FID measures delay between input and processing, but we can estimate
      // based on time since page load and current responsiveness
      const timeSinceLoad = now - (pageLoadTime || 0);
      
      // Use a small estimated delay (most sites are responsive)
      // This is a fallback approximation
      fidValue = Math.min(50, timeSinceLoad / 10); // Estimate 5-50ms for responsive sites
      fidEventType = event.type;
      fidTimestamp = now;
      updateBadge();
      removeFIDFallbackListeners();
    };
    
    events.forEach(eventType => {
      const handler = captureFirstInput;
      // Use capture phase to catch events early
      document.addEventListener(eventType, handler, { once: true, passive: true, capture: true });
      fidFallbackListeners.push({ type: eventType, handler: handler });
    });
  }
  
  function removeFIDFallbackListeners() {
    fidFallbackListeners.forEach(({ type, handler }) => {
      document.removeEventListener(type, handler, { capture: true });
    });
    fidFallbackListeners = [];
  }

  // Initialize CLS detection
  function initCLSDetection() {
    if (!window.PerformanceObserver) {
      console.warn('PerformanceObserver not supported');
      return;
    }

    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.hadRecentInput) continue; // Ignore user-initiated shifts

          const shiftValue = entry.value;
          if (shiftValue > 0) {
            clsScore += shiftValue;
            
            const shiftData = {
              value: shiftValue,
              sources: entry.sources || [],
              timestamp: entry.startTime,
              element: null,
              beforeRect: null,
              afterRect: null
            };

            // Find the element that shifted
            if (entry.sources && entry.sources.length > 0) {
              const source = entry.sources[0];
              if (source.node) {
                shiftData.element = source.node;
                shiftData.beforeRect = {
                  x: source.previousRect?.x || 0,
                  y: source.previousRect?.y || 0,
                  width: source.previousRect?.width || 0,
                  height: source.previousRect?.height || 0
                };
                shiftData.afterRect = {
                  x: source.currentRect?.x || 0,
                  y: source.currentRect?.y || 0,
                  width: source.currentRect?.width || 0,
                  height: source.currentRect?.height || 0
                };
              }
            }

            shiftEntries.push(shiftData);
            
            // Visualize if enabled
            if (isVisualizing) {
              visualizeShift(shiftData);
            }

            // Update badge
            updateBadge();
          }
        }
      });

      observer.observe({ type: 'layout-shift', buffered: true });
      
      // Store observer for cleanup
      window.__CLS_OBSERVER__ = observer;
    } catch (error) {
      console.error('Error initializing CLS detection:', error);
    }
  }

  // Visualize a layout shift
  function visualizeShift(shiftData) {
    if (!shiftData.element) return;

    const element = shiftData.element;
    
    // Skip if already visualizing this element
    if (visualizationOverlays.has(element)) {
      return;
    }

    // Wait for next frame to ensure element is in DOM
    requestAnimationFrame(() => {
      try {
        const rect = element.getBoundingClientRect();
        
        // Skip if element has no dimensions
        if (rect.width === 0 && rect.height === 0) {
          return;
        }
        
        // Create overlay for current position
        const overlay = document.createElement('div');
        overlay.className = 'cls-overlay';
        overlay.setAttribute('data-cls-value', shiftData.value.toFixed(4));
        overlay.style.cssText = `
          position: fixed;
          left: ${rect.left}px;
          top: ${rect.top}px;
          width: ${rect.width}px;
          height: ${rect.height}px;
          border: 4px solid #ff0000;
          background: rgba(255, 0, 0, 0.15);
          pointer-events: none;
          z-index: 2147483647;
          box-sizing: border-box;
          box-shadow: 0 0 10px rgba(255, 0, 0, 0.5);
        `;

        // Create before position indicator
        if (shiftData.beforeRect && shiftData.beforeRect.width > 0 && shiftData.beforeRect.height > 0) {
          const beforeOverlay = document.createElement('div');
          beforeOverlay.className = 'cls-before-overlay';
          beforeOverlay.style.cssText = `
            position: fixed;
            left: ${shiftData.beforeRect.x}px;
            top: ${shiftData.beforeRect.y}px;
            width: ${shiftData.beforeRect.width}px;
            height: ${shiftData.beforeRect.height}px;
            border: 4px dashed #0066ff;
            background: rgba(0, 102, 255, 0.1);
            pointer-events: none;
            z-index: 2147483646;
            box-sizing: border-box;
            box-shadow: 0 0 10px rgba(0, 102, 255, 0.3);
          `;
          document.body.appendChild(beforeOverlay);
          visualizationOverlays.set(element, { before: beforeOverlay, after: overlay });
        } else {
          visualizationOverlays.set(element, { before: null, after: overlay });
        }

        // Create info label
        const label = document.createElement('div');
        label.className = 'cls-label';
        label.textContent = `CLS: ${shiftData.value.toFixed(4)}`;
        label.style.cssText = `
          position: absolute;
          top: -30px;
          left: 0;
          background: #ff0000;
          color: white;
          padding: 4px 8px;
          font-size: 12px;
          font-family: monospace;
          font-weight: bold;
          white-space: nowrap;
          z-index: 2147483648;
          border-radius: 3px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.3);
        `;
        overlay.appendChild(label);

        document.body.appendChild(overlay);

        // Highlight the element with a more visible outline
        const originalOutline = element.style.outline;
        const originalOutlineOffset = element.style.outlineOffset;
        element.style.outline = '3px solid #ff0000';
        element.style.outlineOffset = '3px';
        element.style.boxShadow = '0 0 0 3px rgba(255, 0, 0, 0.3)';

        // Only auto-remove if visualization is not persistent
        if (isVisualizing) {
          // Keep visualization while enabled, but update on scroll/resize
          const updatePosition = () => {
            if (element.isConnected && document.body.contains(overlay)) {
              const newRect = element.getBoundingClientRect();
              overlay.style.left = newRect.left + 'px';
              overlay.style.top = newRect.top + 'px';
              overlay.style.width = newRect.width + 'px';
              overlay.style.height = newRect.height + 'px';
              if (visualizationOverlays.has(element) && visualizationOverlays.get(element).before) {
                const beforeOverlay = visualizationOverlays.get(element).before;
                beforeOverlay.style.left = (shiftData.beforeRect?.x || 0) + 'px';
                beforeOverlay.style.top = (shiftData.beforeRect?.y || 0) + 'px';
              }
            }
          };
          
          window.addEventListener('scroll', updatePosition, { passive: true });
          window.addEventListener('resize', updatePosition, { passive: true });
          
          // Store cleanup function
          overlay._cleanup = () => {
            window.removeEventListener('scroll', updatePosition);
            window.removeEventListener('resize', updatePosition);
            overlay.remove();
            if (visualizationOverlays.has(element)) {
              const overlays = visualizationOverlays.get(element);
              if (overlays.before) overlays.before.remove();
              visualizationOverlays.delete(element);
            }
            element.style.outline = originalOutline;
            element.style.outlineOffset = originalOutlineOffset;
            element.style.boxShadow = '';
          };
        } else {
          // Auto-remove after 5 seconds if visualization is off
          setTimeout(() => {
            overlay.remove();
            if (visualizationOverlays.has(element)) {
              const overlays = visualizationOverlays.get(element);
              if (overlays.before) overlays.before.remove();
              visualizationOverlays.delete(element);
            }
            element.style.outline = originalOutline;
            element.style.outlineOffset = originalOutlineOffset;
            element.style.boxShadow = '';
          }, 5000);
        }
      } catch (error) {
        console.error('Error visualizing shift:', error);
      }
    });
  }

  // Update extension badge
  function updateBadge() {
    // Calculate overall Web Vitals score (0-100, lower is better)
    // CLS: Good <0.1, Needs Improvement 0.1-0.25, Poor >0.25
    // LCP: Good <2.5s, Needs Improvement 2.5-4s, Poor >4s
    // FID: Good <100ms, Needs Improvement 100-300ms, Poor >300ms
    let overallScore = 0;
    if (clsScore > 0.25) overallScore += 33;
    else if (clsScore > 0.1) overallScore += 16;
    if (lcpValue > 4000) overallScore += 33;
    else if (lcpValue > 2500) overallScore += 16;
    if (fidValue > 300) overallScore += 34;
    else if (fidValue > 100) overallScore += 17;
    
    const score = clsScore.toFixed(2);
    chrome.runtime.sendMessage({
      type: 'UPDATE_BADGE',
      score: score,
      count: shiftEntries.length,
      lcp: lcpValue,
      fid: fidValue,
      overallScore: overallScore
    });
  }

  // Analyze and generate suggestions
  function generateSuggestions() {
    const suggestions = [];
    const elementsWithoutDimensions = new Set();
    const imageElements = [];
    const adElements = [];

    shiftEntries.forEach(entry => {
      if (!entry.element) return;

      const element = entry.element;
      const tagName = element.tagName?.toLowerCase();

      // Check for missing dimensions
      if (tagName === 'img') {
        imageElements.push(element);
        if (!element.hasAttribute('width') || !element.hasAttribute('height')) {
          elementsWithoutDimensions.add(element);
          suggestions.push({
            type: 'missing-dimensions',
            element: element,
            message: 'Add width/height attributes to images',
            priority: 'high'
          });
        }
      }

      // Check for ads
      if (element.id?.includes('ad') || 
          element.className?.includes('ad') ||
          element.id?.includes('advertisement') ||
          element.className?.includes('advertisement')) {
        adElements.push(element);
        suggestions.push({
          type: 'ad-space',
          element: element,
          message: 'Reserve space for ads to prevent layout shifts',
          priority: 'high'
        });
      }

      // Check for text replaced with images
      if (element.textContent && element.textContent.trim() && 
          element.querySelector('img') && 
          !element.querySelector('img').hasAttribute('width')) {
        suggestions.push({
          type: 'text-image-replacement',
          element: element,
          message: 'Avoid replacing text with images without dimensions',
          priority: 'medium'
        });
      }

      // Check for dynamically inserted content
      if (element.style.display === 'none' && entry.value > 0.1) {
        suggestions.push({
          type: 'dynamic-content',
          element: element,
          message: 'Reserve space for dynamically loaded content',
          priority: 'medium'
        });
      }
    });

    // Remove duplicates
    const uniqueSuggestions = [];
    const seenMessages = new Set();
    suggestions.forEach(s => {
      if (!seenMessages.has(s.message)) {
        seenMessages.add(s.message);
        uniqueSuggestions.push(s);
      }
    });

    return uniqueSuggestions;
  }

  // Listen for messages from popup/background
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'GET_CLS_DATA') {
      detectReact();
      const suggestions = generateSuggestions();
      const apiAnalysis = analyzeAPIPatterns();
      const memoryLeakInfo = checkMemoryLeaks();
      sendResponse({
        clsScore: clsScore,
        shiftCount: shiftEntries.length,
        shifts: shiftEntries.slice(-10), // Last 10 shifts
        suggestions: suggestions,
        reactDetected: reactDetected,
        lcp: lcpValue,
        fid: fidValue,
        fidEventType: fidEventType,
        lcpElement: lcpElement,
        apiCalls: apiCalls.slice(-50), // Last 50 API calls
        slowRequests: apiCalls.filter(call => call.isSlow),
        failedRequests: apiCalls.filter(call => call.isFailed),
        totalRequests: apiCalls.length,
        apiAnalysis: apiAnalysis, // Advanced analysis
        memoryLeak: memoryLeakInfo // Memory leak detection data
      });
    } else if (request.type === 'TOGGLE_VISUALIZATION') {
      isVisualizing = request.enabled;
      if (isVisualizing) {
        // Visualize all existing shifts
        shiftEntries.forEach(shift => {
          if (shift.element) {
            visualizeShift(shift);
          }
        });
      } else {
        // Clear all overlays
        document.querySelectorAll('.cls-overlay, .cls-before-overlay').forEach(el => {
          if (el._cleanup) el._cleanup();
          else el.remove();
        });
        // Clear element outlines
        visualizationOverlays.forEach((overlays, element) => {
          if (element && element.style) {
            element.style.outline = '';
            element.style.outlineOffset = '';
            element.style.boxShadow = '';
          }
        });
        visualizationOverlays.clear();
      }
      sendResponse({ success: true });
    } else if (request.type === 'CLEAR_DATA') {
      clsScore = 0;
      shiftEntries = [];
      lcpValue = 0;
      lcpElement = null;
      fidValue = 0;
      fidEventType = null;
      fidTimestamp = 0;
      apiCalls = [];
      // Reset memory leak data
      memoryLeakData.memoryHistory = [];
      memoryLeakData.domNodeHistory = [];
      memoryLeakData.warnings = [];
      memoryLeakData.startTime = Date.now();
      memoryLeakData.lastCheckTime = Date.now();
      updateBadge();
      sendResponse({ success: true });
    } else if (request.type === 'TEST_VISUALIZATION') {
      // Create a test shift for visualization testing
      const testElement = document.createElement('div');
      testElement.id = 'cls-test-element';
      testElement.style.cssText = `
        position: relative;
        width: 200px;
        height: 100px;
        background: #f0f0f0;
        border: 2px solid #ccc;
        margin: 20px;
        padding: 10px;
        z-index: 1;
      `;
      testElement.textContent = 'Test CLS Element';
      document.body.appendChild(testElement);
      
      const initialTop = testElement.offsetTop;
      
      setTimeout(() => {
        testElement.style.marginTop = '150px';
        const rect = testElement.getBoundingClientRect();
        const testShift = {
          value: 0.15,
          element: testElement,
          beforeRect: {
            x: rect.left,
            y: initialTop,
            width: 200,
            height: 100
          },
          afterRect: {
            x: rect.left,
            y: rect.top,
            width: 200,
            height: 100
          },
          timestamp: Date.now()
        };
        visualizeShift(testShift);
        sendResponse({ success: true, message: 'Test visualization created' });
      }, 100);
      return true; // Keep channel open for async response
    }
  });

  // Initialize API call monitoring
  function initAPIMonitoring() {
    // Monitor fetch API
    const originalFetch = window.fetch;
    window.fetch = function(...args) {
      const url = args[0];
      const startTime = performance.now();
      const requestId = `fetch_${Date.now()}_${Math.random()}`;
      
      const apiCall = {
        id: requestId,
        url: typeof url === 'string' ? url : url.url || url.toString(),
        method: args[1]?.method || 'GET',
        type: 'fetch',
        startTime: startTime,
        status: 'pending',
        requestSize: 0,
        responseSize: 0,
        duration: 0
      };
      
      // Calculate request size
      if (args[1]?.body) {
        const body = args[1].body;
        if (typeof body === 'string') {
          apiCall.requestSize = new Blob([body]).size;
        } else if (body instanceof FormData) {
          // Approximate FormData size
          apiCall.requestSize = JSON.stringify([...body.entries()]).length;
        } else if (body) {
          apiCall.requestSize = JSON.stringify(body).length;
        }
      }
      
      apiCalls.push(apiCall);
      updateBadge();
      
      return originalFetch.apply(this, args)
        .then(response => {
          const endTime = performance.now();
          apiCall.duration = endTime - startTime;
          apiCall.status = response.status;
          apiCall.statusText = response.statusText;
          apiCall.isSlow = apiCall.duration > SLOW_REQUEST_THRESHOLD;
          apiCall.isFailed = !response.ok;
          
          // Clone response to read body size
          const clonedResponse = response.clone();
          clonedResponse.text().then(text => {
            apiCall.responseSize = new Blob([text]).size;
            updateBadge();
          }).catch(() => {
            // If we can't read the body, estimate
            apiCall.responseSize = 0;
          });
          
          return response;
        })
        .catch(error => {
          const endTime = performance.now();
          apiCall.duration = endTime - startTime;
          apiCall.status = 'error';
          apiCall.statusText = error.message || 'Network Error';
          apiCall.isFailed = true;
          apiCall.isSlow = apiCall.duration > SLOW_REQUEST_THRESHOLD;
          updateBadge();
          throw error;
        });
    };
    
    // Monitor XMLHttpRequest
    const originalXHROpen = XMLHttpRequest.prototype.open;
    const originalXHRSend = XMLHttpRequest.prototype.send;
    
    XMLHttpRequest.prototype.open = function(method, url, ...rest) {
      this._apiCall = {
        id: `xhr_${Date.now()}_${Math.random()}`,
        url: url,
        method: method,
        type: 'xhr',
        startTime: 0,
        status: 'pending',
        requestSize: 0,
        responseSize: 0,
        duration: 0
      };
      return originalXHROpen.apply(this, [method, url, ...rest]);
    };
    
    XMLHttpRequest.prototype.send = function(data) {
      if (this._apiCall) {
        this._apiCall.startTime = performance.now();
        
        // Calculate request size
        if (data) {
          if (typeof data === 'string') {
            this._apiCall.requestSize = new Blob([data]).size;
          } else if (data instanceof FormData) {
            this._apiCall.requestSize = JSON.stringify([...data.entries()]).length;
          } else {
            this._apiCall.requestSize = JSON.stringify(data).length;
          }
        }
        
        apiCalls.push(this._apiCall);
        updateBadge();
        
        // Monitor load/error events
        this.addEventListener('loadend', function() {
          const endTime = performance.now();
          this._apiCall.duration = endTime - this._apiCall.startTime;
          this._apiCall.status = this.status;
          this._apiCall.statusText = this.statusText;
          this._apiCall.isSlow = this._apiCall.duration > SLOW_REQUEST_THRESHOLD;
          this._apiCall.isFailed = this.status < 200 || this.status >= 400;
          
          // Estimate response size
          if (this.responseText) {
            this._apiCall.responseSize = new Blob([this.responseText]).size;
          }
          updateBadge();
        });
      }
      
      return originalXHRSend.apply(this, arguments);
    };
    
    // Monitor resource timing for additional network requests
    if (window.PerformanceObserver) {
      try {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            // Only track API-like requests (not static assets)
            if (entry.initiatorType === 'xmlhttprequest' || 
                entry.initiatorType === 'fetch' ||
                (entry.name.includes('/api/') || entry.name.includes('api.'))) {
              
              const duration = entry.responseEnd - entry.startTime;
              const apiCall = {
                id: `resource_${Date.now()}_${Math.random()}`,
                url: entry.name,
                method: 'GET',
                type: entry.initiatorType,
                startTime: entry.startTime,
                duration: duration,
                status: entry.responseStatus || 200,
                requestSize: entry.transferSize || 0,
                responseSize: entry.transferSize || 0,
                isSlow: duration > SLOW_REQUEST_THRESHOLD,
                isFailed: !entry.responseStatus || entry.responseStatus >= 400
              };
              
              // Avoid duplicates
              const exists = apiCalls.some(call => 
                call.url === apiCall.url && 
                Math.abs(call.startTime - apiCall.startTime) < 100
              );
              
              if (!exists) {
                apiCalls.push(apiCall);
                updateBadge();
              }
            }
          }
        });
        
        observer.observe({ type: 'resource', buffered: true });
        window.__API_OBSERVER__ = observer;
      } catch (error) {
        console.warn('Could not initialize resource timing observer:', error);
      }
    }
  }

  // Memory Leak Detection Functions
  function getMemoryInfo() {
    if (performance.memory) {
      return {
        usedJSHeapSize: performance.memory.usedJSHeapSize,
        totalJSHeapSize: performance.memory.totalJSHeapSize,
        jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
        timestamp: Date.now()
      };
    }
    return null;
  }

  function getDOMNodeCount() {
    return document.querySelectorAll('*').length;
  }

  function countEventListeners() {
    // Note: Direct event listener counting is not possible in content scripts
    // This is a placeholder for future enhancement
    // Chrome DevTools' getEventListeners is not available in content scripts
    return 0;
  }

  function countTimers() {
    // Track setTimeout and setInterval
    return {
      timeouts: (window.__ACTIVE_TIMERS__ && window.__ACTIVE_TIMERS__.size) || 0,
      intervals: (window.__ACTIVE_INTERVALS__ && window.__ACTIVE_INTERVALS__.size) || 0
    };
  }

  function detectDetachedNodes() {
    // Use MutationObserver to detect nodes that are removed but might still be referenced
    const detached = [];
    // This is a simplified check - in reality, detecting detached nodes requires
    // more sophisticated tracking
    return detached;
  }

  function checkMemoryLeaks() {
    const now = Date.now();
    const timeSinceLastCheck = now - memoryLeakData.lastCheckTime;
    
    // Get current metrics
    const memoryInfo = getMemoryInfo();
    const domNodeCount = getDOMNodeCount();
    const timers = countTimers();
    
    // Update timer counts
    memoryLeakData.timerCount = timers.timeouts;
    memoryLeakData.intervalCount = timers.intervals;
    
    // Store history
    if (memoryInfo) {
      memoryLeakData.memoryHistory.push({
        used: memoryInfo.usedJSHeapSize,
        total: memoryInfo.totalJSHeapSize,
        limit: memoryInfo.jsHeapSizeLimit,
        timestamp: memoryInfo.timestamp
      });
      
      // Keep only last 20 entries
      if (memoryLeakData.memoryHistory.length > 20) {
        memoryLeakData.memoryHistory.shift();
      }
    }
    
    memoryLeakData.domNodeHistory.push({
      count: domNodeCount,
      timestamp: now
    });
    
    // Keep only last 20 entries
    if (memoryLeakData.domNodeHistory.length > 20) {
      memoryLeakData.domNodeHistory.shift();
    }
    
    // Analyze for leaks
    const warnings = [];
    
    // Check memory growth
    if (memoryLeakData.memoryHistory.length >= 2) {
      const recent = memoryLeakData.memoryHistory.slice(-2);
      const growth = (recent[1].used - recent[0].used) / recent[0].used;
      if (growth > MEMORY_LEAK_THRESHOLD && recent[0].used > 0) {
        warnings.push({
          type: 'memory-growth',
          severity: growth > 0.3 ? 'high' : 'medium',
          message: `Memory usage increased by ${(growth * 100).toFixed(1)}% (${formatBytes(recent[1].used - recent[0].used)}) in last check`,
          value: growth,
          current: recent[1].used,
          previous: recent[0].used
        });
      }
    }
    
    // Check DOM node growth
    if (memoryLeakData.domNodeHistory.length >= 2) {
      const recent = memoryLeakData.domNodeHistory.slice(-2);
      const growth = (recent[1].count - recent[0].count) / Math.max(recent[0].count, 1);
      if (growth > DOM_LEAK_THRESHOLD && recent[0].count > 0) {
        warnings.push({
          type: 'dom-growth',
          severity: growth > 0.3 ? 'high' : 'medium',
          message: `DOM nodes increased by ${(growth * 100).toFixed(1)}% (${recent[1].count - recent[0].count} nodes) in last check`,
          value: growth,
          current: recent[1].count,
          previous: recent[0].count
        });
      }
    }
    
    // Check for excessive timers
    const totalTimers = timers.timeouts + timers.intervals;
    if (totalTimers > 50) {
      warnings.push({
        type: 'excessive-timers',
        severity: totalTimers > 100 ? 'high' : 'medium',
        message: `High number of active timers: ${totalTimers} (${timers.timeouts} timeouts, ${timers.intervals} intervals)`,
        value: totalTimers
      });
    }
    
    // Check memory usage percentage
    if (memoryInfo && memoryInfo.totalJSHeapSize > 0) {
      const usagePercent = (memoryInfo.usedJSHeapSize / memoryInfo.jsHeapSizeLimit) * 100;
      if (usagePercent > 80) {
        warnings.push({
          type: 'high-memory-usage',
          severity: usagePercent > 90 ? 'high' : 'medium',
          message: `High memory usage: ${usagePercent.toFixed(1)}% of heap limit (${formatBytes(memoryInfo.usedJSHeapSize)} / ${formatBytes(memoryInfo.jsHeapSizeLimit)})`,
          value: usagePercent
        });
      }
    }
    
    // Store warnings
    memoryLeakData.warnings = warnings;
    memoryLeakData.lastCheckTime = now;
    
    return {
      memory: memoryInfo,
      domNodes: domNodeCount,
      timers: timers,
      warnings: warnings,
      history: {
        memory: memoryLeakData.memoryHistory,
        domNodes: memoryLeakData.domNodeHistory
      }
    };
  }

  function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (bytes / Math.pow(k, i)).toFixed(1) + ' ' + sizes[i];
  }

  // Initialize memory leak monitoring
  function initMemoryLeakMonitoring() {
    // Intercept setTimeout and setInterval to count them
    const originalSetTimeout = window.setTimeout;
    const originalSetInterval = window.setInterval;
    const originalClearTimeout = window.clearTimeout;
    const originalClearInterval = window.clearInterval;
    
    window.__ACTIVE_TIMERS__ = window.__ACTIVE_TIMERS__ || new Set();
    window.__ACTIVE_INTERVALS__ = window.__ACTIVE_INTERVALS__ || new Set();
    
    window.setTimeout = function(...args) {
      const id = originalSetTimeout.apply(this, args);
      window.__ACTIVE_TIMERS__.add(id);
      // Remove from set when timer fires
      originalSetTimeout(() => {
        window.__ACTIVE_TIMERS__.delete(id);
      }, args[1] || 0);
      return id;
    };
    
    window.setInterval = function(...args) {
      const id = originalSetInterval.apply(this, args);
      window.__ACTIVE_INTERVALS__.add(id);
      return id;
    };
    
    window.clearTimeout = function(id) {
      window.__ACTIVE_TIMERS__.delete(id);
      return originalClearTimeout.apply(this, arguments);
    };
    
    window.clearInterval = function(id) {
      window.__ACTIVE_INTERVALS__.delete(id);
      return originalClearInterval.apply(this, arguments);
    };
    
    // Run initial check
    checkMemoryLeaks();
    
    // Check for leaks periodically
    setInterval(() => {
      checkMemoryLeaks();
    }, MEMORY_CHECK_INTERVAL);
  }

  // Initialize FID immediately (must be before any user interaction)
  initFIDDetection();
  
  // Initialize API monitoring early
  initAPIMonitoring();
  
  // Initialize memory leak monitoring
  initMemoryLeakMonitoring();
  
  // Initialize on page load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      detectReact();
      initCLSDetection();
      initLCPDetection();
    });
  } else {
    detectReact();
    initCLSDetection();
    initLCPDetection();
  }

  // Re-initialize if page is a SPA (for React apps)
  let lastUrl = location.href;
  new MutationObserver(() => {
    const url = location.href;
    if (url !== lastUrl) {
      lastUrl = url;
      // Reset for new page in SPA
      clsScore = 0;
      shiftEntries = [];
      lcpValue = 0;
      lcpElement = null;
      fidValue = 0;
      fidEventType = null;
      fidTimestamp = 0;
      updateBadge();
    }
  }).observe(document, { subtree: true, childList: true });

})();


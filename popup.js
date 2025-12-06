// Popup script for CLS Detector
(function() {
  'use strict';

  let isVisualizing = false;
  let currentTab = null;

  // Get current tab
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    currentTab = tabs[0];
    loadCLSData();
  });

  // Load CLS data from content script
  function loadCLSData() {
    chrome.tabs.sendMessage(currentTab.id, { type: 'GET_CLS_DATA' }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('Error:', chrome.runtime.lastError);
        showError('Unable to connect to page. Please refresh and try again.');
        return;
      }

      if (response) {
        updateUI(response);
      }
    });
  }

  // Update UI with Core Web Vitals data
  function updateUI(data) {
    const { clsScore, shiftCount, shifts, suggestions, reactDetected, lcp, fid, fidEventType, lcpElement, apiCalls, slowRequests, failedRequests, totalRequests, apiAnalysis, memoryLeak } = data;

    // Update CLS
    const clsValue = clsScore || 0;
    document.getElementById('clsScore').textContent = clsValue.toFixed(4);
    document.getElementById('shiftCount').textContent = shiftCount;
    
    const clsBar = document.getElementById('clsBar');
    const clsStatus = document.getElementById('clsStatus');
    let clsPercentage = Math.min((clsValue / 0.5) * 100, 100);
    clsBar.style.width = clsPercentage + '%';
    
    if (clsValue < 0.1) {
      clsStatus.textContent = 'Good ✓';
      clsStatus.className = 'vital-status';
    } else if (clsValue < 0.25) {
      clsStatus.textContent = 'Needs Improvement';
      clsStatus.className = 'vital-status warning';
    } else {
      clsStatus.textContent = 'Poor';
      clsStatus.className = 'vital-status poor';
    }

    // Update LCP
    const lcpValue = (lcp || 0) / 1000; // Convert to seconds
    document.getElementById('lcpScore').textContent = lcpValue > 0 ? lcpValue.toFixed(2) + 's' : '0.00s';
    
    const lcpBar = document.getElementById('lcpBar');
    const lcpStatus = document.getElementById('lcpStatus');
    let lcpPercentage = Math.min((lcpValue / 4) * 100, 100);
    lcpBar.style.width = lcpPercentage + '%';
    
    if (lcpValue === 0) {
      lcpStatus.textContent = 'Measuring...';
      lcpStatus.className = 'vital-status';
    } else if (lcpValue < 2.5) {
      lcpStatus.textContent = 'Good ✓';
      lcpStatus.className = 'vital-status';
    } else if (lcpValue < 4) {
      lcpStatus.textContent = 'Needs Improvement';
      lcpStatus.className = 'vital-status warning';
    } else {
      lcpStatus.textContent = 'Poor';
      lcpStatus.className = 'vital-status poor';
    }
    
    // Show LCP element info
    const lcpElementInfo = document.getElementById('lcpElementInfo');
    const lcpElementTag = document.getElementById('lcpElementTag');
    if (lcpElement && lcpElement.tagName) {
      lcpElementInfo.style.display = 'flex';
      lcpElementTag.textContent = lcpElement.tagName.toLowerCase() + (lcpElement.id ? '#' + lcpElement.id : '');
    } else {
      lcpElementInfo.style.display = 'none';
    }

    // Update FID
    const fidValue = fid || 0;
    document.getElementById('fidScore').textContent = fidValue > 0 ? Math.round(fidValue) + 'ms' : '0ms';
    
    const fidBar = document.getElementById('fidBar');
    const fidStatus = document.getElementById('fidStatus');
    let fidPercentage = Math.min((fidValue / 300) * 100, 100);
    fidBar.style.width = fidPercentage + '%';
    
    if (fidValue === 0) {
      fidStatus.textContent = 'Waiting for input...';
      fidStatus.className = 'vital-status';
    } else if (fidValue < 100) {
      fidStatus.textContent = 'Good ✓';
      fidStatus.className = 'vital-status';
    } else if (fidValue < 300) {
      fidStatus.textContent = 'Needs Improvement';
      fidStatus.className = 'vital-status warning';
    } else {
      fidStatus.textContent = 'Poor';
      fidStatus.className = 'vital-status poor';
    }
    
    // Show FID event info
    const fidEventInfo = document.getElementById('fidEventInfo');
    const fidEventTypeEl = document.getElementById('fidEventType');
    if (fidEventType) {
      fidEventInfo.style.display = 'flex';
      fidEventTypeEl.textContent = fidEventType;
    } else {
      fidEventInfo.style.display = 'none';
    }

    // Show React badge
    const reactBadge = document.getElementById('reactBadge');
    if (reactDetected) {
      reactBadge.style.display = 'inline-block';
    } else {
      reactBadge.style.display = 'none';
    }

    // Update suggestions
    const suggestionsSection = document.getElementById('suggestionsSection');
    const suggestionsList = document.getElementById('suggestionsList');
    
    if (suggestions && suggestions.length > 0) {
      suggestionsSection.style.display = 'block';
      suggestionsList.innerHTML = '';
      
      suggestions.forEach(suggestion => {
        const item = document.createElement('div');
        item.className = `suggestion-item ${suggestion.priority}`;
        item.innerHTML = `
          <span class="suggestion-priority ${suggestion.priority}">${suggestion.priority}</span>
          ${suggestion.message}
        `;
        suggestionsList.appendChild(item);
      });
    } else {
      suggestionsSection.style.display = 'none';
    }

    // Update shifts list
    const shiftsSection = document.getElementById('shiftsSection');
    const shiftsList = document.getElementById('shiftsList');
    
    if (shifts && shifts.length > 0) {
      shiftsSection.style.display = 'block';
      shiftsList.innerHTML = '';
      
      shifts.slice().reverse().forEach(shift => {
        const item = document.createElement('div');
        item.className = 'shift-item';
        item.innerHTML = `
          <div>CLS: <span class="shift-value">${shift.value.toFixed(4)}</span></div>
          <div style="color: #666; margin-top: 4px;">Time: ${shift.timestamp.toFixed(0)}ms</div>
        `;
        shiftsList.appendChild(item);
      });
    } else {
      shiftsSection.style.display = 'none';
    }

    // Update API Calls section
    updateAPICalls(apiCalls || [], slowRequests || [], failedRequests || [], totalRequests || 0, apiAnalysis || {});
    
    // Update Memory Leak section
    if (memoryLeak) {
      updateMemoryLeak(memoryLeak);
    }
  }
  
  // Update Memory Leak display
  function updateMemoryLeak(memoryLeak) {
    const memorySection = document.getElementById('memorySection');
    const memoryUsage = document.getElementById('memoryUsage');
    const domNodeCount = document.getElementById('domNodeCount');
    const timerCount = document.getElementById('timerCount');
    const memoryPercent = document.getElementById('memoryPercent');
    const memoryStatus = document.getElementById('memoryStatus');
    const memoryWarnings = document.getElementById('memoryWarnings');
    const memoryWarningsList = document.getElementById('memoryWarningsList');
    const memoryHistorySection = document.getElementById('memoryHistorySection');
    
    if (!memoryLeak) {
      memorySection.style.display = 'none';
      return;
    }
    
    memorySection.style.display = 'block';
    
    // Update memory usage
    if (memoryLeak.memory) {
      const used = memoryLeak.memory.usedJSHeapSize;
      const total = memoryLeak.memory.totalJSHeapSize;
      const limit = memoryLeak.memory.jsHeapSizeLimit;
      const percent = (used / limit) * 100;
      
      memoryUsage.textContent = formatBytes(used);
      memoryPercent.textContent = percent.toFixed(1) + '%';
      
      // Update status
      if (percent > 90) {
        memoryStatus.textContent = '⚠️ Critical';
        memoryStatus.className = 'memory-status critical';
      } else if (percent > 80) {
        memoryStatus.textContent = '⚠️ High';
        memoryStatus.className = 'memory-status warning';
      } else if (memoryLeak.warnings && memoryLeak.warnings.length > 0) {
        memoryStatus.textContent = '⚠️ Issues Detected';
        memoryStatus.className = 'memory-status warning';
      } else {
        memoryStatus.textContent = '✓ Healthy';
        memoryStatus.className = 'memory-status healthy';
      }
    } else {
      memoryUsage.textContent = 'N/A';
      memoryPercent.textContent = 'N/A';
      memoryStatus.textContent = 'Not Available';
      memoryStatus.className = 'memory-status';
    }
    
    // Update DOM node count
    domNodeCount.textContent = memoryLeak.domNodes || 0;
    
    // Update timer count
    const totalTimers = (memoryLeak.timers?.timeouts || 0) + (memoryLeak.timers?.intervals || 0);
    timerCount.textContent = totalTimers + ' (' + (memoryLeak.timers?.timeouts || 0) + ' timeouts, ' + (memoryLeak.timers?.intervals || 0) + ' intervals)';
    
    // Update warnings
    if (memoryLeak.warnings && memoryLeak.warnings.length > 0) {
      memoryWarnings.style.display = 'block';
      memoryWarningsList.innerHTML = '';
      
      memoryLeak.warnings.forEach(warning => {
        const item = document.createElement('div');
        item.className = `memory-warning-item ${warning.severity}`;
        item.innerHTML = `
          <div class="warning-header">
            <span class="warning-icon">${warning.severity === 'high' ? '🔴' : '🟡'}</span>
            <span class="warning-type">${warning.type.replace('-', ' ').toUpperCase()}</span>
          </div>
          <div class="warning-message">${warning.message}</div>
        `;
        memoryWarningsList.appendChild(item);
      });
    } else {
      memoryWarnings.style.display = 'none';
    }
    
    // Update history chart (simple text representation)
    if (memoryLeak.history && memoryLeak.history.memory && memoryLeak.history.memory.length > 1) {
      memoryHistorySection.style.display = 'block';
      const chart = document.getElementById('memoryChart');
      const history = memoryLeak.history.memory;
      const maxMemory = Math.max(...history.map(h => h.used));
      const minMemory = Math.min(...history.map(h => h.used));
      const range = maxMemory - minMemory || 1;
      
      // Create simple bar chart representation
      let chartHTML = '<div class="chart-bars">';
      history.slice(-10).forEach((point, index) => {
        const height = ((point.used - minMemory) / range) * 100;
        const timeAgo = Math.round((Date.now() - point.timestamp) / 1000);
        chartHTML += `
          <div class="chart-bar-container" title="${formatBytes(point.used)} - ${timeAgo}s ago">
            <div class="chart-bar" style="height: ${height}%"></div>
          </div>
        `;
      });
      chartHTML += '</div>';
      chart.innerHTML = chartHTML;
    } else {
      memoryHistorySection.style.display = 'none';
    }
  }

  // Current active tab for API calls
  let activeApiTab = 'all';

  // Update API Calls display
  function updateAPICalls(apiCalls, slowRequests, failedRequests, totalRequests) {
    const apiSection = document.getElementById('apiSection');
    const totalApiCallsEl = document.getElementById('totalApiCalls');
    const slowApiCallsEl = document.getElementById('slowApiCalls');
    const failedApiCallsEl = document.getElementById('failedApiCalls');
    const apiList = document.getElementById('apiList');

    if (totalRequests > 0) {
      apiSection.style.display = 'block';
      totalApiCallsEl.textContent = totalRequests;
      slowApiCallsEl.textContent = slowRequests.length;
      failedApiCallsEl.textContent = failedRequests.length;

      // Filter API calls based on active tab
      let filteredCalls = apiCalls;
      if (activeApiTab === 'slow') {
        filteredCalls = apiCalls.filter(call => call.isSlow);
      } else if (activeApiTab === 'failed') {
        filteredCalls = apiCalls.filter(call => call.isFailed);
      }

      // Sort by duration (slowest first)
      filteredCalls.sort((a, b) => (b.duration || 0) - (a.duration || 0));

      // Display API calls
      apiList.innerHTML = '';
      if (filteredCalls.length === 0) {
        apiList.innerHTML = '<div style="text-align: center; color: #999; padding: 20px;">No API calls found</div>';
      } else {
        filteredCalls.slice(0, 20).forEach(call => {
          const item = document.createElement('div');
          item.className = `api-call-item ${call.isSlow ? 'slow' : ''} ${call.isFailed ? 'failed' : ''}`;
          
          const url = call.url.length > 60 ? call.url.substring(0, 60) + '...' : call.url;
          const method = (call.method || 'GET').toUpperCase();
          const status = call.status || 'pending';
          const duration = call.duration ? call.duration.toFixed(0) : '0';
          const requestSize = formatBytes(call.requestSize || 0);
          const responseSize = formatBytes(call.responseSize || 0);
          
          item.innerHTML = `
            <div class="api-call-header">
              <div style="display: flex; align-items: center; flex: 1; min-width: 0;">
                <span class="api-call-method ${method}">${method}</span>
                <span class="api-call-url" title="${call.url}">${url}</span>
              </div>
              <span class="api-call-status ${status >= 200 && status < 400 ? 'success' : 'error'}">${status}</span>
            </div>
            <div class="api-call-details">
              <div class="api-call-detail-item">
                <span>⏱️</span>
                <span class="api-call-duration ${call.isSlow ? 'slow' : ''}">${duration}ms</span>
              </div>
              <div class="api-call-detail-item">
                <span>⬆️</span>
                <span>${requestSize}</span>
              </div>
              <div class="api-call-detail-item">
                <span>⬇️</span>
                <span>${responseSize}</span>
              </div>
            </div>
          `;
          apiList.appendChild(item);
        });
      }
    } else {
      apiSection.style.display = 'none';
    }
  }

  // Format bytes to human readable
  function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (bytes / Math.pow(k, i)).toFixed(1) + ' ' + sizes[i];
  }

  // Setup API tab switching
  document.querySelectorAll('.api-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.api-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeApiTab = tab.dataset.tab;
      // Reload data to update filtered view
      loadCLSData();
    });
  });

  // Toggle visualization
  document.getElementById('toggleViz').addEventListener('click', () => {
    isVisualizing = !isVisualizing;
    const button = document.getElementById('toggleViz');
    const status = document.getElementById('vizStatus');
    
    chrome.tabs.sendMessage(currentTab.id, {
      type: 'TOGGLE_VISUALIZATION',
      enabled: isVisualizing
    }, (response) => {
      if (response && response.success) {
        status.textContent = isVisualizing ? 'Disable' : 'Enable';
        if (isVisualizing) {
          button.classList.add('active');
        } else {
          button.classList.remove('active');
        }
      }
    });
  });

  // Clear data
  document.getElementById('clearData').addEventListener('click', () => {
    chrome.tabs.sendMessage(currentTab.id, { type: 'CLEAR_DATA' }, (response) => {
      if (response && response.success) {
        loadCLSData(); // Reload to show cleared data
      }
    });
  });

  // Test visualization
  document.getElementById('testViz').addEventListener('click', () => {
    chrome.tabs.sendMessage(currentTab.id, { type: 'TEST_VISUALIZATION' }, (response) => {
      if (response && response.success) {
        console.log('Test visualization created');
      }
    });
  });

  // Setup API tab switching
  document.querySelectorAll('.api-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.api-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeApiTab = tab.dataset.tab;
      // Reload data to update filtered view
      loadCLSData();
    });
  });

  // Auto-refresh every 2 seconds
  setInterval(loadCLSData, 2000);

  // Show error message
  function showError(message) {
    const container = document.querySelector('.container');
    container.innerHTML = `
      <div style="text-align: center; padding: 40px 20px;">
        <div style="font-size: 48px; margin-bottom: 20px;">⚠️</div>
        <div style="color: #666; line-height: 1.6;">${message}</div>
      </div>
    `;
  }

})();


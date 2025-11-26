// Background service worker for Core Web Vitals Detector
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'UPDATE_BADGE') {
    const { score, count, lcp, fid, overallScore } = request;
    
    // Update badge text with CLS score
    chrome.action.setBadgeText({
      text: score,
      tabId: sender.tab?.id
    });
    
    // Update badge color based on overall Web Vitals score
    let color = '#4caf50'; // Green for good
    if (overallScore >= 66) {
      color = '#f44336'; // Red for poor
    } else if (overallScore >= 33) {
      color = '#ff9800'; // Orange for needs improvement
    }
    
    chrome.action.setBadgeBackgroundColor({
      color: color,
      tabId: sender.tab?.id
    });
  }
  
  return true;
});


# Core Web Vitals Detector Chrome Extension

A powerful Chrome extension that tracks all Core Web Vitals (CLS, LCP, FID) and visualizes layout shifts on web pages, with special support for React applications.

## 🎯 Features

- **Core Web Vitals Tracking**: Monitors CLS, LCP, and FID in real-time
- **Real-time CLS Detection**: Uses PerformanceObserver API to detect layout shifts as they happen
- **LCP (Largest Contentful Paint)**: Tracks when the largest content element is rendered
- **FID (First Input Delay)**: Measures interactivity by tracking first user input delay
- **Visual Highlighting**: Shows before/after positions of shifted elements with color-coded overlays
- **CLS Score Calculation**: Tracks cumulative layout shift score in real-time
- **Smart Suggestions**: Provides actionable suggestions for common CLS issues:
  - Add width/height attributes to images
  - Reserve space for ads
  - Avoid replacing text with images without dimensions
  - Reserve space for dynamically loaded content
- **React App Detection**: Automatically detects React applications
- **Beautiful UI**: Modern, gradient-based popup interface
- **Badge Indicator**: Shows CLS score in extension badge

## 📦 Installation

1. **Clone or download this repository**

2. **Open Chrome Extensions page**
   - Navigate to `chrome://extensions/`
   - Or go to Chrome Menu → More Tools → Extensions

3. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top right

4. **Load the extension**
   - Click "Load unpacked"
   - Select the `CLS` folder containing the extension files

5. **Add Icons** (Optional but recommended)
   - Create icon files (16x16, 48x48, 128x128 pixels) and place them in the `icons/` folder
   - Name them: `icon16.png`, `icon48.png`, `icon128.png`
   - If icons are missing, the extension will still work but without custom icons

## 🚀 Usage

1. **Navigate to any website** (especially React apps, e-commerce sites, news sites)

2. **Click the extension icon** in your Chrome toolbar

3. **View CLS metrics**:
   - Current CLS score (Good: <0.1, Needs Improvement: 0.1-0.25, Poor: >0.25)
   - Number of layout shifts detected
   - Recent shift history

4. **Enable Visualization**:
   - Click "Enable Visualization" button
   - Shifted elements will be highlighted with:
     - Red border: Current position
     - Blue dashed border: Previous position
     - CLS value label

5. **Review Suggestions**:
   - The extension automatically analyzes shifts and provides suggestions
   - Suggestions are prioritized (High/Medium)
   - Common issues include missing image dimensions, ad space, etc.

## 🎨 How It Works

### CLS Detection
- Uses the `PerformanceObserver` API with `layout-shift` type
- Filters out user-initiated shifts (using `hadRecentInput` flag)
- Tracks element positions before and after shifts

### Visualization
- Creates overlay divs to show shift positions
- Highlights elements with colored borders
- Auto-removes overlays after 3 seconds

### React Detection
- Checks for `window.React` or React DevTools hook
- Scans script tags for React references
- Shows React badge in popup when detected

### Suggestions Engine
- Analyzes shifted elements for common patterns:
  - Images without width/height attributes
  - Ad containers without reserved space
  - Text replaced with images
  - Dynamically inserted content

## 📊 Core Web Vitals Guidelines

### CLS (Cumulative Layout Shift)
- **Good**: < 0.1
- **Needs Improvement**: 0.1 - 0.25
- **Poor**: > 0.25

### LCP (Largest Contentful Paint)
- **Good**: < 2.5 seconds
- **Needs Improvement**: 2.5 - 4 seconds
- **Poor**: > 4 seconds

### FID (First Input Delay)
- **Good**: < 100 milliseconds
- **Needs Improvement**: 100 - 300 milliseconds
- **Poor**: > 300 milliseconds

## 🔧 Technical Details

### Files Structure
```
CLS/
├── manifest.json       # Extension manifest (Manifest V3)
├── content.js         # Content script for CLS detection
├── content.css        # Styles for visualization overlays
├── popup.html         # Popup UI HTML
├── popup.css          # Popup styling
├── popup.js           # Popup logic
├── background.js      # Background service worker
├── icons/             # Extension icons
└── README.md          # This file
```

### Permissions
- `activeTab`: Access to current tab for CLS detection
- `storage`: Store extension settings (future use)
- `<all_urls>`: Run on all websites

## 🐛 Troubleshooting

**Extension not detecting shifts?**
- Make sure the page has finished loading
- Some sites may block content scripts
- Try refreshing the page

**Visualization not working?**
- Click "Enable Visualization" button
- Make sure you're on a page with layout shifts
- Check browser console for errors

**React not detected?**
- React must be loaded before the extension detects it
- Try refreshing the page
- Some React apps may not expose global React object

## 🚧 Future Enhancements

- [ ] Export CLS data to JSON/CSV
- [ ] Historical CLS tracking
- [ ] Component-level CLS tracking for React
- [ ] Integration with Lighthouse
- [ ] Custom suggestion rules
- [ ] Shift timeline visualization

## 📝 License

MIT License - Feel free to use and modify as needed.

## 🙏 Credits

Built to help developers identify and fix CLS issues that impact user experience, especially on e-commerce, news, and travel sites.


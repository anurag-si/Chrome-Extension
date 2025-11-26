# Quick Installation Guide

## Step 1: Generate Icons (Optional)

1. Open `create-icons.html` in your browser
2. Click "Generate Icons" to preview
3. Click "Download All Icons" to download the icon files
4. Move the downloaded PNG files to the `icons/` folder

**Note:** The extension will work without custom icons, but Chrome will show a default icon.

## Step 2: Load Extension in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top-right corner)
3. Click **Load unpacked**
4. Select the `CLS` folder (the one containing `manifest.json`)
5. The extension should now appear in your extensions list

## Step 3: Test the Extension

1. Navigate to any website (try a React app, e-commerce site, or news site)
2. Click the CLS Detector icon in your Chrome toolbar
3. You should see the CLS score and metrics
4. Click "Enable Visualization" to see layout shifts highlighted

## Troubleshooting

**"Manifest file is missing or unreadable"**
- Make sure you selected the correct folder (the one with `manifest.json`)

**"Icons not found" warnings**
- This is normal if you haven't added icons yet
- The extension will still work, just without custom icons

**Extension not detecting shifts**
- Make sure the page has loaded completely
- Some sites may block content scripts
- Try refreshing the page

## Next Steps

- Test on different websites
- Enable visualization to see shifts in real-time
- Review suggestions for fixing CLS issues
- Check the README.md for more details


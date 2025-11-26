#!/usr/bin/env python3
"""
Simple icon generator for CLS Extension
Creates placeholder icons if PIL/Pillow is not available
"""

import os
import sys

try:
    from PIL import Image, ImageDraw
    HAS_PIL = True
except ImportError:
    HAS_PIL = False
    print("PIL/Pillow not found. Creating minimal placeholder icons...")

def create_icon(size, output_path):
    """Create an icon with gradient background and CLS indicator"""
    if HAS_PIL:
        # Create image with gradient
        img = Image.new('RGB', (size, size), color='#667eea')
        draw = ImageDraw.Draw(img)
        
        # Draw gradient effect (simplified)
        for i in range(size):
            ratio = i / size
            r = int(102 + (118 - 102) * ratio)  # 667eea to 764ba2
            g = int(126 + (75 - 126) * ratio)
            b = int(234 + (162 - 234) * ratio)
            draw.rectangle([(0, i), (size, i+1)], fill=(r, g, b))
        
        # Draw CLS indicator (up/down arrows)
        center_x, center_y = size // 2, size // 2
        arrow_size = size // 3
        line_width = max(2, size // 16)
        
        # Up arrow
        draw.polygon([
            (center_x, center_y - arrow_size),
            (center_x - arrow_size//2, center_y),
            (center_x + arrow_size//2, center_y)
        ], fill='white')
        
        # Down arrow
        draw.polygon([
            (center_x, center_y + arrow_size),
            (center_x - arrow_size//2, center_y),
            (center_x + arrow_size//2, center_y)
        ], fill='white')
        
        # Center dot
        dot_size = max(2, size // 20)
        draw.ellipse([
            center_x - dot_size, center_y - dot_size,
            center_x + dot_size, center_y + dot_size
        ], fill='white')
        
        img.save(output_path, 'PNG')
        print(f"Created {output_path}")
    else:
        # Create minimal placeholder - just a colored square
        # This is a fallback - user should install Pillow for better icons
        print(f"PIL not available. Please install Pillow: pip install Pillow")
        print(f"Or use create-icons.html in your browser")
        return False
    return True

def main():
    icons_dir = os.path.join(os.path.dirname(__file__), 'icons')
    os.makedirs(icons_dir, exist_ok=True)
    
    sizes = [16, 48, 128]
    success = True
    
    for size in sizes:
        output_path = os.path.join(icons_dir, f'icon{size}.png')
        if not create_icon(size, output_path):
            success = False
    
    if success:
        print("\n✅ Icons created successfully!")
        print(f"Icons saved to: {icons_dir}")
    else:
        print("\n⚠️  Could not create icons. Please:")
        print("   1. Install Pillow: pip install Pillow")
        print("   2. Or use create-icons.html in your browser")

if __name__ == '__main__':
    main()


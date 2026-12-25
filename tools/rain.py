"""blender -b --factory-startup --python-exit-code 1 -P tools/rain.py
Bake a periodic field of sessile water caps. RG = normal XY, B = height.
The game supplies the moving contact line, optics and local wetness.
"""
from pathlib import Path
import bpy
import numpy as np

N = 768
rng = np.random.default_rng(46)
height = np.zeros((N, N), np.float32)


def cap(x, y, radius, stretch):
    # Offset lobes converge into one meniscus after the smoothing pass.
    m = int(np.ceil(radius * stretch * 1.3))
    j, i = np.mgrid[-m:m+1, -m:m+1]
    u = (i - x % 1) / radius
    v = (j - y % 1) / (radius * stretch)
    u += v * rng.uniform(-.24, .24) + .09 * v**2
    profile = np.maximum(0, 1 - u*u - v*v)**.72
    index = (j + int(np.floor(y))) % N, (i + int(np.floor(x))) % N
    height[index] = np.maximum(height[index], radius * profile)


for _ in range(2300):
    x, y = rng.random(2) * N
    r = 1.2 + 7.3 * rng.random()**3
    cap(x, y, r, rng.uniform(1, 1.55))
    if r > 5:
        for k in range(rng.integers(1, 7)):
            cap(x + r*.45*np.sin(k*.7), y + k*r*.65,
                r*rng.uniform(.24, .71), 1.45)

for axis in (0, 1):
    height = .5*height + .25*(np.roll(height, 1, axis)+np.roll(height, -1, axis))
dx, dy = [(np.roll(height, 1, a)-np.roll(height, -1, a))*.5 for a in (1, 0)]
factor = .5 / np.sqrt(dx*dx + dy*dy + .58)
rgba = np.stack([.5+dx*factor, .5+dy*factor, height/9, np.ones_like(height)], -1)
img = bpy.data.images.new('Rain caps', width=N, height=N, is_data=True)
img.pixels.foreach_set(rgba.astype('f').ravel())
img.file_format = 'PNG'
img.filepath_raw = str(Path(__file__).resolve().parents[1]/'data/rain-caps.png')
img.save()

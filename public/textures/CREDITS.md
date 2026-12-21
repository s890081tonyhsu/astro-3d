# Texture credits

Planet, Sun and Saturn ring textures are from [Solar System Scope](https://www.solarsystemscope.com/textures/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They are based on NASA mission data. Solar System Scope saturates the colors slightly and fills unmapped areas.

Files were renamed to the body id (`saturn_ring` for the ring). No other changes were made.

| File              | Original file              |
| ----------------- | -------------------------- |
| `sun.jpg`         | `2k_sun.jpg`               |
| `mercury.jpg`     | `2k_mercury.jpg`           |
| `venus.jpg`       | `2k_venus_atmosphere.jpg`  |
| `earth.jpg`       | `2k_earth_daymap.jpg`      |
| `mars.jpg`        | `2k_mars.jpg`              |
| `jupiter.jpg`     | `2k_jupiter.jpg`           |
| `saturn.jpg`      | `2k_saturn.jpg`            |
| `uranus.jpg`      | `2k_uranus.jpg`            |
| `neptune.jpg`     | `2k_neptune.jpg`           |
| `saturn_ring.png` | `2k_saturn_ring_alpha.png` |

## Star map

`starmap.jpg` is from [Deep Star Maps 2020](https://science.nasa.gov/svs/deep-star-maps-2020/) by NASA/Goddard Scientific Visualization Studio. SVS content is in the public domain. The NASA media guidelines ask users to credit NASA as the source and not to imply NASA endorsement. The star data include Gaia DR2 (ESA).

The file was converted from `starmap_2020_4k.exr` (4096×2048) to JPEG with the sRGB transfer function. The pixel values were not changed:

```sh
ffmpeg -apply_trc iec61966_2_1 -i starmap_2020_4k.exr -pix_fmt yuvj444p -q:v 4 starmap.jpg
```

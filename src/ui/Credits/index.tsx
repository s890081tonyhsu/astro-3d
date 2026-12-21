type Props = {
  className?: string;
};

/**
 * Attribution the CC BY 4.0 textures require, and NASA's credit for the public-domain star map and
 * spacecraft models.
 * File-level details are in public/textures/CREDITS.md and public/models/CREDITS.md.
 */
export function Credits({ className }: Props) {
  return (
    <p className={className}>
      貼圖：
      <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
        Solar System Scope
      </a>
      （
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
        CC BY 4.0
      </a>
      ）；星空：
      <a href="https://science.nasa.gov/svs/deep-star-maps-2020/" target="_blank" rel="noreferrer">
        NASA/Goddard SVS
      </a>
      ；探測器模型：
      <a href="https://science.nasa.gov/3d-resources/" target="_blank" rel="noreferrer">
        NASA
      </a>
    </p>
  );
}

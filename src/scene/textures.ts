/** A file under public/textures. BASE_URL keeps it working when the site is served from a subpath. */
export function textureUrl(file: string): string {
  return `${import.meta.env.BASE_URL}textures/${file}`;
}

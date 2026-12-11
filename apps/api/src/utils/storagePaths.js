// Saca la ruta dentro del bucket a partir de la URL guardada en la base.
// Acepta URL públicas (/object/public/<bucket>/…) y firmadas (/object/sign/<bucket>/…?token=…).
export function rutaEnBucket(url, bucket) {
  if (typeof url !== "string" || !url) return null;

  for (const tipo of ["public", "sign"]) {
    const marca = `/object/${tipo}/${bucket}/`;
    const i = url.indexOf(marca);
    if (i === -1) continue;
    const ruta = url.slice(i + marca.length).split("?")[0];
    try {
      return decodeURIComponent(ruta) || null;
    } catch {
      return null;
    }
  }
  return null;
}

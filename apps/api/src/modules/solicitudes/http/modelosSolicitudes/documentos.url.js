import { supabaseAdmin as supabase } from "../../../../config/supabaseClient.js";

const BUCKET_NAME = "documento";

export async function firmarUrlDocumento(urlORuta, expiresIn = 3600) {
  if (urlORuta == null || urlORuta === "") return urlORuta;

  try {
    const value = String(urlORuta);
    const bucketMarker = `/${BUCKET_NAME}/`;
    const markerIndex = value.indexOf(bucketMarker);
    const isUrl = /^[a-z][a-z\d+.-]*:\/\//i.test(value);
    const rutaRelativa =
      isUrl && markerIndex !== -1
        ? decodeURIComponent(value.slice(markerIndex + bucketMarker.length).split(/[?#]/)[0])
        : value;

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(rutaRelativa, expiresIn);

    if (error || !data?.signedUrl) {
      console.error(
        "No se pudo firmar el documento:",
        error?.message || "URL firmada no disponible",
      );
      return null;
    }

    return data.signedUrl;
  } catch (error) {
    console.error("No se pudo firmar el documento:", error?.message || error);
    return null;
  }
}

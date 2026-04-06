import { useEffect, useState } from "react";

export const useGoogleMapsSDK = () => {
  const [loaded, setLoaded] = useState(
    typeof window !== "undefined" && !!window.google?.maps
  );

  useEffect(() => {
    if (loaded) return;

    const existingScript = document.querySelector(
      'script[src*="maps.googleapis.com"]'
    );
    if (existingScript) {
      existingScript.addEventListener("load", () => setLoaded(true));
      return;
    }

    const key = import.meta.env.VITE_GOOGLE_PLACES_API_KEY;
    console.log("[useGoogleMapsSDK] key presente:", !!key, "| primeros 8 chars:", key?.slice(0, 8));
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => setLoaded(true);
    document.head.appendChild(script);
  }, []);

  return loaded;
};

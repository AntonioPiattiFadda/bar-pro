const geoapifyKey = import.meta.env.VITE_APP_GEOAPIFY_API_KEY;

export const autoCompleteAddress = async (address: string) => {
  const response = await fetch(
    `https://api.geoapify.com/v1/geocode/autocomplete?text=${address}&apiKey=${geoapifyKey}&filter=countrycode:ar`,
    { method: "GET" }
  );
  const data = await response.json();
  return data;
};

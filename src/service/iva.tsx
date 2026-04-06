import { supabase } from ".";


export const getIva = async () => {
  const { data: ivas, error } = await supabase
    .from("iva")
    .select("*")

  if (error) {
    throw new Error(error.message);
  }

  return { ivas, error };
};


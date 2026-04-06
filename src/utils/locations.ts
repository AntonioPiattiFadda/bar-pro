export const formatLocationType = (type: string): string => {
  const map: Record<string, string> = {
    STORE: "Tienda",
    STOCKROOM: "Depósito",
    STOCK_ROOM: "Depósito",
  };
  return map[type] ?? type;
};

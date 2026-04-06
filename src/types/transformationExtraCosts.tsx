export type TransformationExtraCost = {
  transformation_extra_cost_id: number;
  transformation_id: number;
  extra_cost_preset_id: number | null;
  extra_cost_name: string;
  cost_per_unit: number;
};

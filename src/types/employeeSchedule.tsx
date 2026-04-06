// day_of_week: 0 = lunes … 6 = domingo
export interface EmployeeSchedule {
  id: string;
  user_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  effective_from: string;
  effective_to: string | null;
  created_at: string;
}

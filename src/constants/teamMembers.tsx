import type { EmployeeDetails } from "@/types/employeeDetails";
import type { UserProfile } from "@/types/users";

export const emptyUser: UserProfile = {
    id: "",
    email: "",
    password: "",
    role: "",
    full_name: "",
    phone: "",
    address: "",
    created_at: "",
    updated_at: "",
    deleted_at: "",
    is_verified: false,
    short_code: null,
};

export const emptyEmployeeDetails: Omit<EmployeeDetails, "user_id" | "created_at" | "updated_at"> = {
    job_position: null,
    contract_start: null,
    contract_end: null,
};
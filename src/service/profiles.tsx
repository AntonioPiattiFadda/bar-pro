/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  getLocalStorage,
  removeLocalStorage,
  setLocalStorage,
} from "@/utils/localStorageUtils";
import { getUserId, supabase } from ".";
import type { UserProfile } from "@/types/users";
import { store } from "@/stores/store";

export const insertNewAdminUser = async (email: string, userUid: string, organizationName: string) => {
  const { data, error } = await supabase.rpc("create_organization_with_owner", {
    p_user_id: userUid,
    p_email: email,
    p_organization_name: organizationName,
  });

  if (error) {
    return { error };
  }

  return { data };
};

export const checkUserExists = async (email: string) => {
  const { data } = await supabase
    .from("users")
    .select("id")
    .eq("email", email)
    .single();

  return { userExists: data !== null };
};

export async function createNewUser(email: string, password: string) {
  try {
    const { userExists } = await checkUserExists(email);

    if (userExists) {
      const error = new Error("");
      error.message = "El email ya está en uso";
      error.name = "ConflictError";
      throw error;
    }

    const {
      data: { session: adminSession },
    } = await supabase.auth.getSession();

    if (!adminSession) {
      const error = new Error("");
      error.message =
        "No hay sesión activa de administrador, intenta hacer el login nuevamente";
      throw error;
    }

    const authSessionStorage = {
      access_token: adminSession.access_token,
      refresh_token: adminSession.refresh_token,
    };

    setLocalStorage("authSession", authSessionStorage);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    interface AuthSession {
      access_token: string;
      refresh_token: string;
    }

    const authSession = getLocalStorage("authSession") as AuthSession | null;
    removeLocalStorage("authSession");

    if (
      authSession &&
      typeof authSession.access_token === "string" &&
      typeof authSession.refresh_token === "string"
    ) {
      try {
        await supabase.auth.setSession({
          access_token: authSession.access_token,
          refresh_token: authSession.refresh_token,
        });
      } catch (error) {
        console.error("Error restoring admin session:", error);
      }
    }

    if (error) {
      return {
        error: error,
        data: null,
      };
    }

    if (!data.user) {
      return {
        error: { message: "No se pudo crear el usuario." },
        data: null,
      };
    }

    return {
      data: data.user,
      error: null,
    };
  } catch (error) {
    console.error("Error creating new user:", error);
    throw error;
  }
}

export const getParentUserId = async (userId: string) => {
  const { data: user, error } = await supabase
    .from("users")
    .select("organization_id")
    .eq("id", userId)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return user?.organization_id;
};

export const getOrganizationId = async () => {
  const organizationIdFromStore = store.getState().user.organization_id;
  if (organizationIdFromStore) {
    return organizationIdFromStore;
  }

  const userId = await getUserId();
  const { data: userData, error } = await supabase
    .from("users")
    .select("organization_id")
    .eq("id", userId)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return userData.organization_id;
};

// const getOrganizationId = async (storeId: number) => {
//   const { data: store, error } = await supabase
//     .from("stores")
//     .select("organization_id")
//     .eq("store_id", storeId)
//     .single();

//   if (error) {
//     throw new Error(error.message);
//   }

//   return store?.organization_id;
// };

export const getUserTeamMembers = async () => {
  const organizationId = await getOrganizationId();

  const { data: teamMembers, error } = await supabase
    .from("users")
    .select("*, employee_details(*), employee_schedules(id), employee_biometrics(id)")
    .eq("organization_id", organizationId)
    .is("deleted_at", null);

  if (error) {
    throw new Error(error.message);
  }

  return { teamMembers, error };
};

// Intenta sign in con las credenciales del empleado para recuperar su auth userId,
// restaurando la sesión del admin antes de retornar.
const recoverAuthUserId = async (email: string, password: string): Promise<string | null> => {
  const {
    data: { session: adminSession },
  } = await supabase.auth.getSession();

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (adminSession) {
    await supabase.auth.setSession({
      access_token: adminSession.access_token,
      refresh_token: adminSession.refresh_token,
    });
  }

  if (error || !data.user) return null;
  return data.user.id;
};

export const createTeamMember = async (
  newUserData: Omit<UserProfile, "id" | "is_verified">
) => {
  const organizationId = await getOrganizationId();

  let userId: string | undefined;

  const { error: createUserError, data: user } = await createNewUser(
    newUserData.email,
    newUserData.password
  );

  if (createUserError) {
    // Si el auth user ya existe pero no tiene registro en public.users,
    // hacemos sign in para obtener el userId y continuamos con el insert.
    const isAlreadyInAuth =
      createUserError.message.toLowerCase().includes("already registered") ||
      createUserError.message.toLowerCase().includes("already been registered") ||
      createUserError.message.toLowerCase().includes("email already");

    if (!isAlreadyInAuth) {
      throw new Error(createUserError.message);
    }

    const recoveredId = await recoverAuthUserId(newUserData.email, newUserData.password);
    if (!recoveredId) {
      throw new Error(
        "El email ya existe en el sistema pero las credenciales no coinciden."
      );
    }
    userId = recoveredId;
  } else {
    userId = user?.id;
  }

  if (!userId) {
    throw new Error("No se pudo obtener el ID del usuario.");
  }

  const { error: insertError } = await supabase
    .from("users")
    .insert({
      id: userId,
      email: newUserData.email,
      full_name: newUserData.full_name,
      role: newUserData.role || "EMPLOYEE",
      organization_id: organizationId,
      phone: newUserData.phone ?? null,
      is_verified: false,
    });

  if (insertError) {
    throw new Error(insertError.message);
  }

  return { userId };
};

export const getUserDataByUid = async () => {
  const uid = await getUserId();
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", uid)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return { data, error };
};

export const getTeamMemberDataById = async (uid: string) => {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", uid)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return { data, error };
};

export const editTeamMember = async (
  newUserData: any,
  employeeDetails?: { job_position?: string | null; contract_start?: string | null; contract_end?: string | null }
) => {
  const { data, error } = await supabase
    .from("users")
    .update({ ...newUserData })
    .eq("id", newUserData.id)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  if (employeeDetails) {
    const { error: detailsError } = await supabase
      .from("employee_details")
      .upsert({
        user_id: newUserData.id,
        ...employeeDetails,
        updated_at: new Date().toISOString(),
      });

    if (detailsError) {
      throw new Error(detailsError.message);
    }
  }

  return { data };
};

// =============================================================================
// employee_details
// =============================================================================

export const getEmployeeDetails = async (userId: string) => {
  const { data, error } = await supabase
    .from("employee_details")
    .select("*")
    .eq("user_id", userId)
    .single();

  if (error && error.code !== "PGRST116") throw new Error(error.message);
  return data;
};

export const upsertEmployeeDetails = async (
  userId: string,
  details: { job_position?: string | null; contract_start?: string | null; contract_end?: string | null }
) => {
  const { error } = await supabase
    .from("employee_details")
    .upsert({ user_id: userId, ...details, updated_at: new Date().toISOString() });

  if (error) throw new Error(error.message);
};

// =============================================================================
// employee_schedules
// =============================================================================

export const getEmployeeSchedules = async (userId: string) => {
  const { data, error } = await supabase
    .from("employee_schedules")
    .select("*")
    .eq("user_id", userId)
    .is("effective_to", null)
    .order("day_of_week")
    .order("start_time");

  if (error) throw new Error(error.message);
  return data ?? [];
};

export const createEmployeeSchedule = async (
  userId: string,
  schedule: { day_of_week: number; start_time: string; end_time: string }
) => {
  const { error } = await supabase
    .from("employee_schedules")
    .insert({ user_id: userId, ...schedule });

  if (error) throw new Error(error.message);
};

export const deleteEmployeeSchedule = async (id: string) => {
  const { error } = await supabase
    .from("employee_schedules")
    .delete()
    .eq("id", id);

  if (error) throw new Error(error.message);
};

// =============================================================================
// employee_biometrics
// =============================================================================

export const getEmployeeBiometrics = async (userId: string) => {
  const { data, error } = await supabase
    .from("employee_biometrics")
    .select("*")
    .eq("user_id", userId);

  if (error) throw new Error(error.message);
  return data ?? [];
};

export const createEmployeeBiometric = async (userId: string, biometricType: string) => {
  const { error } = await supabase
    .from("employee_biometrics")
    .insert({ user_id: userId, biometric_type: biometricType, is_active: true });

  if (error) throw new Error(error.message);
};

export const toggleEmployeeBiometric = async (id: string, isActive: boolean) => {
  const { error } = await supabase
    .from("employee_biometrics")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) throw new Error(error.message);
};

export const deleteTeamMember = async (id: string) => {
  const { data, error } = await supabase
    .from("users")
    .update({ deleted_at: new Date() })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return { data, error };
};

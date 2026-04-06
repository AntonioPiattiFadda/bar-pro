import { supabase } from "./index";
import type { Terminal } from "@/types/terminals";
import type { TerminalSession } from "@/types/terminalSession";

// Re-export from types so consumers import from one place
export type { Terminal as TerminalNode };

export type TerminalSessionInfo = Pick<TerminalSession, "terminal_id" | "opened_at" | "closed_at"> & {
    full_name: string | null;
    email: string | null;
};

export const getOpenTerminalSessions = async (orgId: string): Promise<TerminalSessionInfo[]> => {
    const { data, error } = await supabase
        .from("terminal_sessions")
        .select("terminal_id, opened_at, closed_at, users!opened_by_user_id(full_name, email)")
        .eq("organization_id", orgId)
        .eq("status", "OPEN");

    if (error) throw new Error(error.message);

    return (data ?? []).map((row) => {
        const user = Array.isArray(row.users) ? row.users[0] : row.users;
        return {
            terminal_id: row.terminal_id,
            opened_at: row.opened_at,
            closed_at: row.closed_at ?? null,
            full_name: (user as { full_name: string | null; email: string | null } | null)?.full_name ?? null,
            email: (user as { full_name: string | null; email: string | null } | null)?.email ?? null,
        };
    });
};

export const getLastClosedTerminalSessions = async (orgId: string): Promise<TerminalSessionInfo[]> => {
    const { data, error } = await supabase
        .from("terminal_sessions")
        .select("terminal_id, opened_at, closed_at, users!opened_by_user_id(full_name, email)")
        .eq("organization_id", orgId)
        .eq("status", "CLOSED")
        .order("closed_at", { ascending: false });

    if (error) throw new Error(error.message);

    // Keep only the most recent closed session per terminal
    const seen = new Set<number>();
    const result: TerminalSessionInfo[] = [];
    for (const row of data ?? []) {
        if (!seen.has(row.terminal_id)) {
            seen.add(row.terminal_id);
            const user = Array.isArray(row.users) ? row.users[0] : row.users;
            result.push({
                terminal_id: row.terminal_id,
                opened_at: row.opened_at,
                closed_at: row.closed_at ?? null,
                full_name: (user as { full_name: string | null; email: string | null } | null)?.full_name ?? null,
                email: (user as { full_name: string | null; email: string | null } | null)?.email ?? null,
            });
        }
    }
    return result;
};

export const createTerminalForLocation = async (
    orgId: string,
    locationId: number,
    name: string,
    isMaster: boolean
) => {
    const { error } = await supabase.rpc("create_terminal", {
        p_organization_id: orgId,
        p_location_id: locationId,
        p_name: name,
        p_is_master: isMaster,
    });
    if (error) throw new Error(error.message);
};

export const updateTerminal = async (
    terminalId: number,
    formData: { name: string; is_master: boolean },
    previousMasterId?: number
) => {
    if (formData.is_master && previousMasterId && previousMasterId !== terminalId) {
        const { error: demoteError } = await supabase
            .from("terminals")
            .update({ is_master: false })
            .eq("terminal_id", previousMasterId);
        if (demoteError) throw new Error(demoteError.message);
    }

    const { error } = await supabase
        .from("terminals")
        .update(formData)
        .eq("terminal_id", terminalId);
    if (error) throw new Error(error.message);
};

export const deleteTerminal = async (terminalId: number) => {
    const { error } = await supabase
        .from("terminals")
        .update({ deleted_at: new Date().toISOString() })
        .eq("terminal_id", terminalId);
    if (error) throw new Error(error.message);
};

export const updateTerminalMpPointDevice = async (terminalId: number, deviceId: string | null) => {
    const { error } = await supabase
        .from("terminals")
        .update({ mp_point_device_id: deviceId })
        .eq("terminal_id", terminalId);
    if (error) throw new Error(error.message);
};

export const updateTerminalMpPos = async (
    terminalId: number,
    data: {
        mp_pos_id: string | null;
        mp_pos_external_id: string | null;
        mp_qr_uuid: string | null;
        mp_qr_image_url: string | null;
    }
) => {
    const { error } = await supabase
        .from("terminals")
        .update(data)
        .eq("terminal_id", terminalId);
    if (error) throw new Error(error.message);
};

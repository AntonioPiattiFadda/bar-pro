export interface Terminal {
    terminal_id: number;
    organization_id: string;
    name: string;
    created_at: string;
    deleted_at: string | null;
    updated_at: string;
    location_id: number | null;
    is_master: boolean;
    mp_point_device_id: string | null;
    mp_pos_id: string | null;
    mp_pos_external_id: string | null;
    mp_qr_uuid: string | null;
    mp_qr_image_url: string | null;
}

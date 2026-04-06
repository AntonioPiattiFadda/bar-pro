import { OrgNodeGraph } from "@/components/admin/organization/OrgNodeGraph";
import type { RootState } from "@/stores/store";
import { useSelector } from "react-redux";

export const OrganizationContainer = () => {
    const orgId = useSelector((state: RootState) => state.user.organization_id);

    if (!orgId) return null;

    return (
        <>
            <OrgNodeGraph orgId={orgId} />
            {/* {import.meta.env.DEV && <MpContainer orgId={orgId} />} */}
        </>

    );
};

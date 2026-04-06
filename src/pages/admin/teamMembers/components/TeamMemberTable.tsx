import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EditTeamMemberBtn } from "./EditTeamMemberBtn";
import { deleteTeamMember } from "@/service/profiles";
import type { UserProfile } from "@/types/users";
import { DeleteTableElementPopUp } from "@/components/admin/deleteTableElementPopUp";
import { SectionStatusBadge } from "./SectionStatusBadge";
import { ContractModal } from "./ContractModal";
import { ScheduleModal } from "./ScheduleModal";
import { BiometricModal } from "./BiometricModal";
import { useState } from "react";

interface TeamMemberTableProps {
  teamMembers: UserProfile[];
}

type ModalType = "contract" | "schedule" | "biometric";

interface ActiveModal {
  memberId: string;
  memberName: string;
  type: ModalType;
}

const hasContract = (member: UserProfile) => {
  const d = member.employee_details?.[0];
  return !!(d?.job_position || d?.contract_start);
};

const hasSchedule = (member: UserProfile) =>
  (member.employee_schedules?.length ?? 0) > 0;

const hasBiometric = (member: UserProfile) =>
  (member.employee_biometrics?.length ?? 0) > 0;

export const TeamMemberTable = ({ teamMembers }: TeamMemberTableProps) => {
  const [activeModal, setActiveModal] = useState<ActiveModal | null>(null);

  const openModal = (member: UserProfile, type: ModalType) =>
    setActiveModal({ memberId: member.id, memberName: member.full_name, type });

  const closeModal = () => setActiveModal(null);

  return (
    <>
      <div className="rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Acciones</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Cargo</TableHead>
              <TableHead>Contrato</TableHead>
              <TableHead>Horario</TableHead>
              <TableHead>Biometría</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {teamMembers.length > 0 ? (
              teamMembers.map((member) => (
                <TableRow key={member.id}>
                  <TableCell>
                    <EditTeamMemberBtn id={member.id} />
                    <DeleteTableElementPopUp
                      elementId={member.id}
                      elementName={member.full_name}
                      deleteFn={async (id: string | number) => {
                        await deleteTeamMember(String(id));
                      }}
                      queryKey={["team-members"]}
                      successMsgDescription="El miembro de equipo ha sido eliminado correctamente."
                      errorMsgDescription="No se pudo eliminar el miembro de equipo."
                    />
                  </TableCell>
                  <TableCell>{member.full_name}</TableCell>
                  <TableCell>{member.email}</TableCell>
                  <TableCell>
                    {member.employee_details?.[0]?.job_position ?? "—"}
                  </TableCell>
                  <TableCell>
                    <SectionStatusBadge
                      label="Contrato"
                      isConfigured={hasContract(member)}
                      onClick={() => openModal(member, "contract")}
                    />
                  </TableCell>
                  <TableCell>
                    <SectionStatusBadge
                      label="Horario"
                      isConfigured={hasSchedule(member)}
                      onClick={() => openModal(member, "schedule")}
                    />
                  </TableCell>
                  <TableCell>
                    <SectionStatusBadge
                      label="Biometría"
                      isConfigured={hasBiometric(member)}
                      onClick={() => openModal(member, "biometric")}
                    />
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="text-center">
                  No hay miembros en el equipo.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {activeModal && (
        <>
          <ContractModal
            memberId={activeModal.memberId}
            memberName={activeModal.memberName}
            open={activeModal.type === "contract"}
            onClose={closeModal}
          />
          <ScheduleModal
            memberId={activeModal.memberId}
            memberName={activeModal.memberName}
            open={activeModal.type === "schedule"}
            onClose={closeModal}
          />
          <BiometricModal
            memberId={activeModal.memberId}
            memberName={activeModal.memberName}
            open={activeModal.type === "biometric"}
            onClose={closeModal}
          />
        </>
      )}
    </>
  );
};

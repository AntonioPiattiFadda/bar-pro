import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getMpIntegrationCredentials } from "@/service/integrationCredentials";
import {
  setMpCredentials,
  listMpStores,
  listMpPos,
  listMpPointDevices,
  editMpStore,
  deleteMpStore,
  editMpPos,
  deleteMpPos,
  setMpPointMode,
} from "@/service/mercadoPago";
import type { MpStore, MpPosItem } from "@/types/integrations/mercadoPago/mercadoPago";
import { MpIntegrationView } from "./MpIntegrationView";

interface Props {
  orgId: string;
}

export const MpContainer = ({ orgId }: Props) => {
  const queryClient = useQueryClient();

  const { data: mpCreds } = useQuery({
    queryKey: ["mp-integration-credentials", orgId],
    queryFn: () => getMpIntegrationCredentials(orgId),
    enabled: !!orgId,
  });

  // console.log("MP Creds:", mpCreds);

  useEffect(() => {
    if (mpCreds) setMpCredentials(mpCreds);
  }, [mpCreds]);

  const credentialsLoaded = !!(mpCreds?.access_token && mpCreds?.user_id);

  const { data: storesResult, isLoading: isLoadingStores } = useQuery({
    queryKey: ["mp-stores", orgId],
    queryFn: listMpStores,
    enabled: credentialsLoaded,
    retry: false,
  });

  console.log("MP Stores:", storesResult);

  const { data: posResult, isLoading: isLoadingPos } = useQuery({
    queryKey: ["mp-pos", orgId],
    queryFn: () => listMpPos(),
    enabled: credentialsLoaded,
    retry: false,
  });

  console.log("MP POS:", posResult);

  //NOTE todo lo que sigue tiene lógica si con el point puedo usar los qr para mostrador o generarQr

  // mpPosConfig en base de datos

  // Asociarle location y terminal (terminal con una tabla intermedia )

  // [
  //     {
  //       user_id: 1448646537,
  //       name: 'Caja - Deposito',
  //       fixed_amount: false,
  //       category: 621102,
  //       external_id: 'PCP1774472525125',
  //       id: 128008223,
  //       qr: {
  //         image: 
  //           'https://www.mercadopago.com/instore/merchant/qr/128008223/78d79fbebf534f75969be39cacdd18d2c07d462fb0c44fa3911f4b807990dc50.png',
  //         template_document: 
  //           'https://www.mercadopago.com/instore/merchant/qr/128008223/template_78d79fbebf534f75969be39cacdd18d2c07d462fb0c44fa3911f4b807990dc50.pdf',
  //         template_image: 
  //           'https://www.mercadopago.com/instore/merchant/qr/128008223/template_78d79fbebf534f75969be39cacdd18d2c07d462fb0c44fa3911f4b807990dc50.png'
  //       },
  //       date_created: '2026-03-25T21:02:06.000-04:00',
  //       date_last_updated: '2026-03-26T18:20:04.000-04:00'
  //     },

  const { data: devicesData, isLoading: isLoadingDevices } = useQuery({
    queryKey: ["mp-point-devices", orgId],
    queryFn: () => listMpPointDevices(),
    enabled: credentialsLoaded,
    retry: false,
  });

  // console.log("MP Devices:", devicesData);

  //mpDevices en base de datos (location_id y terminal_id ) terminal con una tabla intermedia + color para identificarlo y un integrationCredentialsId

  // deviceId
  // color
  // integrationCredentialsId
  // locationId
  // terminalId

  // [
  //   {
  //     id: 'NEWLAND_N950__N950NCBB01875716',
  //     pos_id: 0,
  //     store_id: '',
  //     external_pos_id: '',
  //     operating_mode: 'STANDALONE'
  //   }
  // ]

  const refetchAll = () => {
    queryClient.invalidateQueries({ queryKey: ["mp-stores", orgId] });
    queryClient.invalidateQueries({ queryKey: ["mp-pos", orgId] });
    queryClient.invalidateQueries({ queryKey: ["mp-point-devices", orgId] });
  };

  const stores = (storesResult && "stores" in storesResult ? storesResult.stores : []) as MpStore[];
  const pos = (posResult && "pos" in posResult ? posResult.pos : []) as MpPosItem[];
  const rawDevices = (devicesData ?? []) as { id: string; operating_mode: string; pos_id?: string; store_id?: string }[];
  const posById = new Map(pos.map((p) => [p.id, p]));
  const devices = rawDevices.map((d) => ({
    ...d,
    hasQr: d.pos_id ? !!(posById.get(String(d.pos_id))?.uuid) : false,
  }));

  return (
    <MpIntegrationView
      isConnected={credentialsLoaded}
      userId={mpCreds?.user_id}
      stores={stores}
      pos={pos}
      devices={devices}
      isLoadingStores={isLoadingStores}
      isLoadingPos={isLoadingPos}
      isLoadingDevices={isLoadingDevices}
      onEditStore={(id, data) => editMpStore(id, data).then(refetchAll)}
      onDeleteStore={(id) => deleteMpStore(id).then(refetchAll)}
      onEditPos={(id, data) => editMpPos(id, data).then(refetchAll)}
      onDeletePos={(id) => deleteMpPos(id).then(refetchAll)}
      onSetDeviceMode={(id, mode) => setMpPointMode(id, mode).then(refetchAll)}
    />
  );
};

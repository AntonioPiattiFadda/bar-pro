import { useState } from "react";
import { Store, CreditCard, QrCode, MapPin, Hash, Wifi, WifiOff, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { MpStore, MpPosItem } from "@/types/integrations/mercadoPago/mercadoPago";

const MP_BLUE = "#009ee3";
type PointDevice = { id: string; operating_mode: string; pos_id?: string; store_id?: string; hasQr?: boolean };

// ── MP Logo ───────────────────────────────────────────────────────────────────
const MpLogo = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <rect width="48" height="48" rx="10" fill={MP_BLUE} />
    <text x="50%" y="54%" dominantBaseline="middle" textAnchor="middle"
      fill="white" fontSize="18" fontWeight="800" fontFamily="sans-serif">
      MP
    </text>
  </svg>
);

// ── Action buttons ─────────────────────────────────────────────────────────────
const ActionBtns = ({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) => (
  <div className="flex items-center gap-1 shrink-0">
    <button onClick={onEdit} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
      <Pencil className="h-3.5 w-3.5" />
    </button>
    <button onClick={onDelete} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors">
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  </div>
);

// ── Confirm delete dialog ──────────────────────────────────────────────────────
const ConfirmDialog = ({
  open, label, onConfirm, onCancel, loading,
}: {
  open: boolean; label: string; onConfirm: () => void; onCancel: () => void; loading: boolean;
}) => (
  <Dialog open={open} onOpenChange={(v) => !v && onCancel()}>
    <DialogContent className="max-w-xs">
      <DialogHeader>
        <DialogTitle className="text-sm">¿Eliminar {label}?</DialogTitle>
      </DialogHeader>
      <p className="text-xs text-muted-foreground">Esta acción no se puede deshacer en MP.</p>
      <DialogFooter className="gap-2">
        <Button variant="outline" size="sm" onClick={onCancel} disabled={loading}>Cancelar</Button>
        <Button variant="destructive" size="sm" onClick={onConfirm} disabled={loading}>
          {loading ? "Eliminando..." : "Eliminar"}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

// ── Edit Store dialog ──────────────────────────────────────────────────────────
const EditStoreDialog = ({
  store, open, onClose, onSave,
}: {
  store: MpStore | null; open: boolean; onClose: () => void;
  onSave: (id: string, data: { name?: string; street_name?: string }) => Promise<void>;
}) => {
  const [name, setName] = useState(store?.name ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!store) return;
    setLoading(true); setError(null);
    try {
      await onSave(store.id, { name: name.trim() });
      onClose();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle className="text-sm">Editar sucursal</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Nombre</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} className="h-8 text-sm" />
          </div>
          {store && (
            <p className="text-[10px] text-gray-400 font-mono">ID: {store.id}</p>
          )}
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>Cancelar</Button>
          <Button size="sm" onClick={handleSave} disabled={loading || !name.trim()}>
            {loading ? "Guardando..." : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ── Edit POS dialog ────────────────────────────────────────────────────────────
const EditPosDialog = ({
  pos, open, onClose, onSave,
}: {
  pos: MpPosItem | null; open: boolean; onClose: () => void;
  onSave: (id: string, data: { name?: string }) => Promise<void>;
}) => {
  const [name, setName] = useState(pos?.name ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!pos) return;
    setLoading(true); setError(null);
    try {
      await onSave(pos.id, { name: name.trim() });
      onClose();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle className="text-sm">Editar caja</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Nombre</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} className="h-8 text-sm" />
          </div>
          {pos && (
            <p className="text-[10px] text-gray-400 font-mono">ID: {pos.id}</p>
          )}
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>Cancelar</Button>
          <Button size="sm" onClick={handleSave} disabled={loading || !name.trim()}>
            {loading ? "Guardando..." : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ── Edit Point Device dialog ───────────────────────────────────────────────────
const EditDeviceDialog = ({
  device, open, onClose, onSave,
}: {
  device: PointDevice | null; open: boolean; onClose: () => void;
  onSave: (id: string, mode: "PDV" | "STANDALONE") => Promise<void>;
}) => {
  const [mode, setMode] = useState<"PDV" | "STANDALONE">(
    (device?.operating_mode as "PDV" | "STANDALONE") ?? "PDV"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!device) return;
    setLoading(true); setError(null);
    try {
      await onSave(device.id, mode);
      onClose();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle className="text-sm">Modo de operación</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {["PDV", "STANDALONE"].map((m) => (
            <button
              key={m}
              onClick={() => setMode(m as "PDV" | "STANDALONE")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-all ${mode === m ? "border-gray-900 bg-gray-50" : "border-gray-200 hover:border-gray-300"
                }`}
            >
              <div>
                <p className="text-sm font-semibold text-gray-800">{m}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {m === "PDV" ? "Punto de venta — acepta pagos desde el sistema" : "Standalone — opera sin integración"}
                </p>
              </div>
              {mode === m && <div className="w-2 h-2 rounded-full bg-gray-900 shrink-0" />}
            </button>
          ))}
          {device && (
            <p className="text-[10px] text-gray-400 font-mono">ID: {device.id}</p>
          )}
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>Cancelar</Button>
          <Button size="sm" onClick={handleSave} disabled={loading}>
            {loading ? "Guardando..." : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ── POS card ──────────────────────────────────────────────────────────────────
const PosCard = ({
  pos, onEdit, onDelete,
}: {
  pos: MpPosItem;
  onEdit: () => void;
  onDelete: () => void;
}) => (
  <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
    <div className="flex items-center justify-between gap-2 px-4 py-3">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="flex items-center justify-center w-7 h-7 rounded-lg shrink-0"
          style={{ backgroundColor: `${MP_BLUE}15`, border: `1px solid ${MP_BLUE}30` }}
        >
          <CreditCard className="h-3.5 w-3.5" style={{ color: MP_BLUE }} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-gray-800 truncate">{pos.name}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <div className="flex items-center gap-1">
              <Hash className="h-2.5 w-2.5 text-gray-300" />
              <p className="text-[10px] text-gray-400 font-mono">{pos.id}</p>
            </div>
            {pos.uuid && (
              <div className="flex items-center justify-center w-4 h-4 rounded" style={{ backgroundColor: `${MP_BLUE}10` }} title="QR configurado">
                <QrCode className="h-2.5 w-2.5" style={{ color: MP_BLUE }} />
              </div>
            )}
          </div>
          {pos.external_id && (
            <p className="text-[9px] text-gray-300 font-mono mt-0.5 truncate">ext: {pos.external_id}</p>
          )}
        </div>
      </div>
      <ActionBtns onEdit={onEdit} onDelete={onDelete} />
    </div>
    {pos.qr?.image}
    {pos.qr?.image && (
      <div className="border-t px-4 py-3 flex items-center gap-4" style={{ borderColor: `${MP_BLUE}10`, backgroundColor: `${MP_BLUE}04` }}>
        <img
          src={pos.qr.image}
          alt={`QR ${pos.name}`}
          className="w-20 h-20 rounded-lg border border-gray-100 object-contain bg-white p-1 shrink-0"
        />
        <div className="min-w-0 space-y-1.5">
          <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: `${MP_BLUE}99` }}>QR de cobro</p>
          {pos.qr.template_image && (
            <a
              href={pos.qr.template_image}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-[10px] font-medium hover:underline"
              style={{ color: MP_BLUE }}
            >
              <QrCode className="h-2.5 w-2.5 shrink-0" />
              Ver plantilla imagen
            </a>
          )}
          {pos.qr.template_document && (
            <a
              href={pos.qr.template_document}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-[10px] font-medium hover:underline"
              style={{ color: MP_BLUE }}
            >
              <QrCode className="h-2.5 w-2.5 shrink-0" />
              Ver plantilla PDF
            </a>
          )}
        </div>
      </div>
    )}
  </div>
);

// ── Store card ────────────────────────────────────────────────────────────────
const StoreCard = ({
  store, posItems, onEditStore, onDeleteStore, onEditPos, onDeletePos,
}: {
  store: MpStore;
  posItems: MpPosItem[];
  onEditStore: () => void;
  onDeleteStore: () => void;
  onEditPos: (pos: MpPosItem) => void;
  onDeletePos: (pos: MpPosItem) => void;
}) => (
  <div
    className="rounded-2xl border bg-white overflow-hidden shadow-sm"
    style={{ borderColor: `${MP_BLUE}20`, borderTopWidth: 3, borderTopColor: MP_BLUE }}
  >
    <div className="px-5 py-4">
      <div className="flex items-start gap-3">
        <div
          className="flex items-center justify-center w-9 h-9 rounded-xl shrink-0 mt-0.5"
          style={{ backgroundColor: `${MP_BLUE}15`, border: `1px solid ${MP_BLUE}25` }}
        >
          <Store className="h-4 w-4" style={{ color: MP_BLUE }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-gray-900 leading-tight">{store.name}</p>
          {store.location?.address_line && (
            <div className="flex items-center gap-1 mt-1">
              <MapPin className="h-2.5 w-2.5 text-gray-400 shrink-0" />
              <p className="text-[11px] text-gray-400 truncate">{store.location.address_line}</p>
            </div>
          )}
          <div className="flex items-center gap-3 mt-1.5">
            <div className="flex items-center gap-1">
              <Hash className="h-2.5 w-2.5 text-gray-300" />
              <span className="text-[10px] text-gray-400 font-mono">{store.id}</span>
            </div>
            {store.external_id && (
              <span className="text-[9px] text-gray-300 font-mono">ext: {store.external_id}</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span
            className="text-[9px] font-bold uppercase tracking-widest px-2 py-1 rounded-full"
            style={{ color: MP_BLUE, backgroundColor: `${MP_BLUE}12`, border: `1px solid ${MP_BLUE}25` }}
          >
            {posItems.length} caja{posItems.length !== 1 ? "s" : ""}
          </span>
          <ActionBtns onEdit={onEditStore} onDelete={onDeleteStore} />
        </div>
      </div>
    </div>

    {posItems.length > 0 && (
      <div className="border-t px-5 py-4" style={{ borderColor: `${MP_BLUE}10`, backgroundColor: `${MP_BLUE}04` }}>
        <p className="text-[9px] font-bold uppercase tracking-widest mb-3" style={{ color: `${MP_BLUE}99` }}>
          Cajas · {posItems.length}
        </p>
        <div className="space-y-2">
          {posItems.map((pos) => (
            <PosCard
              key={pos.id}
              pos={pos}
              onEdit={() => onEditPos(pos)}
              onDelete={() => onDeletePos(pos)}
            />
          ))}
        </div>
      </div>
    )}
  </div>
);

// ── Point device card ─────────────────────────────────────────────────────────
const PointDeviceCard = ({
  device, onEdit, onDelete,
}: {
  device: PointDevice;
  onEdit: () => void;
  onDelete: () => void;
}) => {
  const isPDV = device.operating_mode === "PDV";
  return (
    <div className="flex items-center justify-between px-4 py-3 bg-white border border-gray-100 rounded-xl shadow-sm">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="flex items-center justify-center w-8 h-8 rounded-lg shrink-0"
          style={{ backgroundColor: isPDV ? "#f0fdf4" : "#fafafa", border: `1px solid ${isPDV ? "#86efac" : "#e5e7eb"}` }}
        >
          <CreditCard className="h-3.5 w-3.5" style={{ color: isPDV ? "#16a34a" : "#9ca3af" }} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-xs font-mono font-semibold text-gray-700">{device.id}</p>
            {device.hasQr ? (
              <div
                className="flex items-center justify-center w-4 h-4 rounded"
                style={{ backgroundColor: `${MP_BLUE}15`, border: `1px solid ${MP_BLUE}30` }}
                title="QR asociado"
              >
                <QrCode className="h-2.5 w-2.5" style={{ color: MP_BLUE }} />
              </div>
            ) : (
              <div
                className="flex items-center justify-center w-4 h-4 rounded bg-gray-100 border border-gray-200"
                title="Sin QR asociado"
              >
                <QrCode className="h-2.5 w-2.5 text-gray-300" />
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            {device.store_id && <p className="text-[10px] text-gray-400 font-mono">store: {device.store_id}</p>}
            {device.pos_id && <p className="text-[10px] text-gray-400 font-mono">pos: {device.pos_id}</p>}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full border ${isPDV ? "bg-green-50 border-green-200 text-green-700" : "bg-gray-100 border-gray-200 text-gray-500"
          }`}>
          {device.operating_mode || "—"}
        </span>
        <ActionBtns onEdit={onEdit} onDelete={onDelete} />
      </div>
    </div>
  );
};

// ── Empty state ───────────────────────────────────────────────────────────────
const NotConnected = () => (
  <div className="flex flex-col items-center justify-center py-12 gap-3">
    <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-gray-100">
      <WifiOff className="h-5 w-5 text-gray-400" />
    </div>
    <div className="text-center">
      <p className="text-sm font-semibold text-gray-500">Sin cuenta MP configurada</p>
      <p className="text-xs text-gray-400 mt-0.5">Ingresá las credenciales de tu cuenta de MercadoPago para habilitar los pagos</p>
    </div>
  </div>
);

// ── Main view ─────────────────────────────────────────────────────────────────
interface Props {
  isConnected: boolean;
  userId?: string;
  stores: MpStore[];
  pos: MpPosItem[];
  devices: PointDevice[];
  isLoadingStores: boolean;
  isLoadingPos: boolean;
  isLoadingDevices: boolean;
  onEditStore: (id: string, data: { name?: string }) => Promise<void>;
  onDeleteStore: (id: string) => Promise<void>;
  onEditPos: (id: string, data: { name?: string }) => Promise<void>;
  onDeletePos: (id: string) => Promise<void>;
  onSetDeviceMode: (id: string, mode: "PDV" | "STANDALONE") => Promise<void>;
}

export const MpIntegrationView = ({
  isConnected, userId, stores, pos, devices,
  isLoadingStores, isLoadingPos, isLoadingDevices,
  onEditStore, onDeleteStore, onEditPos, onDeletePos, onSetDeviceMode,
}: Props) => {
  // Edit dialogs
  const [editStore, setEditStore] = useState<MpStore | null>(null);
  const [editPos, setEditPos] = useState<MpPosItem | null>(null);
  const [editDevice, setEditDevice] = useState<PointDevice | null>(null);

  // Delete confirms
  const [deleteStore, setDeleteStore] = useState<MpStore | null>(null);
  const [deletePos, setDeletePos] = useState<MpPosItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const posGroupedByStore = stores.reduce<Record<string, MpPosItem[]>>((acc, store) => {
    acc[store.id] = pos.filter((p) => p.store_id === store.id);
    return acc;
  }, {});

  const isLoading = isLoadingStores || isLoadingPos;

  const handleDeleteStore = async () => {
    if (!deleteStore) return;
    setDeletingId(deleteStore.id);
    await onDeleteStore(deleteStore.id);
    setDeleteStore(null);
    setDeletingId(null);
  };

  const handleDeletePos = async () => {
    if (!deletePos) return;
    setDeletingId(deletePos.id);
    await onDeletePos(deletePos.id);
    setDeletePos(null);
    setDeletingId(null);
  };

  return (
    <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 flex items-center justify-between border-b border-gray-50">
        <div className="flex items-center gap-3">
          <MpLogo size={32} />
          <div>
            <p className="text-sm font-bold text-gray-900">Integración Mercado Pago</p>
            {userId && <p className="text-[10px] text-gray-400 font-mono mt-0.5">User ID: {userId}</p>}
          </div>
        </div>
        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border ${isConnected ? "bg-green-50 border-green-200 text-green-700" : "bg-gray-100 border-gray-200 text-gray-500"
          }`}>
          {isConnected ? <><Wifi className="h-3 w-3" />Conectado</> : <><WifiOff className="h-3 w-3" />Sin configurar</>}
        </div>
      </div>

      {/* Body */}
      <div className="px-6 py-5">
        {!isConnected ? (
          <NotConnected />
        ) : isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => <div key={i} className="h-24 rounded-2xl bg-gray-50 animate-pulse" />)}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Sucursales */}
            <div className="space-y-3">
              <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: `${MP_BLUE}80` }}>
                Sucursales · {stores.length}
              </p>
              {stores.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">No hay sucursales en esta cuenta</p>
              ) : stores.map((store) => (
                <StoreCard
                  key={store.id}
                  store={store}
                  posItems={posGroupedByStore[store.id] ?? []}
                  onEditStore={() => setEditStore(store)}
                  onDeleteStore={() => setDeleteStore(store)}
                  onEditPos={(p) => setEditPos(p)}
                  onDeletePos={(p) => setDeletePos(p)}
                />
              ))}
            </div>

            {/* Terminales Point */}
            <div className="space-y-3">
              <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: `${MP_BLUE}80` }}>
                Terminales Point · {isLoadingDevices ? "…" : devices.length}
              </p>
              {isLoadingDevices ? (
                <div className="space-y-2">
                  {[1, 2].map((i) => <div key={i} className="h-14 rounded-xl bg-gray-50 animate-pulse" />)}
                </div>
              ) : devices.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">No se encontraron terminales Point</p>
              ) : (
                <div className="space-y-2">
                  {devices.map((d) => (
                    <PointDeviceCard
                      key={d.id}
                      device={d}
                      onEdit={() => setEditDevice(d)}
                      onDelete={() => {/* Point devices no se eliminan — solo se cambia el modo */ }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dialogs */}
      <EditStoreDialog
        store={editStore}
        open={!!editStore}
        onClose={() => setEditStore(null)}
        onSave={onEditStore}
      />
      <EditPosDialog
        pos={editPos}
        open={!!editPos}
        onClose={() => setEditPos(null)}
        onSave={onEditPos}
      />
      <EditDeviceDialog
        device={editDevice}
        open={!!editDevice}
        onClose={() => setEditDevice(null)}
        onSave={onSetDeviceMode}
      />
      <ConfirmDialog
        open={!!deleteStore}
        label={`sucursal "${deleteStore?.name}"`}
        onConfirm={handleDeleteStore}
        onCancel={() => setDeleteStore(null)}
        loading={deletingId === deleteStore?.id}
      />
      <ConfirmDialog
        open={!!deletePos}
        label={`caja "${deletePos?.name}"`}
        onConfirm={handleDeletePos}
        onCancel={() => setDeletePos(null)}
        loading={deletingId === deletePos?.id}
      />
    </div>
  );
};

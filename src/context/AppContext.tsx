import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  AppData,
  AppSettings,
  Contract,
  Invoice,
  Property,
  Room,
  SyncConfig,
  TabKey,
  Tenant,
} from '../types';
import { createSeedData } from '../data/seedData';
import {
  applyDeleteContract,
  applySaveContract,
  applySaveProperty,
  applySaveRoom,
} from '../utils/stateSync';
import {
  initGoogleSheets,
  isLocalDataEncrypted,
  loadEncryptedLocalData,
  loadLocalData,
  loadSyncConfig,
  pullDataFromGoogleSheets,
  pushDataToGoogleSheets,
  saveLocalData,
  saveSyncConfig,
  uploadImageToGoogleDrive,
} from '../services/storage';
import { decryptJson, encryptJson, isEncryptedEnvelope } from '../utils/crypto';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  data: AppData;
  syncConfig: SyncConfig;
  isSyncing: boolean;
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Security & Encryption
  isLocked: boolean;
  hasEncryption: boolean;
  unlockApp: (passphrase: string) => Promise<void>;
  lockApp: () => void;
  enableEncryption: (passphrase: string) => Promise<void>;
  disableEncryption: () => void;
  exportBackupPayload: () => Promise<unknown>;

  // Settings & Sync
  updateSettings: (settings: AppSettings) => void;
  updateSyncConfig: (partial: Partial<SyncConfig>) => void;
  testAndInitSheets: () => Promise<void>;
  pushToSheets: (silent?: boolean) => Promise<void>;
  pullFromSheets: () => Promise<void>;
  uploadTenantImage: (fileName: string, dataUrl: string) => Promise<string>;
  importFullData: (incoming: unknown, passphraseIfEncrypted?: string) => Promise<AppData>;
  resetDemoData: () => void;

  // Properties
  saveProperty: (prop: Property, applyDefaultsToRooms?: boolean) => void;
  deleteProperty: (propertyId: string) => void;

  // Rooms
  saveRoom: (room: Room, options?: { syncActiveContract?: boolean }) => void;
  deleteRoom: (roomId: string) => void;

  // Contracts
  saveContract: (contract: Contract, representativeTenant?: Tenant | null) => void;
  endContract: (contractId: string, refundDeposit: boolean) => void;
  deleteContract: (contractId: string) => void;

  // Tenants
  saveTenant: (tenant: Tenant) => void;
  deleteTenant: (tenantId: string) => void;

  // Invoices
  saveInvoice: (invoice: Invoice, updateRoomMeters?: boolean) => void;
  deleteInvoice: (invoiceId: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLocked, setIsLocked] = useState<boolean>(() => isLocalDataEncrypted());
  const [hasEncryption, setHasEncryption] = useState<boolean>(() => isLocalDataEncrypted());
  const [data, setData] = useState<AppData>(() => loadLocalData());
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() => loadSyncConfig());
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const autoSyncTimer = useRef<number | null>(null);
  const passphraseRef = useRef<string | null>(null);
  const latestDataRef = useRef<AppData>(data);
  const latestSyncRef = useRef<SyncConfig>(syncConfig);

  latestDataRef.current = data;
  latestSyncRef.current = syncConfig;

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist to LocalStorage whenever data changes, and trigger debounced auto-sync if enabled
  const commitData = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => {
      const next = updater(prev);
      saveLocalData(next, passphraseRef.current);

      const cfg = latestSyncRef.current;
      if (cfg.autoSync && cfg.scriptUrl.trim()) {
        if (autoSyncTimer.current) {
          window.clearTimeout(autoSyncTimer.current);
        }
        autoSyncTimer.current = window.setTimeout(() => {
          pushDataToGoogleSheets(
            latestSyncRef.current,
            latestDataRef.current,
            passphraseRef.current
          )
            .then(({ syncedAt }) => {
              setSyncConfig((c) => {
                const updated = { ...c, lastSyncedAt: syncedAt };
                saveSyncConfig(updated);
                return updated;
              });
            })
            .catch(() => {
              // Silent fail for background auto-sync; user can retry manually
            });
        }, 2500);
      }

      return next;
    });
  }, []);

  const unlockApp = useCallback(
    async (passphrase: string) => {
      const decrypted = await loadEncryptedLocalData(passphrase);
      passphraseRef.current = passphrase;
      setData(decrypted);
      setIsLocked(false);
      setHasEncryption(true);
      notify('Đã mở khóa và giải mã dữ liệu an toàn');
    },
    [notify]
  );

  const lockApp = useCallback(() => {
    if (!passphraseRef.current) return;
    passphraseRef.current = null;
    setData(createSeedData());
    setIsLocked(true);
  }, []);

  const enableEncryption = useCallback(
    async (passphrase: string) => {
      const clean = passphrase.trim();
      if (clean.length < 6) {
        throw new Error('Mật khẩu bảo mật nên có ít nhất 6 ký tự');
      }
      passphraseRef.current = clean;
      saveLocalData(latestDataRef.current, clean);
      setHasEncryption(true);
      notify('Đã bật mã hóa AES-256-GCM cho toàn bộ dữ liệu!');
    },
    [notify]
  );

  const disableEncryption = useCallback(() => {
    passphraseRef.current = null;
    saveLocalData(latestDataRef.current, null);
    setHasEncryption(false);
    notify('Đã tắt mã hóa cục bộ (dữ liệu lưu dạng thường)', 'info');
  }, [notify]);

  const exportBackupPayload = useCallback(async () => {
    if (passphraseRef.current) {
      return encryptJson(latestDataRef.current, passphraseRef.current);
    }
    return latestDataRef.current;
  }, []);

  useEffect(() => {
    return () => {
      if (autoSyncTimer.current) window.clearTimeout(autoSyncTimer.current);
    };
  }, []);

  const updateSettings = useCallback(
    (settings: AppSettings) => {
      commitData((prev) => ({ ...prev, settings }));
      notify('Đã lưu cài đặt hệ thống');
    },
    [commitData, notify]
  );

  const updateSyncConfig = useCallback((partial: Partial<SyncConfig>) => {
    setSyncConfig((prev) => {
      const next = { ...prev, ...partial };
      saveSyncConfig(next);
      return next;
    });
  }, []);

  const testAndInitSheets = useCallback(async () => {
    setIsSyncing(true);
    try {
      const res = await initGoogleSheets(latestSyncRef.current);
      notify(
        res.spreadsheetName
          ? `Đã kết nối file "${res.spreadsheetName}" và khởi tạo 6 bảng!`
          : res.message,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi kết nối Google Sheets', 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [notify]);

  const pushToSheets = useCallback(
    async (silent = false) => {
      setIsSyncing(true);
      try {
        const res = await pushDataToGoogleSheets(
          latestSyncRef.current,
          latestDataRef.current,
          passphraseRef.current
        );
        updateSyncConfig({ lastSyncedAt: res.syncedAt });
        if (!silent) notify(res.message, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Lỗi đẩy dữ liệu lên Google Sheets', 'error');
      } finally {
        setIsSyncing(false);
      }
    },
    [notify, updateSyncConfig]
  );

  const pullFromSheets = useCallback(async () => {
    setIsSyncing(true);
    try {
      const res = await pullDataFromGoogleSheets(
        latestSyncRef.current,
        passphraseRef.current
      );
      const fallback = createSeedData();
      const merged: AppData = {
        settings: res.data.settings
          ? {
              ...fallback.settings,
              ...res.data.settings,
              landlord: { ...fallback.settings.landlord, ...(res.data.settings.landlord || {}) },
              bank: { ...fallback.settings.bank, ...(res.data.settings.bank || {}) },
            }
          : latestDataRef.current.settings,
        properties: Array.isArray(res.data.properties) ? res.data.properties : [],
        rooms: Array.isArray(res.data.rooms) ? res.data.rooms : [],
        contracts: Array.isArray(res.data.contracts) ? res.data.contracts : [],
        tenants: Array.isArray(res.data.tenants) ? res.data.tenants : [],
        invoices: Array.isArray(res.data.invoices) ? res.data.invoices : [],
      };
      setData(merged);
      saveLocalData(merged, passphraseRef.current);
      updateSyncConfig({ lastSyncedAt: res.syncedAt });
      notify('Đã tải dữ liệu mới nhất từ Google Sheets!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải dữ liệu từ Google Sheets', 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [notify, updateSyncConfig]);

  const uploadTenantImage = useCallback(
    async (fileName: string, dataUrl: string): Promise<string> => {
      const cfg = latestSyncRef.current;
      if (cfg.scriptUrl.trim()) {
        try {
          const driveUrl = await uploadImageToGoogleDrive(cfg, fileName, dataUrl);
          notify('Đã tải ảnh CCCD lên Google Drive!', 'success');
          return driveUrl;
        } catch (err) {
          notify(
            `Lưu tạm trên trình duyệt (chưa tải được Drive: ${
              err instanceof Error ? err.message : 'Lỗi mạng'
            })`,
            'info'
          );
          return dataUrl;
        }
      }
      return dataUrl;
    },
    [notify]
  );

  const importFullData = useCallback(
    async (incoming: unknown, passphraseIfEncrypted?: string): Promise<AppData> => {
      let resolved: AppData;
      if (isEncryptedEnvelope(incoming)) {
        const key = passphraseIfEncrypted || passphraseRef.current;
        if (!key) {
          throw new Error('File sao lưu đang được mã hóa — cần nhập mật khẩu giải mã.');
        }
        resolved = await decryptJson<AppData>(incoming, key);
      } else {
        resolved = incoming as AppData;
      }
      if (!resolved?.properties || !resolved?.rooms) {
        throw new Error('File JSON không đúng định dạng MIT');
      }
      setData(resolved);
      saveLocalData(resolved, passphraseRef.current);
      notify('Đã khôi phục dữ liệu từ file sao lưu!');
      return resolved;
    },
    [notify]
  );

  const resetDemoData = useCallback(() => {
    const seed = createSeedData();
    setData(seed);
    saveLocalData(seed, passphraseRef.current);
    notify('Đã khôi phục bộ dữ liệu mẫu ban đầu', 'info');
  }, [notify]);

  // Properties CRUD
  const saveProperty = useCallback(
    (prop: Property, applyDefaultsToRooms = false) => {
      commitData((prev) => applySaveProperty(prev, prop, applyDefaultsToRooms));
      notify(
        applyDefaultsToRooms
          ? `Đã lưu khu nhà "${prop.name}" và đồng bộ giá điện nước tới các phòng`
          : `Đã lưu khu nhà "${prop.name}"`
      );
    },
    [commitData, notify]
  );

  const deleteProperty = useCallback(
    (propertyId: string) => {
      commitData((prev) => {
        const roomIds = new Set(
          prev.rooms.filter((r) => r.propertyId === propertyId).map((r) => r.id)
        );
        return {
          ...prev,
          properties: prev.properties.filter((p) => p.id !== propertyId),
          rooms: prev.rooms.filter((r) => r.propertyId !== propertyId),
          contracts: prev.contracts.filter((c) => !roomIds.has(c.roomId)),
          tenants: prev.tenants.filter((t) => !roomIds.has(t.roomId)),
          invoices: prev.invoices.filter((i) => !roomIds.has(i.roomId)),
        };
      });
      notify('Đã xóa khu nhà và các phòng liên quan', 'info');
    },
    [commitData, notify]
  );

  // Rooms CRUD
  const saveRoom = useCallback(
    (room: Room, options?: { syncActiveContract?: boolean }) => {
      commitData((prev) => applySaveRoom(prev, room, options));
      notify(`Đã lưu cấu hình phòng ${room.roomCode} và đồng bộ hợp đồng`);
    },
    [commitData, notify]
  );

  const deleteRoom = useCallback(
    (roomId: string) => {
      commitData((prev) => ({
        ...prev,
        rooms: prev.rooms.filter((r) => r.id !== roomId),
        contracts: prev.contracts.filter((c) => c.roomId !== roomId),
        tenants: prev.tenants.filter((t) => t.roomId !== roomId),
        invoices: prev.invoices.filter((i) => i.roomId !== roomId),
      }));
      notify('Đã xóa phòng', 'info');
    },
    [commitData, notify]
  );

  // Contracts CRUD
  const saveContract = useCallback(
    (contract: Contract, representativeTenant?: Tenant | null) => {
      commitData((prev) => applySaveContract(prev, contract, representativeTenant));
      notify('Đã lưu hợp đồng, thông tin Bên B và đồng bộ phòng');
    },
    [commitData, notify]
  );

  const endContract = useCallback(
    (contractId: string, refundDeposit: boolean) => {
      commitData((prev) => {
        const target = prev.contracts.find((c) => c.id === contractId);
        if (!target) return prev;
        return {
          ...prev,
          contracts: prev.contracts.map((c) =>
            c.id === contractId
              ? {
                  ...c,
                  status: 'ended' as const,
                  depositStatus: refundDeposit ? ('refunded' as const) : c.depositStatus,
                }
              : c
          ),
          rooms: prev.rooms.map((r) =>
            r.id === target.roomId ? { ...r, status: 'vacant' as const } : r
          ),
        };
      });
      notify('Đã thanh lý hợp đồng và chuyển phòng sang Trống');
    },
    [commitData, notify]
  );

  const deleteContract = useCallback(
    (contractId: string) => {
      commitData((prev) => applyDeleteContract(prev, contractId));
      notify('Đã xóa hợp đồng và cập nhật trạng thái phòng', 'info');
    },
    [commitData, notify]
  );

  // Tenants CRUD
  const saveTenant = useCallback(
    (tenant: Tenant) => {
      commitData((prev) => {
        const exists = prev.tenants.some((t) => t.id === tenant.id);
        return {
          ...prev,
          tenants: exists
            ? prev.tenants.map((t) => (t.id === tenant.id ? tenant : t))
            : [...prev.tenants, tenant],
        };
      });
      notify(`Đã lưu hồ sơ khách thuê "${tenant.fullName}"`);
    },
    [commitData, notify]
  );

  const deleteTenant = useCallback(
    (tenantId: string) => {
      commitData((prev) => ({
        ...prev,
        tenants: prev.tenants.filter((t) => t.id !== tenantId),
      }));
      notify('Đã xóa hồ sơ khách thuê', 'info');
    },
    [commitData, notify]
  );

  // Invoices CRUD
  const saveInvoice = useCallback(
    (invoice: Invoice, updateRoomMeters = true) => {
      commitData((prev) => {
        const exists = prev.invoices.some((i) => i.id === invoice.id);
        const nextInvoices = exists
          ? prev.invoices.map((i) => (i.id === invoice.id ? invoice : i))
          : [invoice, ...prev.invoices];

        const nextRooms = updateRoomMeters
          ? prev.rooms.map((r) => {
              if (r.id !== invoice.roomId) return r;
              return {
                ...r,
                lastElectricIndex:
                  invoice.electricNew > 0 ? invoice.electricNew : r.lastElectricIndex,
                lastWaterIndex:
                  invoice.waterMode === 'meter' && invoice.waterNew > 0
                    ? invoice.waterNew
                    : r.lastWaterIndex,
              };
            })
          : prev.rooms;

        return { ...prev, invoices: nextInvoices, rooms: nextRooms };
      });
      notify('Đã lưu hóa đơn tiền phòng');
    },
    [commitData, notify]
  );

  const deleteInvoice = useCallback(
    (invoiceId: string) => {
      commitData((prev) => ({
        ...prev,
        invoices: prev.invoices.filter((i) => i.id !== invoiceId),
      }));
      notify('Đã xóa hóa đơn', 'info');
    },
    [commitData, notify]
  );

  return (
    <AppContext.Provider
      value={{
        data,
        syncConfig,
        isSyncing,
        activeTab,
        setActiveTab,
        toasts,
        notify,
        dismissToast,
        isLocked,
        hasEncryption,
        unlockApp,
        lockApp,
        enableEncryption,
        disableEncryption,
        exportBackupPayload,
        updateSettings,
        updateSyncConfig,
        testAndInitSheets,
        pushToSheets,
        pullFromSheets,
        uploadTenantImage,
        importFullData,
        resetDemoData,
        saveProperty,
        deleteProperty,
        saveRoom,
        deleteRoom,
        saveContract,
        endContract,
        deleteContract,
        saveTenant,
        deleteTenant,
        saveInvoice,
        deleteInvoice,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp phải được dùng bên trong AppProvider');
  return ctx;
}

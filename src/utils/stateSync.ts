import type { AppData, Contract, Property, Room, Tenant } from '../types';

export function applySaveProperty(
  prev: AppData,
  prop: Property,
  applyDefaultsToRooms = false
): AppData {
  const exists = prev.properties.some((p) => p.id === prop.id);
  const nextProperties = exists
    ? prev.properties.map((p) => (p.id === prop.id ? prop : p))
    : [...prev.properties, prop];

  const nextRooms = applyDefaultsToRooms
    ? prev.rooms.map((r) =>
        r.propertyId === prop.id
          ? {
              ...r,
              electricMode: prop.defaultElectricMode,
              electricPrice: prop.defaultElectricPrice,
              waterMode: prop.defaultWaterMode,
              waterPrice: prop.defaultWaterPrice,
            }
          : r
      )
    : prev.rooms;

  return {
    ...prev,
    properties: nextProperties,
    rooms: nextRooms,
  };
}

export function applySaveRoom(
  prev: AppData,
  room: Room,
  options: { syncActiveContract?: boolean } = {}
): AppData {
  const { syncActiveContract = true } = options;
  const exists = prev.rooms.some((r) => r.id === room.id);
  const nextRooms = exists
    ? prev.rooms.map((r) => (r.id === room.id ? room : r))
    : [...prev.rooms, room];

  if (!syncActiveContract) {
    return { ...prev, rooms: nextRooms };
  }

  const nextContracts = prev.contracts.map((c) => {
    if (c.roomId !== room.id || c.status !== 'active') return c;
    return {
      ...c,
      monthlyRent: room.baseRent,
      status: room.status === 'vacant' ? ('ended' as const) : c.status,
    };
  });

  return {
    ...prev,
    rooms: nextRooms,
    contracts: nextContracts,
  };
}

export function applySaveContract(
  prev: AppData,
  contract: Contract,
  representativeTenant?: Tenant | null
): AppData {
  const existing = prev.contracts.find((c) => c.id === contract.id);
  const oldRoomId = existing?.roomId;

  let nextContracts = existing
    ? prev.contracts.map((c) => (c.id === contract.id ? contract : c))
    : [...prev.contracts, contract];

  // Ensure a room never has two overlapping active contracts
  if (contract.status === 'active') {
    nextContracts = nextContracts.map((c) =>
      c.id !== contract.id && c.roomId === contract.roomId && c.status === 'active'
        ? { ...c, status: 'ended' as const }
        : c
    );
  }

  const hasActiveContractOn = (roomId: string) =>
    nextContracts.some((c) => c.roomId === roomId && c.status === 'active');

  const nextRooms = prev.rooms.map((r) => {
    if (r.id === contract.roomId) {
      if (contract.status === 'active') {
        return {
          ...r,
          status: 'occupied' as const,
          baseRent: contract.monthlyRent,
        };
      }
      if (!hasActiveContractOn(r.id) && r.status === 'occupied') {
        return { ...r, status: 'vacant' as const };
      }
      return r;
    }

    if (oldRoomId && oldRoomId !== contract.roomId && r.id === oldRoomId) {
      if (!hasActiveContractOn(oldRoomId) && r.status === 'occupied') {
        return { ...r, status: 'vacant' as const };
      }
    }

    return r;
  });

  // Sync tenants' roomId when contract moves to another room
  let nextTenants = prev.tenants.map((t) =>
    t.contractId === contract.id ? { ...t, roomId: contract.roomId } : t
  );

  // Sync Party B (representative tenant) if provided
  if (representativeTenant && representativeTenant.fullName.trim()) {
    const normalizedRep: Tenant = {
      ...representativeTenant,
      fullName: representativeTenant.fullName.trim(),
      contractId: contract.id,
      roomId: contract.roomId,
      isRepresentative: true,
    };

    // Unset previous representative on the same contract
    nextTenants = nextTenants.map((t) =>
      t.contractId === contract.id && t.id !== normalizedRep.id
        ? { ...t, isRepresentative: false }
        : t
    );

    const repExists = nextTenants.some((t) => t.id === normalizedRep.id);
    nextTenants = repExists
      ? nextTenants.map((t) => (t.id === normalizedRep.id ? normalizedRep : t))
      : [...nextTenants, normalizedRep];
  }

  return {
    ...prev,
    rooms: nextRooms,
    contracts: nextContracts,
    tenants: nextTenants,
  };
}

export function applyDeleteContract(prev: AppData, contractId: string): AppData {
  const target = prev.contracts.find((c) => c.id === contractId);
  const nextContracts = prev.contracts.filter((c) => c.id !== contractId);

  const nextRooms = target
    ? prev.rooms.map((r) => {
        if (r.id !== target.roomId) return r;
        const stillActive = nextContracts.some(
          (c) => c.roomId === target.roomId && c.status === 'active'
        );
        return !stillActive && r.status === 'occupied'
          ? { ...r, status: 'vacant' as const }
          : r;
      })
    : prev.rooms;

  return {
    ...prev,
    rooms: nextRooms,
    contracts: nextContracts,
  };
}

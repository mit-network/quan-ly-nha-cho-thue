import assert from 'node:assert/strict';
import {
  applyDeleteContract,
  applySaveContract,
  applySaveProperty,
  applySaveRoom,
} from '../src/utils/stateSync.ts';
import {
  buildCccdFileName,
  buildContractWordHtml,
  buildVietQrUrl,
  calculateElectricCost,
  calculateWaterCost,
  extractInlinePngFromVietQrSvg,
  renderContractText,
} from '../src/utils/calculations.ts';
import {
  decryptJson,
  decryptSensitiveAppData,
  decryptText,
  encryptJson,
  encryptSensitiveAppData,
  encryptText,
  isEncryptedString,
} from '../src/utils/crypto.ts';
import { DEFAULT_CONTRACT_TEMPLATE, DEFAULT_EVN_TIERS, createSeedData } from '../src/data/seedData.ts';

console.log('Running MIT verification suite...');

// 1. Room -> Active Contract sync (rent update + vacant transition)
{
  const data = createSeedData();
  const room101 = data.rooms.find((r) => r.id === 'room_101');
  assert.ok(room101, 'Seed room_101 must exist');

  const updated = applySaveRoom(data, { ...room101, baseRent: 4200000 });
  const syncedContract = updated.contracts.find((c) => c.id === 'ct_101');
  assert.equal(syncedContract?.monthlyRent, 4200000, 'Room baseRent should sync to active contract monthlyRent');

  const vacated = applySaveRoom(updated, { ...room101, status: 'vacant' });
  const endedContract = vacated.contracts.find((c) => c.id === 'ct_101');
  assert.equal(endedContract?.status, 'ended', 'Marking room vacant should end active contract');
}

// 2. Contract + Party B form -> Room + Tenant bidirectional sync
{
  const data = createSeedData();
  const newContract = {
    id: 'ct_test_103',
    roomId: 'room_103',
    startDate: '2026-12-01',
    endDate: '2027-12-01',
    monthlyRent: 3650000,
    depositAmount: 3650000,
    depositStatus: 'paid',
    paymentDay: 5,
    numOccupants: 2,
    status: 'active',
    customTerms: 'Khong hut thuoc',
    notes: '',
  };
  const partyB = {
    id: 'tn_test_103',
    contractId: 'ct_test_103',
    roomId: 'room_103',
    fullName: 'Nguyen Thi Mai',
    phone: '0901234567',
    dob: '1998-04-15',
    gender: 'Nữ',
    cccdNumber: '079198001122',
    cccdIssueDate: '2023-01-10',
    cccdIssuePlace: 'Cục CS QLHC về TTXH',
    permanentAddress: 'Quận 1, TP.HCM',
    licensePlate: '59C1-999.88',
    isRepresentative: true,
    cccdFrontUrl: '',
    cccdBackUrl: '',
    residenceStatus: 'registered',
    residenceStartDate: '2026-12-01',
    residenceExpiryDate: '2027-12-01',
    residenceNote: '',
  };

  const afterSave = applySaveContract(data, newContract, partyB);
  const room103 = afterSave.rooms.find((r) => r.id === 'room_103');
  assert.equal(room103?.status, 'occupied', 'Active contract should mark room occupied');
  assert.equal(room103?.baseRent, 3650000, 'Active contract should sync monthlyRent to room baseRent');

  const savedRep = afterSave.tenants.find((t) => t.id === 'tn_test_103');
  assert.equal(savedRep?.fullName, 'Nguyen Thi Mai');
  assert.equal(savedRep?.isRepresentative, true);

  // Verify contract print template pulls Party B & Room utilities accurately
  const rendered = renderContractText(DEFAULT_CONTRACT_TEMPLATE, {
    settings: afterSave.settings,
    property: afterSave.properties.find((p) => p.id === room103?.propertyId),
    room: room103,
    contract: newContract,
    representative: savedRep,
    tenants: [savedRep],
  });
  assert.ok(rendered.includes('Nguyen Thi Mai'), 'Rendered contract must include Party B name');
  assert.ok(rendered.includes('079198001122'), 'Rendered contract must include Party B CCCD');
  assert.ok(rendered.includes('3.650.000'), 'Rendered contract must include synced monthly rent');

  // Deleting contract reverts room to vacant
  const afterDelete = applyDeleteContract(afterSave, 'ct_test_103');
  assert.equal(
    afterDelete.rooms.find((r) => r.id === 'room_103')?.status,
    'vacant',
    'Deleting only active contract should revert room to vacant'
  );
}

// 3. Property utility defaults propagation
{
  const data = createSeedData();
  const prop1 = data.properties.find((p) => p.id === 'prop_1');
  const next = applySaveProperty(data, { ...prop1, defaultElectricPrice: 4000 }, true);
  assert.equal(
    next.rooms.find((r) => r.id === 'room_101')?.electricPrice,
    4000,
    'Property defaults should propagate to member rooms when requested'
  );
}

// 4. Billing calculations (EVN 6-tier electric + water + VietQR)
{
  const tiered = calculateElectricCost({
    mode: 'tiered',
    oldIndex: 100,
    newIndex: 220, // 120 kWh: 50*1893 + 50*1956 + 20*2271 = 237870, +8% VAT = 256900
    fixedPrice: 3500,
    tiers: DEFAULT_EVN_TIERS,
    vatPercent: 8,
  });
  assert.equal(tiered.usage, 120);
  assert.equal(tiered.breakdown.length, 3);
  assert.equal(tiered.total, 256900);

  const water = calculateWaterCost({
    mode: 'per_person',
    oldIndex: 0,
    newIndex: 0,
    unitPrice: 100000,
    occupants: 3,
  });
  assert.equal(water.total, 300000);

  const data = createSeedData();
  const qr = buildVietQrUrl(
    { ...data.settings, bank: { ...data.settings.bank, accountNo: '0909 123 456' } },
    4420000,
    'TT P101 T12/2026'
  );
  assert.ok(qr.includes('img.vietqr.io/image/MB-0909123456-compact2.png'));
  assert.ok(qr.includes('amount=4420000'));
  assert.equal(
    extractInlinePngFromVietQrSvg('<svg><image href="data:image/png;base64,ABC123"/></svg>'),
    'data:image/png;base64,ABC123'
  );
}

// 5. CCCD filename sanitization, naming & duplicate-name numbering
{
  assert.equal(
    buildCccdFileName('Nguyễn Văn A', 'front'),
    'Nguyễn Văn A - CCCD mặt trước.jpg'
  );
  assert.equal(
    buildCccdFileName('Trần / B: *? ', 'back'),
    'Trần B - CCCD mặt sau.jpg'
  );
  assert.equal(buildCccdFileName('   ', 'front'), 'Khach_thue - CCCD mặt trước.jpg');

  const dupTenants = [
    { id: 't1', fullName: 'Nguyễn Văn A' },
    { id: 't2', fullName: 'nguyễn văn a' },
  ];
  assert.equal(
    buildCccdFileName('Nguyễn Văn A', 'front', dupTenants, 't1'),
    'Nguyễn Văn A (1) - CCCD mặt trước.jpg'
  );
  assert.equal(
    buildCccdFileName('Nguyễn Văn A', 'back', dupTenants, 't2'),
    'Nguyễn Văn A (2) - CCCD mặt sau.jpg'
  );
  assert.equal(
    buildCccdFileName('Nguyễn Văn A', 'front', dupTenants, 't3_new'),
    'Nguyễn Văn A (3) - CCCD mặt trước.jpg'
  );
}

// 6. AES-256-GCM encryption for sensitive personal & contract data
{
  const secret = 'MatKhauManh#2026';
  const cipher = await encryptText('079097004512', secret);
  assert.ok(isEncryptedString(cipher), 'Ciphertext must start with ENCv1:');
  assert.notEqual(cipher, '079097004512');
  assert.equal(await decryptText(cipher, secret), '079097004512');
  await assert.rejects(() => decryptText(cipher, 'SaiMatKhau'), 'Wrong passphrase must fail');

  const seed = createSeedData();
  const encData = await encryptSensitiveAppData(seed, secret);
  assert.ok(isEncryptedString(encData.tenants[0].cccdNumber), 'Tenant CCCD must be encrypted');
  assert.ok(isEncryptedString(encData.settings.bank.accountNo), 'Bank account must be encrypted');
  assert.ok(isEncryptedString(encData.contracts[0].customTerms), 'Contract terms must be encrypted');

  const decData = await decryptSensitiveAppData(encData, secret);
  assert.equal(decData.tenants[0].cccdNumber, seed.tenants[0].cccdNumber);
  assert.equal(decData.settings.bank.accountNo, seed.settings.bank.accountNo);
  assert.equal(decData.contracts[0].customTerms, seed.contracts[0].customTerms);

  const env = await encryptJson({ ok: true }, secret);
  assert.deepEqual(await decryptJson(env, secret), { ok: true });
}

// 7. MS Word contract export HTML escaping & structure
{
  const wordHtml = buildContractWordHtml(
    'HỢP ĐỒNG THUÊ PHÒNG\nĐIỀU 1: <Test & "Quote">',
    'Nguyễn Minh Quân',
    'Trần Hoàng Nam'
  );
  assert.ok(wordHtml.includes('urn:schemas-microsoft-com:office:word'));
  assert.ok(wordHtml.includes('&lt;Test &amp; &quot;Quote&quot;&gt;'));
  assert.ok(wordHtml.includes('Nguyễn Minh Quân'));
  assert.ok(wordHtml.includes('Trần Hoàng Nam'));
}

console.log('ALL VERIFICATION CHECKS PASSED!');

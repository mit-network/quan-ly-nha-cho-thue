export interface VietnamBank {
  code: string; // VietQR short code / BIN
  name: string;
  shortName: string;
}

export const VIETNAM_BANKS: VietnamBank[] = [
  { code: 'VCB', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)' },
  { code: 'MB', shortName: 'MB Bank', name: 'Ngân hàng TMCP Quân đội (MB Bank)' },
  { code: 'TCB', shortName: 'Techcombank', name: 'Ngân hàng TMCP Kỹ thương Việt Nam (Techcombank)' },
  { code: 'BIDV', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển VN (BIDV)' },
  { code: 'ICB', shortName: 'VietinBank', name: 'Ngân hàng TMCP Công thương Việt Nam (VietinBank)' },
  { code: 'VBA', shortName: 'Agribank', name: 'Ngân hàng Nông nghiệp và PTNT VN (Agribank)' },
  { code: 'ACB', shortName: 'ACB', name: 'Ngân hàng TMCP Á Châu (ACB)' },
  { code: 'VPB', shortName: 'VPBank', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)' },
  { code: 'TPB', shortName: 'TPBank', name: 'Ngân hàng TMCP Tiên Phong (TPBank)' },
  { code: 'STB', shortName: 'Sacombank', name: 'Ngân hàng TMCP Sài Gòn Thương Tín (Sacombank)' },
  { code: 'HDB', shortName: 'HDBank', name: 'Ngân hàng TMCP Phát triển TP.HCM (HDBank)' },
  { code: 'VIB', shortName: 'VIB', name: 'Ngân hàng TMCP Quốc tế Việt Nam (VIB)' },
  { code: 'SHB', shortName: 'SHB', name: 'Ngân hàng TMCP Sài Gòn - Hà Nội (SHB)' },
  { code: 'OCB', shortName: 'OCB', name: 'Ngân hàng TMCP Phương Đông (OCB)' },
  { code: 'MSB', shortName: 'MSB', name: 'Ngân hàng TMCP Hàng Hải Việt Nam (MSB)' },
  { code: 'EIB', shortName: 'Eximbank', name: 'Ngân hàng TMCP Xuất Nhập Khẩu VN (Eximbank)' },
  { code: 'SEAB', shortName: 'SeABank', name: 'Ngân hàng TMCP Đông Nam Á (SeABank)' },
  { code: 'LPB', shortName: 'LPBank', name: 'Ngân hàng TMCP Lộc Phát Việt Nam (LPBank)' },
  { code: 'NAB', shortName: 'Nam A Bank', name: 'Ngân hàng TMCP Nam Á (Nam A Bank)' },
  { code: 'SCB', shortName: 'SCB', name: 'Ngân hàng TMCP Sài Gòn (SCB)' },
  { code: 'CAKE', shortName: 'CAKE by VPBank', name: 'Ngân hàng số CAKE by VPBank' },
  { code: 'TIMO', shortName: 'Timo by BVBank', name: 'Ngân hàng số Timo by BVBank' },
  { code: 'BVB', shortName: 'BVBank', name: 'Ngân hàng TMCP Bản Việt (BVBank)' },
  { code: 'BAB', shortName: 'Bac A Bank', name: 'Ngân hàng TMCP Bắc Á (Bac A Bank)' },
  { code: 'ABB', shortName: 'ABBank', name: 'Ngân hàng TMCP An Bình (ABBank)' },
  { code: 'PVB', shortName: 'PVcomBank', name: 'Ngân hàng TMCP Đại Chúng Việt Nam (PVcomBank)' },
  { code: 'KLB', shortName: 'KienlongBank', name: 'Ngân hàng TMCP Kiên Long (KienlongBank)' },
  { code: 'SHBVN', shortName: 'Shinhan Bank', name: 'Ngân hàng TNHH MTV Shinhan Việt Nam' },
  { code: 'WVN', shortName: 'Woori Bank', name: 'Ngân hàng TNHH MTV Woori Việt Nam' },
];

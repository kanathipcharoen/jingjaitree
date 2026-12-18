/* WGS84 lat/lon → UTM (อนุกรม Krüger, คลาดเคลื่อนต่ำกว่า 1 มม. ในโซน) */
const Geo = {
  utm(lat, lon, zone) {
    const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, n = f / (2 - f), r = Math.PI / 180;
    const A = a / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64);
    const al = [n / 2 - 2 * n ** 2 / 3 + 5 * n ** 3 / 16, 13 * n ** 2 / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
    const e = Math.sqrt(f * (2 - f)), s = Math.sin(lat * r), dl = (lon - (zone * 6 - 183)) * r;
    const t = Math.sinh(Math.atanh(s) - e * Math.atanh(e * s));
    const xi = Math.atan2(t, Math.cos(dl)), eta = Math.atanh(Math.sin(dl) / Math.hypot(1, t));
    let x = xi, y = eta;
    al.forEach((c, i) => { const j = 2 * (i + 1); x += c * Math.sin(j * xi) * Math.cosh(j * eta); y += c * Math.cos(j * xi) * Math.sinh(j * eta); });
    return { n: k0 * A * x + (lat < 0 ? 1e7 : 0), e: 500000 + k0 * A * y };
  }
};
const CRS = { '47': 'UTM WGS84 โซน 47N', '48': 'UTM WGS84 โซน 48N', local: 'พิกัดท้องถิ่น (Local)' };

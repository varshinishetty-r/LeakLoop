const QRCode = require('qrcode');
const os = require('os');

/**
 * Automatically find the machine's local network IPv4 address (e.g. Wi-Fi: 10.63.128.44 or 192.168.x.x)
 */
function getLocalNetworkIp() {
  const interfaces = os.networkInterfaces();
  
  // First priority: check Wi-Fi or Wireless adapters
  for (const name of Object.keys(interfaces)) {
    if (/wi-?fi|wireless|wlan/i.test(name)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          return iface.address;
        }
      }
    }
  }

  // Second priority: check Ethernet or other non-internal IPv4
  for (const name of Object.keys(interfaces)) {
    // Skip virtual machine adapters (VMnet, vEthernet)
    if (/vmnet|vethernet|virtual/i.test(name)) continue;

    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }

  // Fallback to any non-internal IPv4
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }

  return 'localhost';
}

function getBaseUrl(req = null) {
  // 1. If request has host header from a network IP or device, use that
  if (req && req.headers && req.headers.host) {
    const host = req.headers.host;
    if (!host.includes('localhost') && !host.includes('127.0.0.1')) {
      const hostname = host.split(':')[0];
      return `http://${hostname}:5173`;
    }
  }

  // 2. If explicitly configured in env with a custom production domain (e.g. https://leakloop.campus.edu)
  if (
    process.env.QR_BASE_URL &&
    !process.env.QR_BASE_URL.includes('localhost') &&
    !process.env.QR_BASE_URL.includes('127.0.0.1') &&
    !/^https?:\/\/\d+\.\d+\.\d+\.\d+/.test(process.env.QR_BASE_URL)
  ) {
    return process.env.QR_BASE_URL;
  }

  // 3. Otherwise, use auto-detected current local network IP (Wi-Fi) so phone scans always match the current network
  const localIp = getLocalNetworkIp();
  if (localIp && localIp !== 'localhost') {
    return `http://${localIp}:5173`;
  }

  return process.env.QR_BASE_URL || 'http://localhost:5173';
}

/**
 * Generate report URL for a given location id
 */
function getLocationReportUrl(locationId, req = null) {
  const base = getBaseUrl(req).replace(/\/$/, '');
  return `${base}/report?location=${locationId}`;
}

/**
 * Generate QR code as a Base64 Data URL (PNG)
 */
async function generateLocationQR(locationId, req = null) {
  const url = getLocationReportUrl(locationId, req);
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 320,
    color: {
      dark: '#0369a1', // LeakLoop primary ocean blue
      light: '#ffffff'
    }
  });
}

/**
 * Generate QR code as SVG string
 */
async function generateLocationQRSvg(locationId, req = null) {
  const url = getLocationReportUrl(locationId, req);
  return QRCode.toString(url, {
    type: 'svg',
    errorCorrectionLevel: 'H',
    margin: 2,
    color: {
      dark: '#0369a1',
      light: '#ffffff'
    }
  });
}

module.exports = {
  getLocalNetworkIp,
  getBaseUrl,
  getLocationReportUrl,
  generateLocationQR,
  generateLocationQRSvg
};

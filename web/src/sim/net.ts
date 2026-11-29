/** Utilidades IPv4. */
export const ipToInt = (ip: string) => ip.split('.').reduce((a, o) => a * 256 + Number(o), 0) >>> 0
export const intToIp = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.')
export const maskOf = (prefix: number) => (prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0)
export const prefixToMask = (p: number) => intToIp(maskOf(p))
export const networkOf = (ip: string, p: number) => intToIp((ipToInt(ip) & maskOf(p)) >>> 0)
export const broadcastOf = (ip: string, p: number) => intToIp(((ipToInt(ip) & maskOf(p)) | (~maskOf(p) >>> 0)) >>> 0)
export const sameNet = (a: string, b: string, p: number) => ((ipToInt(a) ^ ipToInt(b)) & maskOf(p)) === 0

export function isIp(s: string) {
  const parts = s.trim().split('.')
  return parts.length === 4 && parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)
}

export function maskToPrefix(mask: string): number | null {
  if (!isIp(mask)) return null
  const bits = ipToInt(mask).toString(2).padStart(32, '0')
  return /^1*0*$/.test(bits) ? bits.indexOf('0') === -1 ? 32 : bits.indexOf('0') : null
}

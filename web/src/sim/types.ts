export type DevKind = 'pc' | 'server' | 'switch' | 'router'
export type Proto = 'ARP' | 'ICMP' | 'DHCP' | 'TCP' | 'HTTP'

export const BCAST = 'ff:ff:ff:ff:ff:ff'

export interface Iface {
  name: string
  mac: string
  ip?: string
  prefix?: number
  up: boolean
  /** VLAN de acceso (solo puertos de switch) */
  vlan?: number
}

export interface DhcpPool {
  network: string
  prefix: number
  gateway: string
  dns: string
  next: number // último octeto a entregar
}

export interface Device {
  id: string
  kind: DevKind
  label: string
  x: number
  y: number
  ifaces: Iface[]
  gateway?: string
  dns?: string
  arp: Record<string, string>
  macTable: Record<string, { port: string; vlan: number }>
  dhcpServer?: DhcpPool
  http?: boolean
  routes?: { network: string; prefix: number; via: string }[]
}

export interface Link {
  id: string
  a: { dev: string; ifc: string }
  b: { dev: string; ifc: string }
}

export interface Topology {
  devices: Device[]
  links: Link[]
  vlans?: Record<number, string>
}

export interface Layer {
  name: string
  short: string
  color: string
  fields: [string, string][]
}

export interface TcpFlags {
  syn?: boolean
  ack?: boolean
  fin?: boolean
  psh?: boolean
}

export interface Frame {
  id: number
  proto: Proto
  src: string
  dst: string
  srcIp?: string
  dstIp?: string
  ttl?: number
  sport?: number
  dport?: number
  flags?: TcpFlags
  /** Tipo de mensaje: Request/Reply, Discover/Offer/Request/ACK, SYN… */
  kind: string
  info: string
  layers: Layer[]
}

export type SimEvent =
  | { t: number; kind: 'hop'; link: string; from: string; to: string; frame: Frame; fast?: boolean }
  | { t: number; kind: 'capture'; frame: Frame }
  | { t: number; kind: 'drop'; device: string; reason: string }
  | { t: number; kind: 'print'; device: string; text: string }
  | { t: number; kind: 'learn'; device: string; table: 'arp' | 'mac'; key: string; value: string }
  /** cambio de estado que debe verse cuando la animación llega a ese punto */
  | { t: number; kind: 'apply'; fn: () => void }

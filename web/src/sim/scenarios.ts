import type { Device, DevKind, Iface, Link, Topology } from './types'
import type { CliResult } from './cli'
import type { Sim } from './engine'

/* ---------------- contexto que leen las misiones ---------------- */

export interface HistoryEntry {
  dev: string
  cmd: string
  result: CliResult
}

export interface LabCtx {
  sim: Sim
  history: HistoryEntry[]
  inspected: Set<string>
  /** "PROTO:kind" de los paquetes abiertos en la captura */
  opened: Set<string>
  filter: string
}

export interface Objective {
  id: string
  title: string
  hint?: string
  kind?: 'task' | 'predict' | 'choice'
  /** para 'predict' y 'choice' */
  question?: string
  options?: string[]
  answer?: number
  explain?: string
  /** toma las hipótesis del laboratorio (Prismic o local) */
  fromLab?: boolean
  check?: (c: LabCtx) => boolean
  progress?: (c: LabCtx) => string
}

export interface Scenario {
  slug: string
  topology: Topology
  /** dispositivo con la consola abierta al empezar */
  start: string
  commands: Record<string, string[]>
  objectives: Objective[]
  /** frase corta que resume la misión */
  mission: string
}

/* ---------------- ayudantes para construir topologías ---------------- */

let macSeq = 0
const mac = () => {
  macSeq++
  const h = (n: number) => n.toString(16).padStart(2, '0')
  return `00:1a:2b:${h(0x30 + macSeq)}:${h((macSeq * 37) % 256)}:${h((macSeq * 91) % 256)}`
}
const ifc = (name: string, extra: Partial<Iface> = {}): Iface => ({ name, mac: mac(), up: true, ...extra })

function device(id: string, kind: DevKind, label: string, x: number, y: number, ifaces: Iface[], extra: Partial<Device> = {}): Device {
  return { id, kind, label, x, y, ifaces, arp: {}, macTable: {}, ...extra }
}
const host = (id: string, label: string, x: number, y: number, ip?: string, prefix?: number, extra: Partial<Device> = {}, kind: DevKind = 'pc') =>
  device(id, kind, label, x, y, [ifc('Fa0', { ip, prefix })], extra)
const sw = (id: string, label: string, x: number, y: number, ports: [string, number?][]) =>
  device(id, 'switch', label, x, y, ports.map(([n, v]) => ifc(n, { vlan: v ?? 1 })))
const link = (id: string, a: string, ai: string, b: string, bi: string): Link => ({ id, a: { dev: a, ifc: ai }, b: { dev: b, ifc: bi } })

/* ---------------- consultas reutilizables ---------------- */

const ran = (c: LabCtx, dev: string, re: RegExp) => c.history.some((h) => h.dev === dev && re.test(h.cmd))
const lastPing = (c: LabCtx, dev: string, target: string) =>
  [...c.history].reverse().find((h) => h.dev === dev && h.result.action === 'ping' && h.result.target === target)
const pinged = (c: LabCtx, dev: string, target: string) => Boolean(lastPing(c, dev, target))
const pingOk = (c: LabCtx, dev: string, target: string) => (lastPing(c, dev, target)?.result.okCount ?? 0) >= 3
const opened = (c: LabCtx, keys: string[]) => keys.filter((k) => c.opened.has(k)).length

/* ---------------- escenarios ---------------- */

const primeraRed = (): Scenario => ({
  slug: 'primera-red',
  mission: 'Haz que PC-A y PC-B se comuniquen en la misma LAN.',
  start: 'pca',
  topology: {
    devices: [
      host('pca', 'PC-A', 170, 320, '192.168.10.10', 24),
      sw('sw1', 'SW1', 500, 140, [['Fa0/1'], ['Fa0/2'], ['Fa0/3']]),
      host('pcb', 'PC-B', 830, 320),
    ],
    links: [link('l1', 'pca', 'Fa0', 'sw1', 'Fa0/1'), link('l2', 'pcb', 'Fa0', 'sw1', 'Fa0/2')],
  },
  commands: {
    pca: ['ipconfig', 'ping 192.168.10.20', 'arp -a'],
    pcb: ['ipconfig'],
    sw1: ['show mac address-table', 'show vlan brief'],
  },
  objectives: [
    { id: 'open', title: 'Abre PC-B', hint: 'Haz clic sobre PC-B en el diagrama.', check: (c) => c.inspected.has('pcb') },
    {
      id: 'conf',
      title: 'Dale a PC-B la IP 192.168.10.20 /24',
      hint: 'En el panel de PC-B escribe la IP y elige la máscara /24.',
      check: (c) => {
        const i = c.sim.dev('pcb').ifaces[0]
        return i.ip === '192.168.10.20' && i.prefix === 24
      },
    },
    {
      id: 'predict',
      kind: 'predict',
      title: 'Predice',
      question: '¿Cuántas respuestas recibirá el primer ping?',
      options: ['Las 4', '3: se pierde la primera', 'Ninguna'],
      answer: 0,
      explain: 'En una LAN el PC espera la respuesta ARP antes de enviar el eco, así que no se pierde nada. La pérdida del primer paquete aparece cuando un router tiene que resolver ARP.',
    },
    { id: 'ping', title: 'Haz ping de PC-A a PC-B', hint: 'Abre la consola de PC-A y pulsa “ping 192.168.10.20”.', check: (c) => pingOk(c, 'pca', '192.168.10.20') },
    { id: 'arp', title: 'Mira qué aprendió PC-A', hint: 'Ejecuta arp -a en PC-A: verás la MAC de PC-B.', check: (c) => ran(c, 'pca', /^arp -a$/) },
    { id: 'mac', title: 'Mira la tabla MAC del switch', hint: 'En SW1: show mac address-table.', check: (c) => ran(c, 'sw1', /^show mac/) },
  ],
})

const configuracionIncorrecta = (): Scenario => ({
  slug: 'configuracion-incorrecta',
  mission: 'PC-A no llega al servidor. Encuentra por qué sin cambiar nada a ciegas.',
  start: 'pca',
  topology: {
    devices: [
      host('pca', 'PC-A', 120, 330, '192.168.10.10', 24, { gateway: '192.168.10.1' }),
      sw('sw1', 'SW1', 340, 150, [['Fa0/1'], ['Fa0/2'], ['G0/1']]),
      device('r1', 'router', 'R1', 610, 320, [ifc('G0/0', { ip: '192.168.10.1', prefix: 24 }), ifc('G0/1', { ip: '192.168.20.1', prefix: 24 })]),
      host('srv', 'Server', 880, 150, '192.168.20.10', 24, { http: true }, 'server'),
    ],
    links: [link('l1', 'pca', 'Fa0', 'sw1', 'Fa0/1'), link('l2', 'sw1', 'G0/1', 'r1', 'G0/0'), link('l3', 'r1', 'G0/1', 'srv', 'Fa0')],
  },
  commands: {
    pca: ['ping 192.168.20.10', 'ping 192.168.10.1', 'ipconfig', 'arp -a'],
    r1: ['show ip interface brief', 'show ip route', 'ping 192.168.20.10', 'show arp'],
    srv: ['ipconfig', 'ping 192.168.20.1'],
    sw1: ['show mac address-table'],
  },
  objectives: [
    {
      id: 'predict',
      kind: 'predict',
      title: 'Predice',
      question: 'PC-A sí responde al ping de su gateway. ¿Llegará al servidor?',
      options: ['Sí', 'No'],
      answer: 1,
      explain: 'Que el gateway responda solo demuestra la primera mitad del camino. Falta la otra red y, sobre todo, la vuelta.',
    },
    { id: 'ping', title: 'Lanza el ping de PC-A al servidor', hint: 'Observa en el diagrama dónde aparece la ✕ roja.', check: (c) => pinged(c, 'pca', '192.168.20.10') },
    {
      id: 'evidence',
      title: 'Reúne 2 evidencias',
      hint: 'Prueba ipconfig en PC-A y en Server, o show ip interface brief en R1.',
      progress: (c) => `${Math.min(2, evidenceB(c))}/2`,
      check: (c) => evidenceB(c) >= 2,
    },
    { id: 'hyp', kind: 'choice', fromLab: true, title: 'Elige tu hipótesis', question: '¿Qué explica toda la evidencia?' },
    { id: 'fix', title: 'Aplica el cambio mínimo', hint: 'Abre Server y completa el campo que falta.', check: (c) => c.sim.dev('srv').gateway === '192.168.20.1' },
    { id: 'verify', title: 'Verifica desde PC-A', hint: 'Repite el ping al servidor.', check: (c) => pingOk(c, 'pca', '192.168.20.10') },
  ],
})
function evidenceB(c: LabCtx) {
  return [ran(c, 'pca', /^ipconfig/), ran(c, 'srv', /^ipconfig/), ran(c, 'r1', /^show ip (interface|route)/), ran(c, 'r1', /^ping/), ran(c, 'srv', /^ping/)].filter(Boolean).length
}

const dhcp = (): Scenario => ({
  slug: 'dhcp-wireshark',
  mission: 'Mira cómo un equipo sin IP consigue una con cuatro mensajes: DORA.',
  start: 'cli',
  topology: {
    devices: [
      host('cli', 'Cliente', 170, 320),
      sw('sw1', 'SW1', 500, 140, [['Fa0/1'], ['Fa0/2'], ['Fa0/3']]),
      host('srv', 'Servidor DHCP', 830, 320, '192.168.10.2', 24, { gateway: '192.168.10.1', dhcpServer: { network: '192.168.10.0', prefix: 24, gateway: '192.168.10.1', dns: '192.168.10.2', next: 100 } }, 'server'),
    ],
    links: [link('l1', 'cli', 'Fa0', 'sw1', 'Fa0/1'), link('l2', 'srv', 'Fa0', 'sw1', 'Fa0/2')],
  },
  commands: { cli: ['ipconfig', 'ipconfig /renew', 'ipconfig /all'], srv: ['ipconfig'], sw1: ['show mac address-table'] },
  objectives: [
    { id: 'look', title: 'Comprueba que el Cliente no tiene IP', hint: 'ipconfig en la consola del Cliente.', check: (c) => ran(c, 'cli', /^ipconfig$/) },
    {
      id: 'predict',
      kind: 'predict',
      title: 'Predice',
      question: 'El cliente no conoce al servidor. ¿A quién envía su primer mensaje?',
      options: ['Al servidor DHCP (unicast)', 'A todos (broadcast)', 'Al router'],
      answer: 1,
      explain: 'Sin IP y sin saber quién es el servidor, solo puede gritar a todo el segmento: destino 255.255.255.255 y MAC ff:ff:ff:ff:ff:ff.',
    },
    { id: 'renew', title: 'Pide una dirección', hint: 'Ejecuta ipconfig /renew y mira los 4 paquetes viajar.', check: (c) => c.history.some((h) => h.dev === 'cli' && h.result.action === 'dhcp' && h.result.ok) },
    {
      id: 'dora',
      title: 'Abre los 4 mensajes DORA',
      hint: 'Haz clic en cada fila de la captura: Discover, Offer, Request y ACK.',
      progress: (c) => `${opened(c, DORA)}/4`,
      check: (c) => opened(c, DORA) === 4,
    },
    { id: 'filter', title: 'Filtra solo DHCP', hint: 'Escribe dhcp en el filtro de la captura.', check: (c) => /^\s*(dhcp|bootp)\s*$/i.test(c.filter) },
    {
      id: 'quiz',
      kind: 'choice',
      title: 'Comprueba',
      question: '¿En qué campo del Offer viaja la IP ofrecida?',
      options: ['Transaction ID', 'Your IP (yiaddr)', 'Router (gateway)'],
      answer: 1,
      explain: 'yiaddr (“your IP address”) es la dirección que el servidor propone al cliente.',
    },
  ],
})
const DORA = ['DHCP:Discover', 'DHCP:Offer', 'DHCP:Request', 'DHCP:ACK']

const tcp = (): Scenario => ({
  slug: 'tcp-handshake',
  mission: 'Abre una web y separa la conexión TCP de la petición HTTP.',
  start: 'cli',
  topology: {
    devices: [
      host('cli', 'Cliente', 170, 320, '192.168.10.10', 24, { gateway: '192.168.10.1' }),
      sw('sw1', 'SW1', 500, 140, [['Fa0/1'], ['Fa0/2'], ['Fa0/3']]),
      host('web', 'Servidor web', 830, 320, '192.168.10.20', 24, { http: true, gateway: '192.168.10.1' }, 'server'),
    ],
    links: [link('l1', 'cli', 'Fa0', 'sw1', 'Fa0/1'), link('l2', 'web', 'Fa0', 'sw1', 'Fa0/2')],
  },
  commands: { cli: ['curl http://192.168.10.20', 'ping 192.168.10.20', 'arp -a'], web: ['ipconfig'] },
  objectives: [
    {
      id: 'predict',
      kind: 'predict',
      title: 'Predice',
      question: '¿Qué sale primero del cliente al abrir la web?',
      options: ['La petición GET', 'Un segmento SYN', 'Una solicitud ARP'],
      answer: 2,
      explain: 'Antes de TCP, el cliente necesita la MAC del servidor: ARP. Después viene el SYN y solo al final el GET.',
    },
    { id: 'curl', title: 'Abre la web del servidor', hint: 'Pulsa “curl http://192.168.10.20” en la consola.', check: (c) => c.history.some((h) => h.result.action === 'http' && h.result.ok) },
    { id: 'filter', title: 'Filtra los inicios de conexión', hint: 'Escribe tcp.flags.syn == 1 en el filtro.', check: (c) => /^\s*tcp\.flags\.syn\s*==\s*1\s*$/i.test(c.filter) },
    {
      id: 'open',
      title: 'Abre SYN, SYN-ACK y ACK',
      hint: 'Quita el filtro (o escribe tcp) y haz clic en los tres primeros segmentos TCP.',
      progress: (c) => `${opened(c, HS)}/3`,
      check: (c) => opened(c, HS) === 3,
    },
    {
      id: 'quiz',
      kind: 'choice',
      title: 'Comprueba',
      question: '¿Qué confirma el ACK final del handshake?',
      options: ['Que llegó el HTML', 'Que el cliente recibió el SYN-ACK', 'Que el puerto 80 está cerrado'],
      answer: 1,
      explain: 'El tercer segmento confirma el SYN del servidor. Con eso la conexión queda abierta; el HTTP viaja después, por encima.',
    },
  ],
})
const HS = ['TCP:SYN', 'TCP:SYN, ACK', 'TCP:ACK']

const vlan = (): Scenario => ({
  slug: 'vlan-incorrecta',
  mission: 'Dos equipos de la VLAN 20 no se ven aunque su IP es correcta.',
  start: 'pc1',
  topology: {
    vlans: { 10: 'ADMIN', 20: 'VENTAS' },
    devices: [
      host('pc1', 'PC-1', 170, 320, '192.168.20.11', 24),
      sw('sw1', 'SW1', 500, 140, [['Fa0/1'], ['Fa0/2', 20], ['Fa0/3', 10], ['Fa0/4', 10]]),
      host('pc2', 'PC-2', 830, 320, '192.168.20.12', 24),
    ],
    links: [link('l1', 'pc1', 'Fa0', 'sw1', 'Fa0/2'), link('l2', 'pc2', 'Fa0', 'sw1', 'Fa0/3')],
  },
  commands: {
    pc1: ['ping 192.168.20.12', 'ipconfig', 'arp -a'],
    pc2: ['ipconfig'],
    sw1: ['show vlan brief', 'show interfaces status', 'conf t', 'interface fa0/3', 'switchport access vlan 20', 'end'],
  },
  objectives: [
    { id: 'predict', kind: 'predict', title: 'Predice', question: 'Ambas IP están en 192.168.20.0/24. ¿Responderá el ping?', options: ['Sí', 'No'], answer: 1, explain: 'La IP correcta no basta: si los puertos están en VLAN distintas, las tramas nunca se encuentran.' },
    { id: 'ping', title: 'Ping de PC-1 a PC-2', hint: 'Fíjate hasta dónde llega el ARP.', check: (c) => pinged(c, 'pc1', '192.168.20.12') },
    { id: 'vlan', title: 'Pregúntale al switch', hint: 'En SW1: show vlan brief.', check: (c) => c.history.some((h) => h.dev === 'sw1' && h.result.target === 'vlan') },
    { id: 'hyp', kind: 'choice', fromLab: true, title: 'Elige tu hipótesis', question: '¿Qué explica la evidencia?' },
    { id: 'fix', title: 'Devuelve Fa0/3 a la VLAN 20', hint: 'Con IOS: conf t → interface fa0/3 → switchport access vlan 20. O desde el panel de SW1.', check: (c) => c.sim.dev('sw1').ifaces.find((i) => i.name === 'Fa0/3')?.vlan === 20 },
    { id: 'verify', title: 'Verifica', hint: 'Repite el ping de PC-1 a PC-2.', check: (c) => pingOk(c, 'pc1', '192.168.20.12') },
  ],
})

const builders: Record<string, () => Scenario> = {
  'primera-red': primeraRed,
  'configuracion-incorrecta': configuracionIncorrecta,
  'dhcp-wireshark': dhcp,
  'tcp-handshake': tcp,
  'vlan-incorrecta': vlan,
}

/** Devuelve un escenario nuevo (estado limpio) o null si el laboratorio no tiene simulación. */
export function scenarioFor(slug: string): Scenario | null {
  macSeq = 0
  return builders[slug]?.() ?? null
}

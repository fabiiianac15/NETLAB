import { BCAST, type Device, type Frame, type Iface, type Layer, type Proto, type SimEvent, type TcpFlags, type Topology } from './types'
import { broadcastOf, intToIp, ipToInt, prefixToMask, sameNet } from './net'

/**
 * Motor de simulación didáctico. No pretende ser Packet Tracer: modela lo justo
 * para que cada laboratorio sea verificable (ARP, switching con VLAN de acceso,
 * routing por redes conectadas/estáticas, ICMP, DHCP DORA y TCP + HTTP).
 *
 * Cada comando genera una lista de eventos con un tiempo discreto `t`
 * (1 unidad = un salto por un cable). La interfaz los reproduce como animación.
 */

interface Arrival {
  dev: Device
  ifc: Iface
  t: number
}

interface IpPacket {
  proto: Proto
  srcIp: string
  dstIp: string
  ttl: number
  sport?: number
  dport?: number
  flags?: TcpFlags
  kind: string
  info: string
  extra?: Layer[]
}

interface SendResult {
  dev?: Device
  t: number
  ttl?: number
  /** el fallo ocurrió en el propio emisor (sin ruta, sin gateway…) */
  local?: boolean
  reason?: string
}

const LAYER_COLORS = { eth: 'var(--switch)', arp: 'var(--router)', ip: 'var(--router)', icmp: 'var(--packet)', udp: 'var(--host)', tcp: 'var(--host)', app: 'var(--ink)' }

export class Sim {
  topo: Topology
  events: SimEvent[] = []
  private fid = 1
  private fast = false

  constructor(topo: Topology) {
    this.topo = topo
  }

  /* ---------------- utilidades ---------------- */

  dev(id: string) {
    const d = this.topo.devices.find((x) => x.id === id)
    if (!d) throw new Error(`Dispositivo ${id} no existe`)
    return d
  }
  ifc(d: Device, name: string) {
    return d.ifaces.find((i) => i.name.toLowerCase() === name.toLowerCase())
  }
  peer(devId: string, ifName: string) {
    const l = this.topo.links.find(
      (k) => (k.a.dev === devId && k.a.ifc === ifName) || (k.b.dev === devId && k.b.ifc === ifName),
    )
    if (!l) return null
    const other = l.a.dev === devId && l.a.ifc === ifName ? l.b : l.a
    const dev = this.dev(other.dev)
    return { link: l, dev, ifc: this.ifc(dev, other.ifc)! }
  }
  hostIfc(d: Device) {
    return d.ifaces[0]
  }
  owns(d: Device, ip: string) {
    return d.ifaces.some((i) => i.ip === ip)
  }
  label(mac: string) {
    if (mac === BCAST) return 'Broadcast'
    for (const d of this.topo.devices) {
      const i = d.ifaces.find((x) => x.mac === mac)
      if (i) return d.kind === 'pc' || d.kind === 'server' ? d.label : `${d.label} ${i.name}`
    }
    return mac
  }
  nameOfIp(ip?: string) {
    if (!ip) return ''
    return this.topo.devices.find((d) => this.owns(d, ip))?.label ?? ip
  }

  begin() {
    this.events = []
    this.fast = false
  }
  private emit(e: SimEvent) {
    this.events.push(e)
  }
  print(device: string, text: string, t = 0) {
    this.emit({ t, kind: 'print', device, text })
  }
  get end() {
    return this.events.reduce((m, e) => Math.max(m, e.t + (e.kind === 'hop' ? 1 : 0)), 0)
  }

  /* ---------------- tramas ---------------- */

  private frame(f: Omit<Frame, 'id' | 'layers'>, extra: Layer[] = []): Frame {
    const isArp = f.proto === 'ARP'
    const layers: Layer[] = [
      {
        name: 'Ethernet II',
        short: 'ETH',
        color: LAYER_COLORS.eth,
        fields: [
          ['Destino', f.dst === BCAST ? `${BCAST} (broadcast)` : f.dst],
          ['Origen', f.src],
          ['Tipo', isArp ? '0x0806 (ARP)' : '0x0800 (IPv4)'],
        ],
      },
    ]
    if (!isArp) {
      const proto = f.proto === 'ICMP' ? '1 (ICMP)' : f.proto === 'DHCP' ? '17 (UDP)' : '6 (TCP)'
      layers.push({
        name: 'Internet Protocol v4',
        short: 'IP',
        color: LAYER_COLORS.ip,
        fields: [
          ['Origen', f.srcIp ?? ''],
          ['Destino', f.dstIp ?? ''],
          ['TTL', String(f.ttl ?? 64)],
          ['Protocolo', proto],
        ],
      })
    }
    const frame: Frame = { ...f, id: this.fid++, layers: [...layers, ...extra] }
    return frame
  }

  private capture(frame: Frame, t: number) {
    this.emit({ t, kind: 'capture', frame })
  }
  private drop(device: string, reason: string, t: number) {
    this.emit({ t, kind: 'drop', device, reason })
  }
  private learnArp(d: Device, ip: string, mac: string, t: number) {
    if (d.arp[ip] === mac) return
    d.arp[ip] = mac
    this.emit({ t, kind: 'learn', device: d.id, table: 'arp', key: ip, value: mac })
  }

  /* ---------------- capa 2 ---------------- */

  /** Envía una trama por una interfaz. Devuelve los dispositivos finales que la aceptan. */
  private l2(devId: string, ifName: string, frame: Frame, t: number): Arrival[] {
    const d = this.dev(devId)
    const out = this.ifc(d, ifName)!
    if (!out.up) {
      this.drop(devId, `${ifName} está apagada (shutdown)`, t)
      return []
    }
    const p = this.peer(devId, ifName)
    if (!p) {
      this.drop(devId, `No hay cable conectado en ${ifName}`, t)
      return []
    }
    this.emit({ t, kind: 'hop', link: p.link.id, from: devId, to: p.dev.id, frame, fast: this.fast })
    const at = t + 1
    if (!p.ifc.up) {
      this.drop(p.dev.id, `${p.ifc.name} de ${p.dev.label} está apagada`, at)
      return []
    }

    if (p.dev.kind !== 'switch') {
      return frame.dst === BCAST || frame.dst === p.ifc.mac ? [{ dev: p.dev, ifc: p.ifc, t: at }] : []
    }

    // Switch: aprende el origen y reenvía dentro de la misma VLAN
    const sw = p.dev
    const vlan = p.ifc.vlan ?? 1
    const prev = sw.macTable[frame.src]
    if (!prev || prev.port !== p.ifc.name || prev.vlan !== vlan) {
      sw.macTable[frame.src] = { port: p.ifc.name, vlan }
      this.emit({ t: at, kind: 'learn', device: sw.id, table: 'mac', key: frame.src, value: `${p.ifc.name} · VLAN ${vlan}` })
    }
    const known = frame.dst !== BCAST ? sw.macTable[frame.dst] : undefined
    let ports: Iface[]
    if (known && known.vlan === vlan) {
      ports = known.port === p.ifc.name ? [] : [this.ifc(sw, known.port)!]
    } else {
      ports = sw.ifaces.filter((i) => i.name !== p.ifc.name && (i.vlan ?? 1) === vlan && i.up && this.peer(sw.id, i.name))
    }
    if (!ports.length) {
      this.drop(sw.id, `Ningún otro puerto en la VLAN ${vlan}: la trama no tiene a dónde ir`, at)
      return []
    }
    return ports.flatMap((port) => this.l2(sw.id, port.name, frame, at))
  }

  /* ---------------- ARP ---------------- */

  private resolve(devId: string, ifName: string, ip: string, t: number): { mac?: string; t: number; reason?: string } {
    const d = this.dev(devId)
    if (d.arp[ip]) return { mac: d.arp[ip], t }
    const ifc = this.ifc(d, ifName)!
    const req = this.frame(
      { proto: 'ARP', src: ifc.mac, dst: BCAST, srcIp: ifc.ip, dstIp: ip, kind: 'Request', info: `¿Quién tiene ${ip}? Responde a ${ifc.ip}` },
      [arpLayer(1, ifc.mac, ifc.ip ?? '', '00:00:00:00:00:00', ip)],
    )
    this.capture(req, t)
    const arrivals = this.l2(devId, ifName, req, t)
    const target = arrivals.find((a) => a.ifc.ip === ip && a.ifc.up)
    const last = arrivals.reduce((m, a) => Math.max(m, a.t), t + 1)
    if (!target) {
      this.drop(devId, `Nadie respondió al ARP por ${ip}`, last + 1)
      return { t: last + 1, reason: `Nadie respondió al ARP por ${ip}` }
    }
    this.learnArp(target.dev, ifc.ip ?? '', ifc.mac, target.t)
    const rep = this.frame(
      { proto: 'ARP', src: target.ifc.mac, dst: ifc.mac, srcIp: ip, dstIp: ifc.ip, kind: 'Reply', info: `${ip} está en ${target.ifc.mac}` },
      [arpLayer(2, target.ifc.mac, ip, ifc.mac, ifc.ip ?? '')],
    )
    this.capture(rep, target.t)
    const back = this.l2(target.dev.id, target.ifc.name, rep, target.t).find((a) => a.dev.id === devId)
    if (!back) return { t: target.t + 1, reason: 'La respuesta ARP no volvió' }
    this.learnArp(d, ip, target.ifc.mac, back.t)
    return { mac: target.ifc.mac, t: back.t }
  }

  /* ---------------- capa 3 ---------------- */

  route(d: Device, dstIp: string): { ifc: Iface; nextHop: string } | { reason: string } {
    for (const i of d.ifaces) {
      if (i.ip && i.prefix != null && i.up && sameNet(i.ip, dstIp, i.prefix)) return { ifc: i, nextHop: dstIp }
    }
    if (d.kind === 'router') {
      const r = d.routes?.find((x) => sameNet(x.network, dstIp, x.prefix))
      if (r) {
        const i = d.ifaces.find((x) => x.ip && x.prefix != null && x.up && sameNet(x.ip, r.via, x.prefix))
        if (i) return { ifc: i, nextHop: r.via }
      }
      return { reason: `${d.label} no tiene ruta hacia ${dstIp}` }
    }
    const own = this.hostIfc(d)
    if (!own.ip) return { reason: `${d.label} no tiene dirección IP` }
    if (!d.gateway) return { reason: `${d.label} no tiene gateway: no sabe salir de su red` }
    if (!sameNet(own.ip, d.gateway, own.prefix ?? 24)) return { reason: `El gateway ${d.gateway} no está en la red de ${d.label}` }
    return { ifc: own, nextHop: d.gateway }
  }

  private sendIp(devId: string, pkt: IpPacket, t: number): SendResult {
    const d = this.dev(devId)
    const r = this.route(d, pkt.dstIp)
    if ('reason' in r) {
      this.drop(devId, r.reason, t)
      return { t: t + 1, local: d.kind !== 'router', reason: r.reason }
    }
    const cached = Boolean(d.arp[r.nextHop])
    const res = this.resolve(devId, r.ifc.name, r.nextHop, t)
    if (!res.mac) return { t: res.t, reason: res.reason, local: d.kind !== 'router' }
    if (d.kind === 'router' && !cached) {
      const reason = `${d.label} descartó este paquete mientras resolvía ARP. Es normal en IOS: el siguiente ya pasa.`
      this.drop(devId, reason, res.t)
      return { t: res.t + 1, reason }
    }
    const f = this.frame(
      { proto: pkt.proto, src: r.ifc.mac, dst: res.mac, srcIp: pkt.srcIp, dstIp: pkt.dstIp, ttl: pkt.ttl, sport: pkt.sport, dport: pkt.dport, flags: pkt.flags, kind: pkt.kind, info: pkt.info },
      pkt.extra,
    )
    this.capture(f, res.t)
    const a = this.l2(devId, r.ifc.name, f, res.t)[0]
    if (!a) return { t: res.t + 1, reason: 'La trama se perdió' }
    if (this.owns(a.dev, pkt.dstIp)) return { dev: a.dev, t: a.t, ttl: pkt.ttl }
    if (a.dev.kind === 'router') {
      if (pkt.ttl <= 1) {
        this.drop(a.dev.id, 'TTL agotado', a.t)
        return { t: a.t + 1, reason: 'TTL agotado' }
      }
      return this.sendIp(a.dev.id, { ...pkt, ttl: pkt.ttl - 1 }, a.t)
    }
    this.drop(a.dev.id, `${a.dev.label} recibió un paquete que no es para él`, a.t)
    return { t: a.t + 1, reason: 'Destino equivocado' }
  }

  /* ---------------- comandos de alto nivel ---------------- */

  ping(devId: string, dstIp: string, opts: { count?: number; ios?: boolean } = {}) {
    const count = opts.count ?? 4
    const d = this.dev(devId)
    const srcIp = d.kind === 'router' ? this.route(d, dstIp) : null
    const from = srcIp && 'ifc' in srcIp ? srcIp.ifc.ip! : this.hostIfc(d).ip
    let t = 0
    let ok = 0
    const marks: string[] = []
    if (opts.ios) this.print(devId, `Sending ${count}, 100-byte ICMP Echos to ${dstIp}, timeout is 2 seconds:`)
    else this.print(devId, `Haciendo ping a ${dstIp} con 32 bytes de datos:`)

    if (!from) {
      this.print(devId, 'Error: la interfaz no tiene dirección IP configurada.', 1)
      return { ok: 0, sent: count, t: 2 }
    }

    for (let i = 0; i < count; i++) {
      this.fast = i > 0
      if (this.owns(d, dstIp)) {
        ok++
        opts.ios ? marks.push('!') : this.print(devId, `Respuesta desde ${dstIp}: bytes=32 tiempo<1ms TTL=128`, t + 1)
        t += 1
        continue
      }
      const ttl0 = d.kind === 'router' ? 255 : 128
      const go = this.sendIp(devId, { proto: 'ICMP', srcIp: from, dstIp, ttl: ttl0, kind: 'Echo request', info: `Echo (ping) request  seq=${i + 1}`, extra: [icmpLayer(8, i + 1)] }, t)
      let line: string
      if (!go.dev) {
        line = go.local ? 'Host de destino inaccesible.' : 'Tiempo de espera agotado para esta solicitud.'
        t = go.t + 1
      } else {
        const back = this.sendIp(go.dev.id, { proto: 'ICMP', srcIp: dstIp, dstIp: from, ttl: go.dev.kind === 'router' ? 255 : 128, kind: 'Echo reply', info: `Echo (ping) reply    seq=${i + 1}`, extra: [icmpLayer(0, i + 1)] }, go.t)
        if (back.dev?.id === devId) {
          ok++
          line = `Respuesta desde ${dstIp}: bytes=32 tiempo=${1 + ((i * 3) % 4)}ms TTL=${back.ttl}`
        } else line = 'Tiempo de espera agotado para esta solicitud.'
        t = back.t + 1
      }
      if (opts.ios) marks.push(line.startsWith('Respuesta') ? '!' : '.')
      else this.print(devId, line, t - 1)
    }
    this.fast = false
    if (opts.ios) {
      this.print(devId, marks.join(''), t)
      this.print(devId, `Success rate is ${Math.round((ok / count) * 100)} percent (${ok}/${count})`, t)
    } else {
      this.print(devId, '', t)
      this.print(devId, `Estadísticas de ping para ${dstIp}:`, t)
      this.print(devId, `    Paquetes: enviados = ${count}, recibidos = ${ok}, perdidos = ${count - ok} (${Math.round(((count - ok) / count) * 100)}% perdidos)`, t)
    }
    return { ok, sent: count, t }
  }

  /** DHCP DORA completo. Si no hay servidor, el cliente se autoasigna APIPA. */
  dhcpRenew(devId: string) {
    const d = this.dev(devId)
    const ifc = this.hostIfc(d)
    ifc.ip = undefined
    ifc.prefix = undefined
    d.gateway = undefined
    d.dns = undefined
    const xid = '0x3903f326'
    const udp = (s: number, p: number): Layer => ({ name: 'User Datagram Protocol', short: 'UDP', color: LAYER_COLORS.udp, fields: [['Puerto origen', String(s)], ['Puerto destino', String(p)]] })
    const dhcp = (type: string, rows: [string, string][]): Layer => ({ name: 'Dynamic Host Configuration Protocol', short: 'DHCP', color: LAYER_COLORS.app, fields: [['Tipo de mensaje', type], ['Transaction ID', xid], ...rows] })

    let t = 0
    const discover = this.frame(
      { proto: 'DHCP', src: ifc.mac, dst: BCAST, srcIp: '0.0.0.0', dstIp: '255.255.255.255', ttl: 128, sport: 68, dport: 67, kind: 'Discover', info: `DHCP Discover  xid ${xid}` },
      [udp(68, 67), dhcp('Discover (1)', [['IP del cliente', '0.0.0.0'], ['MAC del cliente', ifc.mac]])],
    )
    this.capture(discover, t)
    const arrivals = this.l2(d.id, ifc.name, discover, t)
    const srv = arrivals.find((a) => a.dev.dhcpServer)
    if (!srv) {
      t = arrivals.reduce((m, a) => Math.max(m, a.t), 1) + 1
      this.emit({ t, kind: 'apply', fn: () => ((ifc.ip = '169.254.23.7'), (ifc.prefix = 16)) })
      this.drop(d.id, 'Ningún servidor DHCP respondió', t)
      this.print(d.id, 'No se pudo contactar con el servidor DHCP.', t)
      this.print(d.id, 'Dirección IPv4 autoconfigurada (APIPA): 169.254.23.7', t)
      return { ok: false, t }
    }
    const pool = srv.dev.dhcpServer!
    const offered = intToIp(((ipToInt(pool.network) & ~0xff) | pool.next) >>> 0)
    const sIp = srv.ifc.ip!
    const opts: [string, string][] = [
      ['Your IP (yiaddr)', offered],
      ['Máscara', prefixToMask(pool.prefix)],
      ['Router (gateway)', pool.gateway],
      ['Servidor DNS', pool.dns],
      ['Concesión', '86400 s'],
    ]
    const offer = this.frame(
      { proto: 'DHCP', src: srv.ifc.mac, dst: BCAST, srcIp: sIp, dstIp: '255.255.255.255', ttl: 128, sport: 67, dport: 68, kind: 'Offer', info: `DHCP Offer  ${offered}` },
      [udp(67, 68), dhcp('Offer (2)', opts)],
    )
    this.capture(offer, srv.t)
    const back = this.l2(srv.dev.id, srv.ifc.name, offer, srv.t).find((a) => a.dev.id === d.id)
    t = back?.t ?? srv.t + 2
    const request = this.frame(
      { proto: 'DHCP', src: ifc.mac, dst: BCAST, srcIp: '0.0.0.0', dstIp: '255.255.255.255', ttl: 128, sport: 68, dport: 67, kind: 'Request', info: `DHCP Request  ${offered}` },
      [udp(68, 67), dhcp('Request (3)', [['IP solicitada', offered], ['Servidor', sIp]])],
    )
    this.capture(request, t)
    const srv2 = this.l2(d.id, ifc.name, request, t).find((a) => a.dev.id === srv.dev.id)
    t = srv2?.t ?? t + 2
    const ack = this.frame(
      { proto: 'DHCP', src: srv.ifc.mac, dst: BCAST, srcIp: sIp, dstIp: '255.255.255.255', ttl: 128, sport: 67, dport: 68, kind: 'ACK', info: `DHCP ACK  ${offered}` },
      [udp(67, 68), dhcp('ACK (5)', opts)],
    )
    this.capture(ack, t)
    const done = this.l2(srv.dev.id, srv.ifc.name, ack, t).find((a) => a.dev.id === d.id)
    t = done?.t ?? t + 2
    pool.next++
    // la configuración se aplica cuando el ACK llega al cliente en la animación
    this.emit({
      t,
      kind: 'apply',
      fn: () => {
        ifc.ip = offered
        ifc.prefix = pool.prefix
        d.gateway = pool.gateway
        d.dns = pool.dns
      },
    })
    this.print(d.id, 'Adaptador Ethernet:', t)
    this.print(d.id, `   Dirección IPv4. . . . . . . : ${offered}`, t)
    this.print(d.id, `   Máscara de subred . . . . . : ${prefixToMask(pool.prefix)}`, t)
    this.print(d.id, `   Puerta de enlace  . . . . . : ${pool.gateway}`, t)
    return { ok: true, t }
  }

  /** Conexión TCP + petición HTTP. */
  http(devId: string, dstIp: string) {
    const d = this.dev(devId)
    const me = this.hostIfc(d).ip
    if (!me) {
      this.print(devId, 'curl: (7) la interfaz no tiene dirección IP', 1)
      return { ok: false, t: 2 }
    }
    const sport = 49152
    const tcp = (flags: TcpFlags, seq: number, ack: number, from: number, to: number): Layer => ({
      name: 'Transmission Control Protocol',
      short: 'TCP',
      color: LAYER_COLORS.tcp,
      fields: [
        ['Puerto origen', String(from)],
        ['Puerto destino', String(to)],
        ['Flags', flagText(flags)],
        ['Seq (relativo)', String(seq)],
        ['Ack (relativo)', flags.ack ? String(ack) : '—'],
      ],
    })
    const seg = (from: string, to: string, flags: TcpFlags, seq: number, ack: number, client: boolean, kind: string, info: string, app?: Layer) =>
      ({
        proto: (app ? 'HTTP' : 'TCP') as Proto,
        srcIp: from,
        dstIp: to,
        ttl: 128,
        sport: client ? sport : 80,
        dport: client ? 80 : sport,
        flags,
        kind,
        info,
        extra: app ? [tcp(flags, seq, ack, client ? sport : 80, client ? 80 : sport), app] : [tcp(flags, seq, ack, client ? sport : 80, client ? 80 : sport)],
      }) satisfies IpPacket

    this.print(devId, `Conectando a ${dstIp}:80…`)
    const syn = this.sendIp(devId, seg(me, dstIp, { syn: true }, 0, 0, true, 'SYN', `${sport} → 80 [SYN] Seq=0`), 0)
    if (!syn.dev) {
      this.print(devId, `curl: (28) no se pudo conectar con ${dstIp}`, syn.t)
      return { ok: false, t: syn.t }
    }
    const srv = syn.dev
    if (!srv.http) {
      this.print(devId, `curl: (7) ${dstIp} rechazó la conexión (puerto 80 cerrado)`, syn.t)
      return { ok: false, t: syn.t }
    }
    const sa = this.sendIp(srv.id, seg(dstIp, me, { syn: true, ack: true }, 0, 1, false, 'SYN, ACK', `80 → ${sport} [SYN, ACK] Seq=0 Ack=1`), syn.t)
    const ack = this.sendIp(devId, seg(me, dstIp, { ack: true }, 1, 1, true, 'ACK', `${sport} → 80 [ACK] Seq=1 Ack=1`), sa.t)
    this.print(devId, 'Conexión TCP establecida (three-way handshake).', ack.t)
    const get: Layer = { name: 'Hypertext Transfer Protocol', short: 'HTTP', color: LAYER_COLORS.app, fields: [['Petición', 'GET / HTTP/1.1'], ['Host', dstIp], ['User-Agent', 'curl/8.9']] }
    const req = this.sendIp(devId, seg(me, dstIp, { psh: true, ack: true }, 1, 1, true, 'GET', 'GET / HTTP/1.1', get), ack.t)
    const ok: Layer = { name: 'Hypertext Transfer Protocol', short: 'HTTP', color: LAYER_COLORS.app, fields: [['Respuesta', 'HTTP/1.1 200 OK'], ['Content-Type', 'text/html'], ['Cuerpo', '<h1>Servidor NETLAB</h1>']] }
    const res = this.sendIp(srv.id, seg(dstIp, me, { psh: true, ack: true }, 1, 79, false, '200 OK', 'HTTP/1.1 200 OK  (text/html)', ok), req.t)
    this.print(devId, 'HTTP/1.1 200 OK', res.t)
    this.print(devId, '<h1>Servidor NETLAB</h1>', res.t)
    return { ok: true, t: res.t }
  }

  /** Datos útiles para el inspector y la consola. */
  broadcastOf(i: Iface) {
    return i.ip && i.prefix != null ? broadcastOf(i.ip, i.prefix) : ''
  }
}

function arpLayer(op: 1 | 2, sMac: string, sIp: string, tMac: string, tIp: string): Layer {
  return {
    name: 'Address Resolution Protocol',
    short: 'ARP',
    color: LAYER_COLORS.arp,
    fields: [
      ['Operación', op === 1 ? 'request (1)' : 'reply (2)'],
      ['MAC del emisor', sMac],
      ['IP del emisor', sIp],
      ['MAC objetivo', tMac],
      ['IP objetivo', tIp],
    ],
  }
}

function icmpLayer(type: 0 | 8, seq: number): Layer {
  return {
    name: 'Internet Control Message Protocol',
    short: 'ICMP',
    color: LAYER_COLORS.icmp,
    fields: [
      ['Tipo', type === 8 ? '8 (Echo request)' : '0 (Echo reply)'],
      ['Identificador', '0x0001'],
      ['Secuencia', String(seq)],
    ],
  }
}

export function flagText(f: TcpFlags) {
  return [f.syn && 'SYN', f.fin && 'FIN', f.psh && 'PSH', f.ack && 'ACK'].filter(Boolean).join(', ') || '—'
}

/** Copia profunda para reiniciar un escenario. */
export function cloneTopo(t: Topology): Topology {
  return structuredClone(t)
}

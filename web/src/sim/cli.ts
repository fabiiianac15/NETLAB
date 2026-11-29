import type { Sim } from './engine'
import type { Device } from './types'
import { isIp, maskToPrefix, prefixToMask, sameNet } from './net'

/** Estado de la consola por dispositivo (modo IOS e interfaz seleccionada). */
export interface CliState {
  mode: 'exec' | 'config' | 'if'
  iface?: string
}

export interface CliResult {
  /** qué hizo el comando, para las misiones */
  action?: 'ping' | 'dhcp' | 'http' | 'show' | 'config' | 'info'
  ok?: boolean
  okCount?: number
  target?: string
}

export function prompt(d: Device, s: CliState) {
  if (d.kind === 'pc' || d.kind === 'server') return 'C:\\>'
  if (s.mode === 'config') return `${d.label}(config)#`
  if (s.mode === 'if') return `${d.label}(config-if)#`
  return `${d.label}#`
}

/** "fa0/3", "f0/3", "FastEthernet 0/3" → "fa0/3"; "g0/1", "gi0/1" → "g0/1" */
export function normIf(s: string) {
  const x = s.toLowerCase().replace(/\s+/g, '')
  const m = x.match(/^([a-z]+)([\d/]+)$/)
  if (!m) return x
  const kind = m[1].startsWith('g') ? 'g' : m[1].startsWith('f') ? 'fa' : m[1]
  return kind + m[2]
}

const pad = (s: string, n: number) => (s.length >= n ? s.slice(0, n - 1) + ' ' : s + ' '.repeat(n - s.length))

export function runCommand(sim: Sim, devId: string, raw: string, state: CliState): CliResult {
  const d = sim.dev(devId)
  const line = raw.trim()
  const out = (text: string) => sim.print(devId, text)
  const lc = line.toLowerCase().replace(/\s+/g, ' ')
  if (!line) return {}

  /* ---------- Hosts (consola tipo Windows) ---------- */
  if (d.kind === 'pc' || d.kind === 'server') {
    const i = sim.hostIfc(d)
    if (lc === 'ipconfig' || lc === 'ipconfig /all') {
      out('Adaptador Ethernet:')
      out(`   Dirección física. . . . . . : ${i.mac}`)
      out(`   Dirección IPv4. . . . . . . : ${i.ip ?? '(sin configurar)'}`)
      out(`   Máscara de subred . . . . . : ${i.prefix != null ? prefixToMask(i.prefix) : '(sin configurar)'}`)
      out(`   Puerta de enlace  . . . . . : ${d.gateway ?? '(vacía)'}`)
      if (lc.endsWith('/all')) out(`   Servidor DNS. . . . . . . . : ${d.dns ?? '(vacío)'}`)
      return { action: 'show' }
    }
    if (lc === 'ipconfig /renew') {
      const r = sim.dhcpRenew(devId)
      return { action: 'dhcp', ok: r.ok }
    }
    if (lc === 'ipconfig /release') {
      i.ip = undefined
      i.prefix = undefined
      d.gateway = undefined
      out('Dirección liberada.')
      return { action: 'config' }
    }
    if (lc === 'arp -a') {
      const rows = Object.entries(d.arp)
      if (!rows.length) out('No se encontraron entradas ARP.')
      else {
        out(`Interfaz: ${i.ip ?? '—'}`)
        out('  Dirección de Internet   Dirección física      Tipo')
        rows.forEach(([ip, mac]) => out(`  ${pad(ip, 24)}${pad(mac, 22)}dinámico`))
      }
      return { action: 'show' }
    }
    if (lc === 'arp -d' || lc === 'arp -d *') {
      d.arp = {}
      out('Caché ARP vaciada.')
      return { action: 'config' }
    }
    const ping = lc.match(/^ping (\S+)$/)
    if (ping) {
      if (!isIp(ping[1])) return err(out, 'La solicitud de ping no pudo encontrar el host. Usa una IP.')
      const r = sim.ping(devId, ping[1])
      return { action: 'ping', ok: r.ok > 0, okCount: r.ok, target: ping[1] }
    }
    const curl = lc.match(/^(?:curl|http) (?:http:\/\/)?([\d.]+)\/?$/)
    if (curl) {
      const r = sim.http(devId, curl[1])
      return { action: 'http', ok: r.ok, target: curl[1] }
    }
    if (lc === 'help' || lc === '?') {
      out('Comandos: ipconfig  ipconfig /all  ipconfig /renew  ping <ip>  arp -a  arp -d  curl http://<ip>')
      return { action: 'info' }
    }
    return err(out, `"${line}" no se reconoce como un comando. Escribe help.`)
  }

  /* ---------- IOS (router / switch) ---------- */
  const words = lc.split(' ')
  const is = (...prefixes: string[]) => prefixes.every((p, k) => words[k] && p.startsWith(words[k]))

  if (lc === 'end') {
    state.mode = 'exec'
    state.iface = undefined
    return {}
  }
  if (lc === 'exit') {
    state.mode = state.mode === 'if' ? 'config' : 'exec'
    state.iface = undefined
    return {}
  }

  if (state.mode === 'exec') {
    if (is('configure', 'terminal') || lc === 'conf t') {
      state.mode = 'config'
      out('Enter configuration commands, one per line.  End with END.')
      return {}
    }
    if (is('show', 'ip', 'interface', 'brief')) {
      out('Interface              IP-Address      OK? Method Status                Protocol')
      d.ifaces.forEach((i) => {
        const linked = Boolean(sim.peer(d.id, i.name))
        const status = !i.up ? 'administratively down' : linked ? 'up' : 'down'
        const proto = i.up && linked ? 'up' : 'down'
        out(`${pad(i.name, 23)}${pad(i.ip ?? 'unassigned', 16)}YES manual ${pad(status, 22)}${proto}`)
      })
      return { action: 'show' }
    }
    if (is('show', 'ip', 'route')) {
      if (d.kind !== 'router') return err(out, '% IP routing not enabled')
      out('Codes: C - connected, S - static')
      out('')
      d.ifaces.filter((i) => i.ip && i.up).forEach((i) => out(`C    ${netStr(i.ip!, i.prefix!)} is directly connected, ${i.name}`))
      d.routes?.forEach((r) => out(`S    ${r.network}/${r.prefix} [1/0] via ${r.via}`))
      return { action: 'show' }
    }
    if (is('show', 'arp')) {
      out('Protocol  Address          Hardware Addr       Interface')
      Object.entries(d.arp).forEach(([ip, mac]) => {
        const via = d.ifaces.find((i) => i.ip && i.prefix != null && sameNet(i.ip, ip, i.prefix))
        out(`Internet  ${pad(ip, 17)}${pad(mac, 20)}${via?.name ?? ''}`)
      })
      d.ifaces.filter((i) => i.ip).forEach((i) => out(`Internet  ${pad(i.ip!, 17)}${pad(i.mac, 20)}${i.name}`))
      return { action: 'show' }
    }
    if (is('show', 'vlan', 'brief')) {
      if (d.kind !== 'switch') return err(out, '% Invalid input detected')
      const vlans = new Map<number, string[]>()
      d.ifaces.forEach((i) => vlans.set(i.vlan ?? 1, [...(vlans.get(i.vlan ?? 1) ?? []), i.name]))
      out('VLAN Name                             Status    Ports')
      out('---- -------------------------------- --------- -------------------------------')
      ;[...vlans.keys()].sort((a, b) => a - b).forEach((v) => {
        const name = sim.topo.vlans?.[v] ?? (v === 1 ? 'default' : `VLAN${String(v).padStart(4, '0')}`)
        out(`${pad(String(v), 5)}${pad(name, 33)}active    ${vlans.get(v)!.join(', ')}`)
      })
      return { action: 'show', target: 'vlan' }
    }
    if (is('show', 'mac', 'address-table') || is('show', 'mac-address-table')) {
      if (d.kind !== 'switch') return err(out, '% Invalid input detected')
      out('Vlan    Mac Address       Type        Ports')
      out('----    -----------       --------    -----')
      const rows = Object.entries(d.macTable)
      if (!rows.length) out('(vacía: el switch aún no ha visto tramas)')
      rows.forEach(([mac, v]) => out(`${pad(String(v.vlan), 8)}${pad(mac, 18)}DYNAMIC     ${v.port}`))
      return { action: 'show' }
    }
    if (is('show', 'interfaces', 'status')) {
      out('Port      Status       Vlan')
      d.ifaces.forEach((i) => out(`${pad(i.name, 10)}${pad(!i.up ? 'disabled' : sim.peer(d.id, i.name) ? 'connected' : 'notconnect', 13)}${i.vlan ?? (d.kind === 'router' ? 'routed' : 1)}`))
      return { action: 'show', target: 'vlan' }
    }
    if (is('show', 'running-config')) {
      out(`hostname ${d.label}`)
      d.ifaces.forEach((i) => {
        out('!')
        out(`interface ${i.name}`)
        if (i.vlan != null) out(` switchport access vlan ${i.vlan}`)
        if (i.ip) out(` ip address ${i.ip} ${prefixToMask(i.prefix!)}`)
        if (!i.up) out(' shutdown')
      })
      d.routes?.forEach((r) => out(`ip route ${r.network} ${prefixToMask(r.prefix)} ${r.via}`))
      return { action: 'show', target: 'vlan' }
    }
    const ping = lc.match(/^ping (\S+)$/)
    if (ping && isIp(ping[1])) {
      const r = sim.ping(devId, ping[1], { count: 5, ios: true })
      return { action: 'ping', ok: r.ok > 0, okCount: r.ok, target: ping[1] }
    }
    return err(out, `% Invalid input detected: "${line}"`)
  }

  if (state.mode === 'config') {
    const m = lc.match(/^int(?:erface)? (.+)$/)
    if (m) {
      const name = normIf(m[1])
      const i = d.ifaces.find((x) => x.name.toLowerCase() === name)
      if (!i) return err(out, `% Interfaz ${m[1]} no existe en ${d.label}`)
      state.mode = 'if'
      state.iface = i.name
      return {}
    }
    const r = lc.match(/^ip route ([\d.]+) ([\d.]+) ([\d.]+)$/)
    if (r && d.kind === 'router') {
      const p = maskToPrefix(r[2])
      if (p == null) return err(out, '% Máscara inválida')
      d.routes = [...(d.routes ?? []), { network: r[1], prefix: p, via: r[3] }]
      return { action: 'config' }
    }
    return err(out, `% Invalid input detected: "${line}"`)
  }

  // modo interfaz
  const i = d.ifaces.find((x) => x.name === state.iface)!
  if (lc === 'shutdown' || lc === 'shut') {
    i.up = false
    out(`%LINK-5-CHANGED: Interface ${i.name}, changed state to administratively down`)
    return { action: 'config' }
  }
  if (lc === 'no shutdown' || lc === 'no shut') {
    i.up = true
    out(`%LINK-5-CHANGED: Interface ${i.name}, changed state to up`)
    return { action: 'config' }
  }
  const vl = lc.match(/^switchport access vlan (\d+)$/)
  if (vl) {
    if (d.kind !== 'switch') return err(out, '% Solo en switches')
    i.vlan = Number(vl[1])
    Object.keys(d.macTable).forEach((k) => d.macTable[k].port === i.name && delete d.macTable[k])
    return { action: 'config' }
  }
  if (lc === 'switchport mode access') return { action: 'config' }
  const ip = lc.match(/^ip address ([\d.]+) ([\d.]+)$/)
  if (ip) {
    const p = maskToPrefix(ip[2])
    if (!isIp(ip[1]) || p == null) return err(out, '% Dirección o máscara inválida')
    i.ip = ip[1]
    i.prefix = p
    return { action: 'config' }
  }
  return err(out, `% Invalid input detected: "${line}"`)
}

function err(out: (s: string) => void, msg: string): CliResult {
  out(msg)
  return {}
}

function netStr(ip: string, prefix: number) {
  const parts = ip.split('.').map(Number)
  const mask = prefixToMask(prefix).split('.').map(Number)
  return `${parts.map((p, k) => p & mask[k]).join('.')}/${prefix}`
}

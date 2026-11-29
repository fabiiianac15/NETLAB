import { describe, expect, it } from 'vitest'
import { Sim } from '../engine'
import { runCommand, type CliState } from '../cli'
import { scenarioFor } from '../scenarios'
import { compileFilter } from '../filter'
import type { Frame } from '../types'

function lab(slug: string) {
  const sc = scenarioFor(slug)!
  const sim = new Sim(sc.topology)
  const states: Record<string, CliState> = {}
  const run = (dev: string, cmd: string) => {
    sim.begin()
    const res = runCommand(sim, dev, cmd, (states[dev] ??= { mode: 'exec' }))
    sim.events.forEach((e) => e.kind === 'apply' && e.fn())
    const lines = sim.events.filter((e) => e.kind === 'print').map((e) => (e as { text: string }).text)
    const frames = sim.events.filter((e) => e.kind === 'capture').map((e) => (e as { frame: Frame }).frame)
    const drops = sim.events.filter((e) => e.kind === 'drop').map((e) => (e as { reason: string }).reason)
    return { res, lines, frames, drops }
  }
  return { sim, run }
}

describe('Laboratorio A · primera red', () => {
  it('sin IP en PC-B el ping falla; con IP responde 4/4 y aprende ARP', () => {
    const { sim, run } = lab('primera-red')
    expect(run('pca', 'ping 192.168.10.20').res.okCount).toBe(0)
    const b = sim.dev('pcb').ifaces[0]
    b.ip = '192.168.10.20'
    b.prefix = 24
    const r = run('pca', 'ping 192.168.10.20')
    expect(r.res.okCount).toBe(4)
    expect(r.frames[0].proto).toBe('ARP')
    expect(sim.dev('pca').arp['192.168.10.20']).toBe(b.mac)
    expect(Object.keys(sim.dev('sw1').macTable)).toHaveLength(2)
  })
})

describe('Laboratorio B · configuración incorrecta', () => {
  it('el eco llega pero no vuelve por falta de gateway; con gateway responde', () => {
    const { sim, run } = lab('configuracion-incorrecta')
    expect(run('pca', 'ping 192.168.10.1').res.okCount).toBe(4)
    const fail = run('pca', 'ping 192.168.20.10')
    expect(fail.res.okCount).toBe(0)
    expect(fail.drops.some((d) => d.includes('descartó este paquete mientras resolvía ARP'))).toBe(true)
    expect(fail.drops.some((d) => d.includes('Server no tiene gateway'))).toBe(true)
    sim.dev('srv').gateway = '192.168.20.1'
    const ok = run('pca', 'ping 192.168.20.10')
    expect(ok.res.okCount).toBe(4)
    expect(ok.lines.some((l) => l.includes('TTL=127'))).toBe(true)
  })
  it('show ip interface brief muestra las dos interfaces', () => {
    const { run } = lab('configuracion-incorrecta')
    const out = run('r1', 'show ip interface brief').lines.join('\n')
    expect(out).toContain('192.168.10.1')
    expect(out).toContain('192.168.20.1')
  })
})

describe('Laboratorio C · DHCP', () => {
  it('produce Discover, Offer, Request y ACK y configura al cliente', () => {
    const { sim, run } = lab('dhcp-wireshark')
    const r = run('cli', 'ipconfig /renew')
    expect(r.frames.map((f) => f.kind)).toEqual(['Discover', 'Offer', 'Request', 'ACK'])
    expect(r.frames[0].dst).toBe('ff:ff:ff:ff:ff:ff')
    expect(sim.dev('cli').ifaces[0].ip).toBe('192.168.10.100')
    expect(sim.dev('cli').gateway).toBe('192.168.10.1')
  })
})

describe('Laboratorio D · TCP', () => {
  it('ARP, handshake y HTTP en orden', () => {
    const { run } = lab('tcp-handshake')
    const kinds = run('cli', 'curl http://192.168.10.20').frames.map((f) => `${f.proto}:${f.kind}`)
    expect(kinds).toEqual(['ARP:Request', 'ARP:Reply', 'TCP:SYN', 'TCP:SYN, ACK', 'TCP:ACK', 'HTTP:GET', 'HTTP:200 OK'])
  })
})

describe('Laboratorio E · VLAN', () => {
  it('falla con puertos en VLAN distintas y se corrige por CLI', () => {
    const { sim, run } = lab('vlan-incorrecta')
    const fail = run('pc1', 'ping 192.168.20.12')
    expect(fail.res.okCount).toBe(0)
    expect(fail.drops.some((d) => d.includes('VLAN 20'))).toBe(true)
    expect(run('sw1', 'show vlan brief').lines.join('\n')).toMatch(/10\s+ADMIN.*Fa0\/3/)
    for (const c of ['conf t', 'interface fa0/3', 'switchport access vlan 20', 'end']) run('sw1', c)
    expect(sim.dev('sw1').ifaces.find((i) => i.name === 'Fa0/3')?.vlan).toBe(20)
    expect(run('pc1', 'ping 192.168.20.12').res.okCount).toBe(4)
  })
})

describe('Filtros de visualización', () => {
  const { run } = lab('tcp-handshake')
  const frames = run('cli', 'curl http://192.168.10.20').frames
  const count = (f: string) => {
    const c = compileFilter(f)
    if (!c.ok) throw new Error(c.error)
    return frames.filter(c.test).length
  }
  it('soporta protocolos, campos y operadores', () => {
    expect(count('arp')).toBe(2)
    expect(count('tcp.flags.syn == 1')).toBe(2)
    expect(count('tcp && !http')).toBe(3)
    expect(count('http || arp')).toBe(4)
    expect(count('eth.dst == ff:ff:ff:ff:ff:ff')).toBe(1)
    expect(count('ip.src == 192.168.10.20 and tcp.port == 80')).toBe(2)
  })
  it('informa de errores', () => {
    expect(compileFilter('tcp.flags.banana == 1').ok).toBe(false)
    expect(compileFilter('(arp').ok).toBe(false)
  })
})

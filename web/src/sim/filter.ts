import type { Frame } from './types'
import { BCAST } from './types'

/**
 * Subconjunto de filtros de visualización de Wireshark:
 *   arp  icmp  dhcp  bootp  tcp  udp  http  ip  eth
 *   ip.addr / ip.src / ip.dst == x.x.x.x
 *   eth.addr / eth.src / eth.dst == mac   (eth.dst == ff:ff:ff:ff:ff:ff)
 *   tcp.port / udp.port / tcp.srcport / tcp.dstport == n
 *   tcp.flags.syn / tcp.flags.ack / tcp.flags.fin == 0|1
 *   combinaciones con  &&  ||  !  and  or  not  y paréntesis
 */
export type Compiled = { ok: true; test: (f: Frame) => boolean } | { ok: false; error: string }

type Tok = { k: 'op' | 'lp' | 'rp' | 'not' | 'atom'; v: string }

function lex(src: string): Tok[] {
  const toks: Tok[] = []
  const re = /\s*(\(|\)|&&|\|\||!(?!=)|\band\b|\bor\b|\bnot\b|[a-z][\w.]*(?:\s*(?:==|!=)\s*[\w.:]+)?)/giy
  let m: RegExpExecArray | null
  let pos = 0
  while (pos < src.length) {
    re.lastIndex = pos
    m = re.exec(src)
    if (!m || m[0].trim() === '') {
      if (src.slice(pos).trim() === '') break
      throw new Error(`No entiendo "${src.slice(pos).trim()}"`)
    }
    const v = m[1].toLowerCase()
    if (v === '(') toks.push({ k: 'lp', v })
    else if (v === ')') toks.push({ k: 'rp', v })
    else if (v === '&&' || v === 'and') toks.push({ k: 'op', v: '&&' })
    else if (v === '||' || v === 'or') toks.push({ k: 'op', v: '||' })
    else if (v === '!' || v === 'not') toks.push({ k: 'not', v })
    else toks.push({ k: 'atom', v: m[1].trim() })
    pos = re.lastIndex
  }
  return toks
}

function atom(expr: string): (f: Frame) => boolean {
  const m = expr.match(/^([a-z][\w.]*)\s*(==|!=)\s*([\w.:]+)$/i)
  if (!m) {
    const p = expr.toLowerCase()
    const byProto: Record<string, (f: Frame) => boolean> = {
      arp: (f) => f.proto === 'ARP',
      icmp: (f) => f.proto === 'ICMP',
      dhcp: (f) => f.proto === 'DHCP',
      bootp: (f) => f.proto === 'DHCP',
      udp: (f) => f.proto === 'DHCP',
      tcp: (f) => f.proto === 'TCP' || f.proto === 'HTTP',
      http: (f) => f.proto === 'HTTP',
      ip: (f) => f.proto !== 'ARP',
      eth: () => true,
    }
    if (!byProto[p]) throw new Error(`Campo o protocolo desconocido: "${expr}"`)
    return byProto[p]
  }
  const [, field, op, raw] = m
  const val = raw.toLowerCase()
  const num = (n?: number) => String(n ?? '')
  const flag = (b?: boolean) => (b ? '1' : '0')
  const getters: Record<string, (f: Frame) => string[]> = {
    'ip.addr': (f) => [f.srcIp ?? '', f.dstIp ?? ''],
    'ip.src': (f) => [f.srcIp ?? ''],
    'ip.dst': (f) => [f.dstIp ?? ''],
    'eth.addr': (f) => [f.src, f.dst],
    'eth.src': (f) => [f.src],
    'eth.dst': (f) => [f.dst],
    'tcp.port': (f) => (f.flags ? [num(f.sport), num(f.dport)] : []),
    'tcp.srcport': (f) => (f.flags ? [num(f.sport)] : []),
    'tcp.dstport': (f) => (f.flags ? [num(f.dport)] : []),
    'udp.port': (f) => (f.proto === 'DHCP' ? [num(f.sport), num(f.dport)] : []),
    'tcp.flags.syn': (f) => (f.flags ? [flag(f.flags.syn)] : []),
    'tcp.flags.ack': (f) => (f.flags ? [flag(f.flags.ack)] : []),
    'tcp.flags.fin': (f) => (f.flags ? [flag(f.flags.fin)] : []),
    'arp.opcode': (f) => (f.proto === 'ARP' ? [f.kind === 'Request' ? '1' : '2'] : []),
    'icmp.type': (f) => (f.proto === 'ICMP' ? [f.kind === 'Echo request' ? '8' : '0'] : []),
  }
  const g = getters[field.toLowerCase()]
  if (!g) throw new Error(`Campo desconocido: "${field}"`)
  const target = val === 'broadcast' ? BCAST : val
  return op === '==' ? (f) => g(f).includes(target) : (f) => g(f).length > 0 && !g(f).includes(target)
}

export function compileFilter(src: string): Compiled {
  if (!src.trim()) return { ok: true, test: () => true }
  try {
    const toks = lex(src)
    let i = 0
    const peek = () => toks[i]
    const parseOr = (): ((f: Frame) => boolean) => {
      let left = parseAnd()
      while (peek()?.k === 'op' && peek().v === '||') {
        i++
        const r = parseAnd()
        const l = left
        left = (f) => l(f) || r(f)
      }
      return left
    }
    const parseAnd = (): ((f: Frame) => boolean) => {
      let left = parseNot()
      while (peek()?.k === 'op' && peek().v === '&&') {
        i++
        const r = parseNot()
        const l = left
        left = (f) => l(f) && r(f)
      }
      return left
    }
    const parseNot = (): ((f: Frame) => boolean) => {
      if (peek()?.k === 'not') {
        i++
        const inner = parseNot()
        return (f) => !inner(f)
      }
      const t = toks[i++]
      if (!t) throw new Error('Filtro incompleto')
      if (t.k === 'lp') {
        const e = parseOr()
        if (toks[i++]?.k !== 'rp') throw new Error('Falta cerrar el paréntesis')
        return e
      }
      if (t.k !== 'atom') throw new Error(`No esperaba "${t.v}"`)
      return atom(t.v)
    }
    const fn = parseOr()
    if (i < toks.length) throw new Error(`Sobra "${toks[i].v}"`)
    return { ok: true, test: fn }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

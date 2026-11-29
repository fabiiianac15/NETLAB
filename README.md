<div align="center">

<img src="docs/capturas/inicio.jpg" alt="Página de inicio de NETLAB" width="100%" />

# NETLAB

**Aprender redes haciendo redes.**

Plataforma web para estudiar Redes de Computadoras desde cero con laboratorios que se pueden tocar:
la red se anima mientras trabajas, los fallos aparecen donde ocurren y cada práctica termina con una verificación.

![Vue 3](https://img.shields.io/badge/Vue-3-17876b?style=flat-square&logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-2e5bd6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-111514?style=flat-square&logo=vite&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP-3-d99a12?style=flat-square&logo=greensock&logoColor=white)
![Prismic](https://img.shields.io/badge/Prismic-CMS-e5482c?style=flat-square&logo=prismic&logoColor=white)
![Tests](https://img.shields.io/badge/tests-8%20unit%20%C2%B7%2018%20e2e-17876b?style=flat-square)

[Laboratorios](#laboratorios) · [Empezar](#empezar) · [Estructura](#estructura-del-repositorio) · [Contenido en Prismic](#contenido-en-prismic) · [Propuesta](#documento-de-propuesta)

</div>

---

## Qué es

Los tutoriales de redes suelen explicar con párrafos lo que pasa dentro de un cable. En NETLAB el estudiante lanza un `ping` y **ve** la solicitud ARP salir en broadcast, el switch aprender la MAC, el router descartar el primer eco y el servidor quedarse sin ruta de vuelta. Después tiene que explicar por qué.

Cada laboratorio sigue el método de diagnóstico de la propuesta: predecir qué va a pasar, reunir evidencia, elegir una hipótesis, aplicar el cambio mínimo y verificar.

NETLAB acompaña a Cisco Packet Tracer y a Wireshark. No los reemplaza: el simulador del navegador modela lo justo para que cada fallo se pueda ver y comprobar.

<table>
  <tr>
    <td width="68%"><img src="docs/capturas/laboratorio-diagnostico.jpg" alt="Laboratorio de diagnóstico con descartes marcados en la topología" /></td>
    <td width="32%"><img src="docs/capturas/movil.jpg" alt="Laboratorio de VLAN en un móvil" /></td>
  </tr>
  <tr>
    <td><sub>El ping de PC-A no vuelve. La ✕ en R1 explica la pérdida del primer eco por ARP; la del servidor muestra que no tiene gateway.</sub></td>
    <td><sub>En móvil la topología queda fija arriba mientras se usa la consola.</sub></td>
  </tr>
</table>

## Laboratorios

| Código | Laboratorio | Herramienta | Qué se aprende |
| --- | --- | --- | --- |
| `LAB-NET-001` | Primera red y primer ping | Packet Tracer | Configurar IPv4, ARP y tabla MAC en una LAN |
| `LAB-NET-002` | Encontrar una configuración incorrecta | Packet Tracer | Diagnóstico por evidencia: falta el gateway del servidor |
| `LAB-WSH-001` | Observar DHCP en Wireshark | Wireshark | Los cuatro mensajes DORA y el campo `yiaddr` |
| `LAB-WSH-002` | TCP three-way handshake | Wireshark | SYN, SYN-ACK, ACK y por qué el GET viaja después |
| `LAB-NET-003` | VLAN incorrecta | Packet Tracer | Un puerto en la VLAN equivocada y su corrección con IOS |

Dentro de cada laboratorio hay cuatro piezas que trabajan juntas.

**Topología animada.** Cada trama recorre el cable con el color de su protocolo. El broadcast llega a todos los puertos de la VLAN. Cuando algo se descarta aparece una ✕ con el motivo en una frase, y cuando un equipo aprende una dirección se ve la etiqueta junto a él. Al hacer clic en un equipo se abre su panel: IP, máscara, gateway, VLAN por puerto, interfaces y tablas ARP o MAC en vivo.

**Consola.** Los comandos sugeridos se pulsan como botones. También se puede escribir: consola de Windows en los PC (`ipconfig`, `ping`, `arp -a`, `ipconfig /renew`, `curl`) e IOS en routers y switches (`show ip interface brief`, `show vlan brief`, `show mac address-table`, `conf t`, `interface fa0/3`, `switchport access vlan 20`, `ip address`, `shutdown`).

**Captura estilo Wireshark.** Los paquetes entran a la lista mientras viajan. El filtro acepta la sintaxis de visualización de Wireshark (`arp`, `tcp.flags.syn == 1`, `ip.addr == 192.168.10.10`, `&&`, `||`, `!`) y se pone en rojo si la expresión no es válida. Cada paquete se abre por capas, y la pestaña **Flujo** dibuja el diagrama de quién habla con quién.

**Misión.** Pasos cortos con uno solo desplegado a la vez. Hay predicciones que se corrigen al final, hipótesis con retroalimentación y pistas graduales que se registran sin penalizar.

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/laboratorio-flujo.jpg" alt="Diagrama de flujo del handshake TCP" /></td>
    <td width="50%"><img src="docs/capturas/laboratorio-captura.jpg" alt="Detalle de un paquete ICMP por capas" /></td>
  </tr>
  <tr>
    <td><sub>Handshake TCP: el ARP sale antes que el SYN.</sub></td>
    <td><sub>Detalle de un eco ICMP: Ethernet, IPv4 e ICMP con sus campos.</sub></td>
  </tr>
</table>

## Empezar

Requisitos: Node.js 20.19 o superior (o 22.12+).

```bash
git clone https://github.com/fabiiianac15/NETLAB.git
cd NETLAB/web
npm install
npm run dev
```

La web queda en `http://localhost:5173`. `npm run dev` ocupa la terminal mientras la web esté encendida; se apaga con `Ctrl + C`.

| Comando | Para qué |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compilación de producción en `web/dist` |
| `npm test` | Pruebas unitarias del simulador (Vitest) |
| `npm run test:e2e` | Pruebas de extremo a extremo (Playwright: escritorio, móvil y movimiento reducido) |
| `npm run prismic:migrate` | Sube el contenido local a Prismic |

Todos los comandos se ejecutan dentro de `web/`.

## Estructura del repositorio

```
NETLAB/
├── NETLAB_propuesta_plataforma_redes.docx   Documento de visión, currículo y arquitectura
├── docs/capturas/                           Imágenes de este README
└── web/                                     Aplicación (Vue + Vite)
    ├── src/
    │   ├── sim/            Simulador de red: motor, consola, filtros y escenarios
    │   ├── components/lab/ Laboratorio: topología, consola, captura, inspector, misión
    │   ├── components/     Efectos de la portada y piezas compartidas
    │   ├── views/          Inicio, ruta, lección, laboratorios, glosario
    │   ├── content/        Contenido local (respaldo si Prismic no responde)
    │   └── lib/            Cliente de Prismic y scroll suave
    ├── prismic/customtypes/ Tipos de contenido: lesson, lab, glossary_term
    ├── scripts/            Migración del contenido a Prismic
    └── tests/              Pruebas E2E con Playwright
```

## Tecnología

| Capa | Herramientas |
| --- | --- |
| Interfaz | Vue 3, TypeScript, Vue Router, CSS propio con tokens |
| Movimiento | GSAP (ScrollTrigger, SplitText, Draggable, Inertia) y Lenis |
| Contenido | Prismic, con respaldo local versionado en Git |
| Simulación | Motor propio en TypeScript: ARP, switching con VLAN, routing, ICMP, DHCP, TCP y HTTP |
| Pruebas | Vitest para el motor, Playwright para los recorridos completos |
| Despliegue | Vercel (`web/vercel.json`) |

La portada usa parallax, marquee, text reveal, una sección fijada con blobs gooey para la encapsulación, ink fill, scroll horizontal fijado, cursor swarm y tarjetas arrastrables. Con `prefers-reduced-motion` todo eso se desactiva y el contenido queda visible sin animación.

## Contenido en Prismic

Las lecciones, los laboratorios y el glosario se editan en Prismic. Si el repositorio no está configurado o no responde, la web usa `web/src/content/local.ts`.

1. Crea `web/.env` a partir de `web/.env.example` con `VITE_PRISMIC_REPO=<nombre-del-repositorio>`.
2. Importa los tipos de `web/prismic/customtypes/`.
3. Para cargar el contenido inicial: `PRISMIC_WRITE_TOKEN=<token> npm run prismic:migrate`. El token de escritura se genera en Settings → API & Security y nunca se guarda en el repositorio.

Un laboratorio nuevo creado en Prismic aparece como guía en texto. Para que tenga simulación hay que escribir su escenario en `web/src/sim/scenarios.ts` con el mismo `slug`.

## Despliegue

En Vercel se importa el repositorio con **Root Directory** en `web` y la variable `VITE_PRISMIC_REPO`. Cada `git push` publica una versión nueva. Los cambios de contenido publicados en Prismic se ven al recargar, sin desplegar.

## Documento de propuesta

[`NETLAB_propuesta_plataforma_redes.docx`](NETLAB_propuesta_plataforma_redes.docx) recoge la visión del proyecto: público, principios pedagógicos, ruta curricular de diez niveles, el modo troubleshooting, el banco de errores, la arquitectura y el plan por iteraciones. Esta web implementa el primer paquete de contenido que define la sección 17 del documento.

## Hoja de ruta

- [x] Ruta curricular, cinco lecciones con quiz y glosario
- [x] Cinco laboratorios con simulación, captura y misión guiada
- [x] Contenido editable en Prismic
- [ ] Visor de archivos PCAP/PCAPNG reales en el navegador
- [ ] Cuentas de usuario y progreso guardado en servidor
- [ ] Editor visual de topologías
- [ ] Validación automática de configuraciones exportadas de Packet Tracer
- [ ] Escenarios para los niveles 3 a 9 (STP, OSPF, NAT, ACL)

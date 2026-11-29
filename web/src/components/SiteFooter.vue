<template>
  <footer class="foot">
    <div class="wrap row">
      <p class="mono">NETLAB · Aprender redes haciendo redes · v1.0</p>
      <p class="mono">
        Herramientas:
        <a href="https://www.netacad.com/cisco-packet-tracer" target="_blank" rel="noopener">Packet Tracer</a> ·
        <a href="https://www.wireshark.org/docs/wsug_html_chunked/" target="_blank" rel="noopener">Wireshark</a>
      </p>
    </div>
  </footer>
</template>

<style scoped>
.foot {
  padding-block: 28px;
  border-top: 1px solid var(--line);
  color: var(--mute);
}
.row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
}
a {
  color: var(--ink);
}
</style>

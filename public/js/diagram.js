// public/js/diagram.js
function renderComplexDiagram(subunits, { size = 260 } = {}) {
  const center = size / 2;
  const hubRadius = 15;
  const nodeRadius = 9;
  const orbitRadius = size / 2 - nodeRadius - 14;

  const MAX_NODES = 16;
  const shown = subunits.slice(0, MAX_NODES);
  const overflow = subunits.length - shown.length;
  const angleStep = (2 * Math.PI) / Math.max(shown.length, 1);

  const edges = [];
  const nodes = [];

  shown.forEach((subunit, i) => {
    const angle = i * angleStep - Math.PI / 2;
    const x = center + orbitRadius * Math.cos(angle);
    const y = center + orbitRadius * Math.sin(angle);

    edges.push(`<line x1="${center}" y1="${center}" x2="${x}" y2="${y}" class="diagram-edge" />`);

    const label = escapeXml(subunit.gene_name || subunit.uniprot_id);
    nodes.push(`
      <g class="diagram-node" data-uniprot="${escapeXml(subunit.uniprot_id)}">
        <circle cx="${x}" cy="${y}" r="${nodeRadius}" class="diagram-node__circle" />
        <text x="${x}" y="${y + nodeRadius + 13}" class="diagram-node__label" text-anchor="middle">${label}</text>
      </g>
    `);
  });

  const overflowPadding = overflow > 0 ? 26 : 0;
  const svgHeight = size + overflowPadding;
  const overflowLabel =
    overflow > 0
      ? `<text x="${center}" y="${size + 16}" class="diagram-overflow" text-anchor="middle">+${overflow} other subunits</text>`
      : "";

  return `
    <svg viewBox="0 0 ${size} ${svgHeight}" class="diagram" role="img" aria-label="Subunit network of the complex">
      <defs>
        <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      ${edges.join("")}
      ${nodes.join("")}
      <circle cx="${center}" cy="${center}" r="${hubRadius}" class="diagram-hub" filter="url(#glow)" />
      ${overflowLabel}
    </svg>
  `;
}

function escapeXml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
  }[c]));
}
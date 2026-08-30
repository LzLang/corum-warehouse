// public/js/diagram.js
// This module provides a function to render a simple diagram of a protein complex based on its subunits

function renderComplexDiagram(subunits, { size = 260 } = {}) {
  const center = size / 2;
  const orbitRadius = size / 2 - 24;
  const angleStep = (2 * Math.PI) / Math.max(subunits.length, 1);

  const edges = [];
  const nodes = [];
  subunits.forEach((s, i) => {
    const angle = i * angleStep - Math.PI / 2;
    const x = center + orbitRadius * Math.cos(angle);
    const y = center + orbitRadius * Math.sin(angle);
    edges.push(`<line x1="${center}" y1="${center}" x2="${x}" y2="${y}" class="diagram-edge" />`);
    nodes.push(`<circle cx="${x}" cy="${y}" r="9" data-uniprot="${s.uniprot_id}" class="diagram-node__circle diagram-node" />`);
  });

  return `<svg viewBox="0 0 ${size} ${size}" class="diagram">
    ${edges.join("")}
    ${nodes.join("")}
    <circle cx="${center}" cy="${center}" r="15" class="diagram-hub" />
  </svg>`;
}
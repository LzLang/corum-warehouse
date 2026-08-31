// public/js/diagram.js
// This module provides a function to render a complex diagram as an SVG element based on the provided subunits and size.
// The renderComplexDiagram function takes an array of subunits and an optional size parameter, 
// and generates an SVG representation of the complex diagram.
// The diagram consists of a central hub representing the complex and nodes representing the subunits arranged in a circular layout.
// The function calculates the positions of the nodes based on the number of subunits and the specified size, 
// and creates SVG elements for edges, nodes, and labels.
// If there are more subunits than the maximum allowed (16), an overflow label is displayed indicating the number of additional subunits.
// The escapeXml function is used to escape special characters in subunit names to ensure valid XML output.

// Function to render a complex diagram as an SVG element
// subunits: an array of subunit objects, each containing gene_name and uniprot_id properties
// options: an optional object containing a size property to specify the size of the diagram (default is 260)
// Returns an SVG string representing the complex diagram
// The diagram consists of a central hub and nodes representing the subunits arranged in a circular layout
// If there are more subunits than the maximum allowed (16), an overflow label is displayed indicating 
// the number of additional subunits
function renderComplexDiagram(subunits, { size = 260 } = {}) {
  // Calculate the center of the diagram, hub radius, node radius, and orbit radius based on the specified size
  const center = size / 2;
  const hubRadius = 15;
  const nodeRadius = 9;
  const orbitRadius = size / 2 - nodeRadius - 14;

  // Limit the number of displayed nodes to a maximum of 16 and calculate the number of overflow subunits
  const MAX_NODES = 16;
  const shown = subunits.slice(0, MAX_NODES);
  const overflow = subunits.length - shown.length;
  const angleStep = (2 * Math.PI) / Math.max(shown.length, 1);

  // Initialize arrays to hold the SVG elements for edges and nodes
  const edges = [];
  const nodes = [];

  // Iterate over the displayed subunits and calculate their positions in a circular layout
  shown.forEach((subunit, i) => {
    const angle = i * angleStep - Math.PI / 2;
    const x = center + orbitRadius * Math.cos(angle);
    const y = center + orbitRadius * Math.sin(angle);

    // Create an SVG line element representing the edge from the central hub to the subunit node
    edges.push(`<line x1="${center}" y1="${center}" x2="${x}" y2="${y}" class="diagram-edge" />`);

    // Create an SVG group element representing the subunit node with a circle and label
    const label = escapeXml(subunit.gene_name || subunit.uniprot_id);
    nodes.push(`
      <g class="diagram-node" data-uniprot="${escapeXml(subunit.uniprot_id)}">
        <circle cx="${x}" cy="${y}" r="${nodeRadius}" class="diagram-node__circle" />
        <text x="${x}" y="${y + nodeRadius + 13}" class="diagram-node__label" text-anchor="middle">${label}</text>
      </g>
    `);
  });

  // Calculate the SVG height based on the specified size and any overflow subunits
  const overflowPadding = overflow > 0 ? 26 : 0;
  const svgHeight = size + overflowPadding;
  const overflowLabel =
    overflow > 0
      ? `<text x="${center}" y="${size + 16}" class="diagram-overflow" text-anchor="middle">+${overflow} other subunits</text>`
      : "";
  // Return the complete SVG string representing the complex diagram, including edges, nodes, central hub, and overflow label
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

// Function to escape special characters in a string for safe inclusion in XML or HTML
// str: the string to escape
// Returns the escaped string with special characters replaced by their corresponding XML entities
// This function is used to ensure that subunit names are safely included in the SVG output without causing XML parsing issues
function escapeXml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
  }[c]));
}
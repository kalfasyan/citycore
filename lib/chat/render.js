// A model's answer as safe HTML: everything escaped first, then a small part of Markdown (bold, code,
// lists, paragraphs, http links) put back. No raw HTML from the model ever reaches the page.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function inline(s) {
  return esc(s)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, text, href) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`)
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, (m, pre, href) => `${pre}<a href="${href}" target="_blank" rel="noopener noreferrer">${href}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

/** Markdown-lite to HTML. */
export function renderAnswer(text) {
  const out = []; let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  let para = [];
  const flush = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; } };
  for (const raw of String(text ?? '').replace(/\r/g, '').split('\n')) {
    const line = raw.replace(/^#{1,6}\s+/, ''); // headings read as plain lines
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line); const num = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || num) {
      flush();
      const kind = bullet ? 'ul' : 'ol';
      if (list !== kind) { close(); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inline((bullet || num)[1])}</li>`);
    } else if (!line.trim()) { flush(); close(); } else { close(); para.push(line); }
  }
  flush(); close();
  return out.join('');
}

// Plain text only: these characters are removed, so typed or AI-written text can never add code to the page.
export const clean = (v, max) => (typeof v === 'string'
  ? v.replace(/[<>&"`\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

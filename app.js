const $ = selector => document.querySelector(selector);
const output = $('#results'), statusLine = $('[role=status]');
let objectURL;

function webLink(value) {
  const url = new URL(value);
  if (!/^https?:$/.test(url.protocol) || url.username || url.password)
    throw Error('Enter an HTTP or HTTPS link without embedded credentials.');
  return url.href;
}

// This function also runs independently inside the active browser tab.
function scan(doc = document, base = document.baseURI) {
  const links = new Set();
  function add(value, typed) {
    if (!value) return;
    try {
      const url = new URL(value, base);
      url.hash = '';
      if (/^https?:$/.test(url.protocol) && !url.username && !url.password &&
          (typed || /\.pdf(?:$|[?&])/i.test(url.pathname + url.search)))
        links.add(url.href);
    } catch { /* Ignore malformed links. */ }
  }
  if (doc.contentType === 'application/pdf') add(base, true);
  for (const node of doc.querySelectorAll('a[href],iframe[src],embed[src],object[data],link[type],meta[name="citation_pdf_url"]')) {
    const value = ['href','src','data','content'].map(k => node.getAttribute(k)).find(Boolean);
    add(value, node.getAttribute('type') === 'application/pdf' ||
      node.localName === 'meta' || /\.pdf$/i.test(node.getAttribute('download') || ''));
  }
  return [...links];
}

function row(title, href, filename) {
  const line = document.createElement('article'), link = document.createElement('a');
  line.append(title, link);
  link.href = href;
  link.textContent = filename ? 'Download PDF' : 'Open link ↗';
  if (filename) link.download = filename;
  else { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
  output.append(line);
}

function showLinks(links) {
  statusLine.textContent = links.length ?
    'Possible PDFs • Open a link and use the PDF viewer’s download button.' :
    'No PDF links found. Try a direct PDF address.';
  for (const href of links) {
    const url = new URL(webLink(href));
    row(url.host + url.pathname, href);
  }
}

async function run(action) {
  if (objectURL) URL.revokeObjectURL(objectURL);
  output.replaceChildren();
  statusLine.textContent = 'Checking…';
  const controls = document.querySelectorAll('button,input');
  controls.forEach(el => el.disabled = true);
  try { await action(); }
  catch (err) { statusLine.textContent = err.message; }
  finally { controls.forEach(el => el.disabled = false); }
}

$('form').onsubmit = event => {
  event.preventDefault();
  run(async () => {
    const href = webLink($('#url').value.trim());
    try {
      const response = await fetch(href, {credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(60000)});
      if (!response.ok) throw Error('HTTP ' + response.status);
      const blob = await response.blob();
      const head = await blob.slice(0,1024).text();
      if (head.startsWith('%PDF-')) {
        const name = new URL(response.url).pathname.split('/').pop();
        objectURL = URL.createObjectURL(blob.slice(0,blob.size,'application/pdf'));
        statusLine.textContent = 'PDF ready • ' + Math.ceil(blob.size/1024) + ' KB';
        row(new URL(response.url).host, objectURL, /\.pdf$/i.test(name) ? name : 'book.pdf');
      } else if (blob.type.includes('html') || head.trim().startsWith('<')) {
        const template = document.createElement('template');
        template.innerHTML = await blob.text();
        const doc = template.content;
        const base = doc.querySelector('base[href]')?.getAttribute('href');
        showLinks(scan(doc, base ? new URL(base,response.url).href : response.url));
      } else throw Error('Unsupported file');
    } catch (err) {
      statusLine.textContent = 'Could not read this link. The site may block external requests. ' +
        (err.message.startsWith('HTTP ') ? err.message : '');
      row(new URL(href).host, href);
    }
  });
};

if (globalThis.chrome?.scripting && location.protocol === 'chrome-extension:') {
  document.body.style.width = '480px';
  $('#tab').hidden = false;
  $('#tab').onclick = () => run(async () => {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    const [result] = await chrome.scripting.executeScript({target:{tabId:tab.id},func:scan});
    showLinks(result.result);
  });
}

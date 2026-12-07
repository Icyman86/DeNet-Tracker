import api from '../api.cjs';

const transport = window.fetch.bind(window);
const keyName = 'denet-subscan-key';
let handleApi = api.createApi({apiKey: localStorage.getItem(keyName)});
if (document.querySelector('#settings-dialog')) {
  const input = document.createElement('input');
  input.type = 'password';
  input.autocomplete = 'off';
  input.value = localStorage.getItem(keyName) || '';
  input.addEventListener('change', () => {
    const apiKey = input.value.trim();
    localStorage.setItem(keyName, apiKey);
    handleApi = api.createApi({apiKey});
  });
  const label = document.createElement('label');
  const caption = document.createElement('span');
  caption.dataset.i18n = 'subscanKey';
  label.append(caption, input);
  document.querySelector('#settings-dialog form').before(label);
}

// Android's WebView resource interceptor exposes GET headers but no POST body.
// The native transport forwards these read requests only to known HTTPS APIs.
window.fetch = async (target, options = {}) => {
  const url = new URL(target, location.href);
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) {
    const {status, data} = await handleApi(url, options.signal || new AbortController().signal);
    return new Response(JSON.stringify(data), {status, headers: {'Content-Type': 'application/json'}});
  }
  if (url.origin !== location.origin && options.method === 'POST') {
    const headers = {'X-Provider': url.href, 'X-JSON': options.body};
    if (options.headers?.['X-API-Key']) headers['X-API-Key'] = options.headers['X-API-Key'];
    return transport('/provider', {headers, signal: options.signal, cache: 'no-store'});
  }
  return transport(target, options);
};

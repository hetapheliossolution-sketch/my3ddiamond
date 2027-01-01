import siteHtml from '../index.html?raw';
import siteCss from './style.css?inline';
import { context } from './context.js';

// Classic IIFE scripts lose import.meta.url, so capture the tag that loaded this file.
function embedScriptUrl() {
  if (document.currentScript?.src) return document.currentScript.src;
  const scripts = [...document.scripts].reverse();
  const match = scripts.find((script) => /embed\.js(?:[?#]|$)/i.test(script.src));
  return match?.src || '';
}

const loadedFrom = embedScriptUrl();

function embedOrigin() {
  if (!loadedFrom) return '';
  try {
    return new URL(loadedFrom, window.location.href).origin;
  } catch {
    return '';
  }
}

function findHost() {
  return document.querySelector('#diamond-builder');
}

function waitForHost() {
  const existing = findHost();
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve, reject) => {
    let settled = false;
    let observer;
    let timer;
    const finish = (host) => {
      if (settled) return;
      settled = true;
      observer?.disconnect();
      clearTimeout(timer);
      if (host) resolve(host);
      else reject(new Error('Diamond Configurator: #diamond-builder was not found on this page.'));
    };
    const tryFind = () => {
      const host = findHost();
      if (host) finish(host);
    };

    // WordPress builders sometimes insert the host after this script starts.
    observer = new MutationObserver(tryFind);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    timer = setTimeout(() => finish(findHost()), 8000);

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', tryFind, { once: true });
    } else {
      tryFind();
    }
  });
}

export async function mountDiamondBuilder() {
  const host = await waitForHost();
  const site = new DOMParser().parseFromString(siteHtml, 'text/html');

  // Fonts only load from the main document, not from inside a shadow root.
  const font = site.querySelector('link[href*="fonts.googleapis.com/css2"]');
  if (font) document.head.append(document.importNode(font, true));

  const style = document.createElement('style');
  // Every media query in style.css is about width, so here they follow the Shopify box instead of the screen.
  style.textContent = `
    :host { all: initial; display: block !important; width: 100%; }
    .embedded { container-type: inline-size; }
    ${siteCss.replaceAll('@media', '@container')}
  `;

  const wrapper = document.createElement('div');
  wrapper.className = 'embedded';
  const body = document.createElement('div');
  body.className = 'embed-body';
  body.append(document.importNode(site.querySelector('.page'), true));
  wrapper.append(body);

  // The shadow root keeps theme styles out of the app, and app styles out of the theme.
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  root.replaceChildren(style, wrapper);

  context.root = root;
  context.assetBase = embedOrigin();
  context.embedded = true;
  return root;
}
